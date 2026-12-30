import { createClerkClient } from "@clerk/backend";
import { reverificationError } from "@clerk/backend/internal";
import type { NeonQueryFunction } from "@neondatabase/serverless";
import type { MediaBucket } from "./media";

type Sql = NeonQueryFunction<false, false>;
type DeletionBucket = MediaBucket & {
  list(input: { prefix: string; limit: number }): Promise<{ objects: Array<{ key: string }>; truncated: boolean }>;
};
type Mailer = { send(input: { to: string; from: string; subject: string; text: string }): Promise<unknown> };
export interface DeletionEnv {
  ACCOUNT_DELETION_ENABLED?: string;
  CLERK_SECRET_KEY?: string;
  ACCOUNT_EMAIL?: Mailer;
  ACCOUNT_EMAIL_FROM?: string;
  MEDIA_BUCKET: MediaBucket;
}
const configured = (env: DeletionEnv) =>
  env.ACCOUNT_DELETION_ENABLED === "true" && env.CLERK_SECRET_KEY && env.ACCOUNT_EMAIL &&
  env.ACCOUNT_EMAIL_FROM && "list" in env.MEDIA_BUCKET && typeof env.MEDIA_BUCKET.list === "function";
export const accountDeletionRoute = "/me/account-deletion-requests";

export async function requestAccountDeletion(
  sql: Sql, env: DeletionEnv, session: { clerkId: string; factorAge: unknown },
  confirmed: boolean, headers: Record<string, string>,
) {
  const reply = (value: unknown, status: number) =>
    Response.json(value, { status, headers: { ...headers, "Cache-Control": "no-store" } });
  if (!confirmed) return reply({ error: "confirmation_required" }, 400);
  if (!configured(env)) return reply({ error: "account_deletion_unavailable" }, 503);
  const [existing] = await sql`SELECT id,status FROM public.account_deletion_requests WHERE clerk_user_id=${session.clerkId}`;
  if (existing) return reply({ request: existing }, 202);
  const minutes = Array.isArray(session.factorAge) ? session.factorAge[0] : null;
  if (typeof minutes !== "number" || minutes < 0 || minutes >= 5) {
    return reply(reverificationError({ level: "first_factor", afterMinutes: 5 }), 403);
  }
  const clerk = createClerkClient({ secretKey: env.CLERK_SECRET_KEY, telemetry: { disabled: true } });
  const user = await clerk.users.getUser(session.clerkId);
  const email = user.emailAddresses.find(item => item.id === user.primaryEmailAddressId &&
    item.verification?.status === "verified")?.emailAddress;
  if (!email) return reply({ error: "verified_email_required" }, 409);
  const [row] = await sql`SELECT public.enqueue_account_deletion(${session.clerkId},${email}) AS id`;
  return row?.id ? reply({ request: { id: row.id, status: "requested" } }, 202) : reply({ error: "not_found" }, 404);
}

type Job = { request_id: string; user_id: string; clerk_user_id: string; email: string; phase: string };
export async function processAccountDeletions(sql: Sql, env: DeletionEnv): Promise<void> {
  if (!configured(env)) return;
  const bucket = env.MEDIA_BUCKET as DeletionBucket;
  const lease = crypto.randomUUID();
  await sql`DELETE FROM public.account_deletion_token_blocks WHERE expires_at<=now()`;
  const [row] = await sql`
    WITH next AS (
      SELECT request_id FROM public.account_deletion_jobs
      WHERE next_run_at<=now() AND (lease_until IS NULL OR lease_until<=now())
      ORDER BY next_run_at,request_id LIMIT 1 FOR UPDATE SKIP LOCKED
    ), claimed AS (
      UPDATE public.account_deletion_jobs j SET lease_id=${lease}::uuid,lease_until=now()+interval '20 minutes'
      FROM next WHERE j.request_id=next.request_id RETURNING j.*
    )
    SELECT c.*,r.clerk_user_id FROM claimed c JOIN public.account_deletion_requests r ON r.id=c.request_id
  `;
  if (!row) return;
  const job = row as Job;
  const id = job.request_id;
  try {
    await sql`UPDATE public.account_deletion_requests SET status='processing' WHERE id=${id}::uuid AND status='requested'`;
    if (job.phase === "storage" || job.phase === "verify_storage") {
      const objects = await sql`SELECT object_key FROM public.account_deletion_objects
                                 WHERE request_id=${id}::uuid ORDER BY object_key LIMIT 40`;
      for (const { object_key } of objects) {
        await bucket.delete(object_key as string);
        await sql`DELETE FROM public.account_deletion_objects WHERE request_id=${id}::uuid AND object_key=${object_key}`;
      }
      if (objects.length === 40) return;
      const found = await bucket.list({ prefix: `users/${job.user_id}/`, limit: 40 });
      for (const item of found.objects) await bucket.delete(item.key);
      if (found.truncated || found.objects.length) return;
      await bucket.delete(`avatars/${job.user_id}.jpg`);
      await sql`UPDATE public.account_deletion_jobs SET phase=${job.phase === "storage" ? "verify_storage" : "account"},
                  next_run_at=now()+interval '15 minutes' WHERE request_id=${id}::uuid AND lease_id=${lease}::uuid`;
      return;
    }
    if (job.phase === "account") {
      const clerk = createClerkClient({ secretKey: env.CLERK_SECRET_KEY, telemetry: { disabled: true } });
      try { await clerk.users.deleteUser(job.clerk_user_id); }
      catch (error) {
        if (typeof error !== "object" || error === null || !("status" in error) || error.status !== 404) throw error;
      }
      await sql`INSERT INTO public.account_deletion_token_blocks(clerk_user_id,expires_at)
                VALUES (${job.clerk_user_id},now()+interval '24 hours')
                ON CONFLICT(clerk_user_id) DO UPDATE SET expires_at=EXCLUDED.expires_at`;
      const [result] = await sql`SELECT public.finish_account_deletion_data(${id}::uuid,${lease}::uuid) AS done`;
      if (!result?.done) return;
    }
    await env.ACCOUNT_EMAIL!.send({
      to: job.email, from: env.ACCOUNT_EMAIL_FROM!,
      subject: "[Sonolii] 退会手続きが完了しました",
      text: `Sonoliiの退会手続きが完了しました。\n受付番号 ${id}`,
    });
    await sql.transaction([
      sql`UPDATE public.account_deletion_requests SET status='completed',completed_at=now(),clerk_user_id=NULL
          WHERE id=${id}::uuid AND EXISTS (
            SELECT 1 FROM public.account_deletion_jobs WHERE request_id=${id}::uuid AND lease_id=${lease}::uuid)`,
      sql`DELETE FROM public.account_deletion_jobs WHERE request_id=${id}::uuid AND lease_id=${lease}::uuid`,
    ]);
  } catch {
    console.warn("Account deletion job will be retried");
    await sql`UPDATE public.account_deletion_jobs SET next_run_at=now()+interval '1 hour'
              WHERE request_id=${id}::uuid AND lease_id=${lease}::uuid`;
  } finally {
    await sql`UPDATE public.account_deletion_jobs SET lease_id=NULL,lease_until=NULL
              WHERE request_id=${id}::uuid AND lease_id=${lease}::uuid`;
  }
}
