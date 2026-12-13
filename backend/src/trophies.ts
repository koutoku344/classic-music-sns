import type { NeonQueryFunction } from '@neondatabase/serverless';

const ranks = ['bronze', 'silver', 'gold', 'platinum', 'diamond'] as const;
const thresholds = {
  expression: [0, 3, 10, 30, 100],
  exploration: [0, 3, 10, 30, 100],
  connection: [0, 6, 20, 60, 200],
};

type Category = keyof typeof thresholds;
type Activity = Record<Category, number>;

export function calculateTrophies(activity: Activity) {
  return (Object.keys(thresholds) as Category[]).map(type => {
    const levels = thresholds[type];
    const value = activity[type];
    const next = levels.findIndex(limit => value < limit);
    const index = next === -1 ? ranks.length - 1 : next - 1;
    const progress = next === -1 ? '最高ランクに到達しました'
      : value === 0 ? 'これから始めましょう'
      : levels[next] - value <= Math.ceil((levels[next] - levels[index]) / 4)
        ? '次のランクが近づいています' : '着実に積み重ねています';
    return { type, rank: ranks[index], progress };
  });
}

type Trophies = ReturnType<typeof calculateTrophies>;

// Call only after visibility checks. One query for all distinct authors on this page.
export async function loadTrophies(sql: NeonQueryFunction<false, false>, ids: string[]) {
  const result = new Map<string, Trophies>();
  if (!ids.length) return result;
  try {
    const rows = await sql`
      WITH authors AS (
        SELECT DISTINCT value::uuid AS id
        FROM jsonb_array_elements_text(${JSON.stringify([...new Set(ids)])}::jsonb)
      ), published AS (
        SELECT p.user_id, COUNT(DISTINCT (p.created_at AT TIME ZONE 'Asia/Tokyo')::date) AS days
        FROM public.posts p JOIN authors a ON a.id = p.user_id GROUP BY p.user_id
      ), repertoire AS (
        SELECT r.user_id, COUNT(DISTINCT (r.piece_id, r.user_piece_id)) AS pieces
        FROM public.user_repertoire r JOIN authors a ON a.id = r.user_id GROUP BY r.user_id
      ), sent AS (
        SELECT c.user_id, COUNT(DISTINCT c.post_id) AS total
        FROM public.post_comments c JOIN authors a ON a.id = c.user_id
        JOIN public.posts p ON p.id = c.post_id
        WHERE c.deleted_at IS NULL AND c.user_id <> p.user_id GROUP BY c.user_id
      ), received AS (
        SELECT p.user_id, COUNT(DISTINCT p.id) AS total
        FROM public.posts p JOIN authors a ON a.id = p.user_id
        JOIN public.post_comments c ON c.post_id = p.id
        WHERE c.deleted_at IS NULL AND c.user_id <> p.user_id GROUP BY p.user_id
      )
      SELECT a.id, COALESCE(published.days, 0)::int AS expression,
        COALESCE(repertoire.pieces, 0)::int AS exploration,
        (2 * COALESCE(sent.total, 0) + COALESCE(received.total, 0))::int AS connection
      FROM authors a
      LEFT JOIN published ON published.user_id = a.id
      LEFT JOIN repertoire ON repertoire.user_id = a.id
      LEFT JOIN sent ON sent.user_id = a.id
      LEFT JOIN received ON received.user_id = a.id
    `;
    for (const row of rows) {
      result.set(String(row.id), calculateTrophies({
        expression: Number(row.expression), exploration: Number(row.exploration), connection: Number(row.connection),
      }));
    }
  } catch (error) {
    console.error('Trophy aggregation failed', error);
  }
  return result;
}

export function bestTrophy(items?: Trophies) {
  if (!items?.length) return undefined;
  const rank = ranks[Math.max(...items.map(item => ranks.indexOf(item.rank)))];
  const types = items.filter(item => item.rank === rank).map(item => item.type);
  return { rank, types };
}
