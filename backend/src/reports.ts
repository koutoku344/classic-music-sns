import type { NeonQueryFunction } from "@neondatabase/serverless";

type Sql = NeonQueryFunction<false, false>;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const targetTypes = new Set(["post", "comment", "recruitment", "profile", "message"]);
const reasons = new Set(["spam", "inappropriate", "rights_infringement", "other"]);

type ReportResult =
  | { status: 200; body: { report: { id: string } } }
  | { status: 400 | 404; body: { error: string } };

export async function submitReport(sql: Sql, reporterId: string, raw: unknown): Promise<ReportResult> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { status: 400, body: { error: "invalid_report" } };
  }

  const { targetType, targetId, reason } = raw as Record<string, unknown>;
  if (Object.keys(raw).length !== 3 ||
      typeof targetType !== "string" || !targetTypes.has(targetType) ||
      typeof targetId !== "string" || !uuidPattern.test(targetId) ||
      typeof reason !== "string" || !reasons.has(reason)) {
    return { status: 400, body: { error: "invalid_report" } };
  }

  // Check visibility and insert in the same statement. Inaccessible targets
  // get the same response as missing targets, even for a repeated report.
  const [report] = await sql`
    WITH visible_post AS (
      SELECT p.id
      FROM public.posts p
      JOIN public.profiles pr ON pr.user_id = p.user_id
      WHERE p.id = CASE ${targetType}::text
        WHEN 'post' THEN ${targetId}::uuid
        WHEN 'comment' THEN (
          SELECT c.post_id FROM public.post_comments c
          WHERE c.id = ${targetId}::uuid AND c.deleted_at IS NULL AND NOT public.is_content_hidden('comment', c.id)
            AND NOT public.account_is_unavailable(c.user_id) AND NOT public.has_user_block(c.user_id,${reporterId}::uuid)
        )
        ELSE NULL
      END
      AND public.can_view_content(p.user_id, ${reporterId}::uuid) AND NOT public.is_content_hidden('post', p.id)
      AND (
        pr.visibility = 'public'
        OR p.user_id = ${reporterId}::uuid
        OR (
          pr.visibility = 'followers' AND EXISTS (
            SELECT 1 FROM public.follows f
            WHERE f.follower_id = ${reporterId}::uuid
              AND f.followee_id = p.user_id
              AND f.status = 'accepted'
          )
        )
      )
    )
    INSERT INTO public.reports (reporter_id, target_type, target_id, reason)
    SELECT ${reporterId}::uuid, ${targetType}, ${targetId}::uuid, ${reason}
    WHERE CASE ${targetType}::text
      WHEN 'post' THEN EXISTS (SELECT 1 FROM visible_post)
      WHEN 'comment' THEN EXISTS (SELECT 1 FROM visible_post)
      WHEN 'recruitment' THEN EXISTS (
        SELECT 1 FROM public.recruitments r
        JOIN public.profiles pr ON pr.user_id = r.user_id
        WHERE r.id = ${targetId}::uuid AND public.can_view_content(r.user_id, ${reporterId}::uuid) AND NOT public.is_content_hidden('recruitment', r.id)
      )
      WHEN 'profile' THEN EXISTS (
        SELECT 1 FROM public.profiles WHERE user_id = ${targetId}::uuid
          AND NOT public.is_content_hidden('profile', user_id) AND NOT public.account_is_unavailable(user_id)
          AND NOT public.has_user_block(user_id, ${reporterId}::uuid)
      )
      WHEN 'message' THEN EXISTS (
        SELECT 1 FROM public.direct_messages dm
        JOIN public.conversations c ON c.id = dm.conversation_id
        WHERE dm.id = ${targetId}::uuid
          AND ${reporterId}::uuid IN (c.user_a_id, c.user_b_id)
      )
      ELSE false
    END
    ON CONFLICT (reporter_id, target_type, target_id)
      DO UPDATE SET target_id = EXCLUDED.target_id
    RETURNING id
  `;

  if (!report) return { status: 404, body: { error: "not_found" } };
  return { status: 200, body: { report: { id: report.id as string } } };
}
