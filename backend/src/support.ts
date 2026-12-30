import type { NeonQueryFunction } from "@neondatabase/serverless";

type Sql = NeonQueryFunction<false, false>;
type EmailBinding = {
  send(message: { to: string; from: string; subject: string; text: string }): Promise<unknown>;
};
export interface SupportEnv {
  SUPPORT_EMAIL?: EmailBinding;
  SUPPORT_EMAIL_FROM?: string;
  SUPPORT_EMAIL_TO?: string;
  SUPPORT_RATE_LIMIT: { limit(input: { key: string }): Promise<{ success: boolean }> };
}

const categories = new Map([
  ["bug", "不具合・使い方"],
  ["account", "アカウント・退会の相談"],
  ["rights", "権利侵害の連絡"],
  ["other", "その他"],
]);
const emailPattern = /^[^\s@<>\u0000-\u001f\u007f]+@[^\s@<>\u0000-\u001f\u007f]+\.[^\s@<>\u0000-\u001f\u007f]+$/;
const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maxBodyBytes = 16_384;

function supportEmailConfig(env: SupportEnv) {
  const from = env.SUPPORT_EMAIL_FROM?.trim();
  const to = env.SUPPORT_EMAIL_TO?.trim();
  if (!env.SUPPORT_EMAIL || !from || !to || !emailPattern.test(from) || !emailPattern.test(to)) return null;
  return { mail: env.SUPPORT_EMAIL, from, to };
}

async function readSupportInput(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("invalid_json");

  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode()) as unknown;
      bytes += value.byteLength;
      if (bytes > maxBodyBytes) throw new Error("payload_too_large");
      body += decoder.decode(value, { stream: true });
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
}

export async function deliverSupportEmails(sql: Sql, env: SupportEnv, requestId: string | null = null): Promise<void> {
  const config = supportEmailConfig(env);
  if (!config) return;

  // Claim work before sending so the submit handler and cron cannot send it concurrently.
  const rows = await sql`
    WITH pending AS (
      SELECT id FROM public.support_requests
      WHERE email_sent_at IS NULL AND email_attempts < 5 AND next_email_attempt_at <= now()
        AND (${requestId}::uuid IS NULL OR id = ${requestId}::uuid)
      ORDER BY next_email_attempt_at, id
      LIMIT 10
      FOR UPDATE SKIP LOCKED
    )
    UPDATE public.support_requests s
    SET email_attempts = s.email_attempts + 1,
        next_email_attempt_at = now() + interval '15 minutes'
    FROM pending
    WHERE s.id = pending.id
    RETURNING s.id, s.category, s.reply_email, s.message
  `;

  for (const row of rows) {
    try {
      const category = categories.get(row.category as string) ?? "その他";
      await config.mail.send({
        to: config.to,
        from: config.from,
        subject: `[Sonolii] お問い合わせ ${row.id}`,
        text: `受付番号 ${row.id}\n種別 ${category}\n返信先 ${row.reply_email}\n\n${row.message}`,
      });
      await sql`UPDATE public.support_requests SET email_sent_at = now() WHERE id = ${row.id}::uuid`;
    } catch {
      // The receipt and retry schedule stay in Neon. Keep contact information out of logs.
      console.warn("Support request email delivery failed");
    }
  }
}

export async function submitSupportRequest(
  request: Request,
  env: SupportEnv,
  sql: Sql,
  headers: Record<string, string>,
  context?: { waitUntil(promise: Promise<unknown>): void },
): Promise<Response> {
  const respond = (value: unknown, status: number) =>
    Response.json(value, { status, headers: { "Cache-Control": "no-store", ...headers } });

  // This public form also serves users who cannot sign in.
  if (!headers["Access-Control-Allow-Origin"]) return respond({ error: "origin_not_allowed" }, 403);
  if (!supportEmailConfig(env)) return respond({ error: "support_unavailable" }, 503);
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return respond({ error: "invalid_content_type" }, 415);
  }

  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const limit = await env.SUPPORT_RATE_LIMIT.limit({ key: ip });
  if (!limit.success) {
    return Response.json({ error: "rate_limited" }, {
      status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "60", ...headers },
    });
  }

  let raw: unknown;
  try {
    raw = await readSupportInput(request);
  } catch (error) {
    const tooLarge = error instanceof Error && error.message === "payload_too_large";
    return respond({ error: tooLarge ? "payload_too_large" : "invalid_json" }, tooLarge ? 413 : 400);
  }

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return respond({ error: "invalid_support_request" }, 400);
  }

  const input = raw as Record<string, unknown>;
  const { requestId, category } = input;
  const email = typeof input.email === "string" ? input.email.trim() : "";
  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (Object.keys(input).length !== 4 || typeof requestId !== "string" || !requestIdPattern.test(requestId) ||
      typeof category !== "string" || !categories.has(category) ||
      email.length > 254 || !emailPattern.test(email) || !message || message.length > 2000 || message.includes("\0")) {
    return respond({ error: "invalid_support_request" }, 400);
  }

  // Retries with the same request ID do not overwrite or duplicate the original.
  await sql`
    INSERT INTO public.support_requests (id, category, reply_email, message)
    VALUES (${requestId}::uuid, ${category}, ${email}, ${message})
    ON CONFLICT (id) DO NOTHING
  `;

  const delivery = deliverSupportEmails(sql, env, requestId).catch(() => {
    console.warn("Support request email queue could not be processed");
  });
  if (context) context.waitUntil(delivery);
  else await delivery;

  return respond({ request: { id: requestId } }, 202);
}
