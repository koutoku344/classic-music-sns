import type { NeonQueryFunction } from "@neondatabase/serverless";
import { signUrl, type MediaEnv } from "./media.ts";

type Sql = NeonQueryFunction<false, false>;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const categories = new Set(["bug", "account", "rights", "other"]);
const actions = new Set(["hide", "restore", "suspend", "unsuspend", "resolve", "no_action"]);
const canHide = new Set(["post", "comment", "recruitment", "profile"]);
export const isOperationsRoute = (path: string) =>
  /^\/(?:admin\/(?:access|reports|support)|me\/support)(?:\/|$)/.test(path);
export function isOperator(clerkId: string, allowlist?: string) {
  return Boolean(allowlist?.split(",").some(id => id.trim() === clerkId));
}

export async function handleOperations(
  request: Request, sql: Sql, env: MediaEnv, userId: string | null, operator: boolean, headers: Record<string,string>,
  readJson: (r: Request) => Promise<unknown>,
) {
  const { pathname, searchParams } = new URL(request.url);
  const parts = pathname.slice(1).split("/");
  const [scope, kind, id, actionPath, mediaId] = parts;
  const admin = scope === "admin";
  const { method } = request;
  const reply = (value: unknown, status = 200) =>
    Response.json(value, { status, headers: { ...headers, "Cache-Control": "no-store" } });
  const notFound = () => reply({ error: "not_found" }, 404);
  if ((admin && !operator) || (id && !uuid.test(id)) || parts.length > 5) return notFound();

  if (admin && kind === "access") {
    return method === "GET" && parts.length === 2 ? reply({ operator: true }) : notFound();
  }
  if (!userId) return notFound();

  if (kind === "support") {
    if (method === "GET" && parts.length === 2) {
      const status = admin ? searchParams.get("status") : null;
      if (status !== null && status !== "open" && status !== "closed") return reply({ error: "invalid_status" }, 400);
      const threads = await sql`
        SELECT t.id,t.category,t.created_at,t.closed_at,
          CASE WHEN ${admin} THEN h.display_name END AS requester_name,
          CASE WHEN ${admin} AND NOT public.account_is_unavailable(h.user_id)
            AND NOT public.is_content_hidden('profile',h.user_id)
            AND NOT public.has_user_block(h.user_id,${userId}::uuid)
            THEN h.user_id END AS requester_id,
          latest.preview, COALESCE(latest.created_at,t.created_at) AS updated_at
        FROM public.support_threads t
        LEFT JOIN public.profiles h ON ${admin} AND h.user_id=t.owner_id
        LEFT JOIN LATERAL (
          SELECT left(m.body,180) AS preview,m.created_at FROM public.support_messages m
          WHERE m.thread_id=t.id ORDER BY m.created_at DESC,m.id DESC LIMIT 1
        ) latest ON true
        WHERE (${admin} OR t.owner_id=${userId}::uuid)
          AND (${status}::text IS NULL OR (t.closed_at IS NULL) = (${status}::text = 'open'))
        ORDER BY COALESCE(latest.created_at,t.created_at) DESC,t.id DESC LIMIT 50
      `;
      return reply({ threads });
    }
    if (method === "GET" && id && parts.length === 3) {
      const [thread] = await sql`
        SELECT t.id,t.category,t.created_at,t.closed_at,
          CASE WHEN ${admin} THEN h.display_name END AS requester_name,
          CASE WHEN ${admin} AND NOT public.account_is_unavailable(h.user_id)
            AND NOT public.is_content_hidden('profile',h.user_id)
            AND NOT public.has_user_block(h.user_id,${userId}::uuid)
            THEN h.user_id END AS requester_id,COALESCE((
          SELECT json_agg(m ORDER BY m.created_at,m.id) FROM (
            SELECT id,staff,body,created_at FROM public.support_messages WHERE thread_id=t.id
            ORDER BY created_at DESC,id DESC LIMIT 100
          ) m
        ),'[]'::json) AS messages FROM public.support_threads t
        LEFT JOIN public.profiles h ON ${admin} AND h.user_id=t.owner_id
        WHERE t.id=${id}::uuid AND (${admin} OR t.owner_id=${userId}::uuid)
      `;
      return thread ? reply({ thread }) : notFound();
    }
    if (admin && id && method === "DELETE" && parts.length === 3) {
      const [thread] = await sql`DELETE FROM public.support_threads WHERE id=${id}::uuid AND closed_at IS NOT NULL RETURNING id`;
      return thread ? reply({ success: true }) : notFound();
    }
    if (admin && id && method === "POST" && actionPath === "close" && parts.length === 4) {
      const [thread] = await sql`
        UPDATE public.support_threads SET closed_at=COALESCE(closed_at,now())
        WHERE id=${id}::uuid RETURNING id,closed_at
      `;
      return thread ? reply({ thread }) : notFound();
    }
    const newThread = !admin && parts.length === 2;
    const newMessage = id && actionPath === "messages" && parts.length === 4;
    if (method === "POST" && (newThread || newMessage)) {
      const input = await readJson(request).catch(() => null) as { body?: unknown; category?: unknown } | null;
      const body = typeof input?.body === "string" ? input.body.trim() : "";
      if (!body || body.length > 2000) return reply({ error: "invalid_support_message" }, 400);
      if (newThread) {
        if (typeof input?.category !== "string" || !categories.has(input.category)) {
          return reply({ error: "invalid_support_category" }, 400);
        }
        const [thread] = await sql`
          WITH created AS (
            INSERT INTO public.support_threads(owner_id,category) VALUES (${userId}::uuid,${input.category}) RETURNING id
          )
          INSERT INTO public.support_messages(thread_id,staff,body)
          SELECT id,false,${body} FROM created RETURNING thread_id AS id
        `;
        return reply({ thread }, 201);
      }
      const [message] = await sql`
        WITH thread AS (
          SELECT id FROM public.support_threads
          WHERE id=${id}::uuid AND (${admin} OR owner_id=${userId}::uuid) AND closed_at IS NULL FOR UPDATE
        )
        INSERT INTO public.support_messages(thread_id,staff,body)
        SELECT id,${admin},${body} FROM thread RETURNING id,staff,body,created_at
      `;
      return message ? reply({ message }, 201) : notFound();
    }
    return notFound();
  }

  if (!admin || kind !== "reports") return notFound();
  const listing = method === "GET" && parts.length === 2;
  const status = listing ? searchParams.get("status") : null;
  if (status !== null && !["pending","resolved","no_action"].includes(status)) return reply({ error: "invalid_status" }, 400);
  if (!id && !listing) return notFound();
  if (method === "DELETE" && parts.length === 3) {
    const [removed] = await sql`DELETE FROM public.reports WHERE id=${id}::uuid AND resolved_at IS NOT NULL RETURNING id`;
    return removed ? reply({ success: true }) : notFound();
  }
  if (method === "POST" && actionPath === "media" && mediaId && uuid.test(mediaId) && parts.length === 5) {
    const [media] = await sql`
      SELECT m.object_key FROM public.reports r
      JOIN public.post_media pm ON r.target_type='post' AND pm.post_id=r.target_id
      JOIN public.media m ON m.id=pm.media_id
      WHERE r.id=${id}::uuid AND m.id=${mediaId}::uuid AND m.upload_status='ready' AND m.deleted_at IS NULL
    `;
    return media ? reply({ url: await signUrl(env, media.object_key as string, "GET", 60) }) : notFound();
  }
  const reports = await sql`
    SELECT r.id,r.target_type,r.target_id,r.reason,r.created_at,r.resolved_at,r.disposition,
      reporter.display_name AS reporter_name,reported.display_name AS reported_name,
      CASE WHEN NOT public.account_is_unavailable(reporter.user_id)
        AND NOT public.is_content_hidden('profile',reporter.user_id)
        AND NOT public.has_user_block(reporter.user_id,${userId}::uuid)
        THEN reporter.user_id END AS reporter_profile_id,
      CASE WHEN NOT public.account_is_unavailable(reported.user_id)
        AND NOT public.is_content_hidden('profile',reported.user_id)
        AND NOT public.has_user_block(reported.user_id,${userId}::uuid)
        THEN reported.user_id END AS reported_profile_id,
      COALESCE(p.user_id,c.user_id,rec.user_id,pr.user_id,dm.sender_id) AS owner_id,
      CASE WHEN NOT ${listing} THEN COALESCE(p.body,c.body,rec.description,pr.bio,dm.body) END AS body,
      CASE WHEN NOT ${listing} THEN COALESCE((
        SELECT json_agg(json_build_object('id',m.id,'type',m.media_type) ORDER BY pm.display_order)
        FROM public.post_media pm JOIN public.media m ON m.id=pm.media_id
        WHERE pm.post_id=p.id AND m.upload_status='ready' AND m.deleted_at IS NULL
      ),'[]'::json) END AS media
    FROM public.reports r
    LEFT JOIN public.posts p ON r.target_type='post' AND p.id=r.target_id
    LEFT JOIN public.post_comments c ON r.target_type='comment' AND c.id=r.target_id AND c.deleted_at IS NULL
    LEFT JOIN public.recruitments rec ON r.target_type='recruitment' AND rec.id=r.target_id
    LEFT JOIN public.profiles pr ON r.target_type='profile' AND pr.user_id=r.target_id
    LEFT JOIN public.direct_messages dm ON r.target_type='message' AND dm.id=r.target_id
    LEFT JOIN public.profiles reporter ON reporter.user_id=r.reporter_id
    LEFT JOIN public.profiles reported ON reported.user_id=COALESCE(p.user_id,c.user_id,rec.user_id,pr.user_id,dm.sender_id)
    WHERE (${id ?? null}::uuid IS NULL OR r.id=${id ?? null}::uuid)
      AND (${status}::text IS NULL OR COALESCE(r.disposition,'pending')=${status}::text)
    ORDER BY (r.resolved_at IS NOT NULL),r.created_at DESC,r.id DESC
    LIMIT ${listing ? 100 : 1}
  `;
  if (listing) return reply({ reports });
  const [report] = reports;
  if (!report) return notFound();
  if (method === "GET" && parts.length === 3) {
    const history = await sql`
      SELECT id,action,reason,created_at FROM public.moderation_actions
      WHERE report_id=${id}::uuid ORDER BY created_at DESC LIMIT 50
    `;
    return reply({ report, history });
  }
  if (method !== "POST" || actionPath !== "actions" || parts.length !== 4) return notFound();
  const input = await readJson(request).catch(() => null) as { action?: unknown; reason?: unknown } | null;
  const action = input?.action;
  const reason = typeof input?.reason === "string" ? input.reason.trim() : "";
  if (typeof action !== "string" || !actions.has(action) || !reason || reason.length > 500) {
    return reply({ error: "invalid_moderation_action" }, 400);
  }
  const { owner_id: owner, target_type: type, target_id: target } = report;
  if (((action === "hide" || action === "restore") && (!owner || !canHide.has(String(type)))) ||
      ((action === "suspend" || action === "unsuspend") && (!owner || owner === userId))) {
    return reply({ error: "invalid_moderation_target" }, 409);
  }
  const mutation =
    action === "hide" ? sql`INSERT INTO public.hidden_content(target_type,target_id)
                            VALUES (${type},${target}::uuid) ON CONFLICT DO NOTHING` :
    action === "restore" ? sql`DELETE FROM public.hidden_content WHERE target_type=${type} AND target_id=${target}::uuid` :
    action === "suspend" ? sql`INSERT INTO public.suspended_users(user_id) VALUES (${owner}::uuid) ON CONFLICT DO NOTHING` :
    action === "unsuspend" ? sql`DELETE FROM public.suspended_users WHERE user_id=${owner}::uuid` :
    sql`UPDATE public.reports SET resolved_at=COALESCE(resolved_at,now()),
        disposition=${action === "resolve" ? "resolved" : "no_action"} WHERE id=${id}::uuid`;
  await sql.transaction([
    mutation,
    sql`INSERT INTO public.moderation_actions(report_id,operator_id,action,reason) VALUES (${id}::uuid,${userId}::uuid,${action},${reason})`,
  ]);
  return reply({ success: true });
}

export async function pruneResolvedCases(sql: Sql) {
  await sql.transaction([
    sql`DELETE FROM public.support_threads WHERE closed_at<=now()-interval '1 year'`,
    sql`DELETE FROM public.reports WHERE resolved_at<=now()-interval '1 year'`,
  ]);
}
