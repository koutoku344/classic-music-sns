import type { NeonQueryFunction } from "@neondatabase/serverless";

const route = /^\/me\/blocks(?:\/([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}))?$/i;
export const isBlockRoute = (path: string) => route.test(path);

export async function handleBlocks(request: Request, sql: NeonQueryFunction<false,false>, userId: string, headers: Record<string,string>) {
  const target = route.exec(new URL(request.url).pathname)?.[1]?.toLowerCase();
  const reply = (value: unknown, status = 200) =>
    Response.json(value, { status, headers: { ...headers, "Cache-Control": "no-store" } });
  if (!target && request.method === "GET") {
    const blocks = await sql`
      SELECT b.blocked_id AS id,p.display_name FROM public.user_blocks b
      LEFT JOIN public.profiles p ON p.user_id=b.blocked_id
      WHERE b.blocker_id=${userId}::uuid ORDER BY b.created_at DESC LIMIT 100
    `;
    return reply({ blocks });
  }
  if (!target || target === userId) return reply({ error: "invalid_block_target" }, 400);
  if (request.method === "DELETE") {
    await sql`DELETE FROM public.user_blocks WHERE blocker_id=${userId}::uuid AND blocked_id=${target}::uuid`;
    return reply({ blocked: false });
  }
  if (request.method !== "PUT") return reply({ error: "method_not_allowed" }, 405);
  const [result] = await sql`SELECT public.block_user(${userId}::uuid,${target}::uuid) AS blocked`;
  return result?.blocked ? reply({ blocked: true }) : reply({ error: "not_found" }, 404);
}
