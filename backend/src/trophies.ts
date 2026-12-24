import type { NeonQueryFunction } from '@neondatabase/serverless';

const ranks = ['bronze', 'silver', 'gold', 'platinum', 'diamond'] as const;
type Category = 'expression' | 'exploration' | 'connection';
type Activity = Record<Category, number>;
type Limits = readonly [0, number, number, number, number];

// Monthly minimums, in rank order. The client receives its targets from this table.
export const thresholds: Record<Category, Limits> = {
  expression: [0, 2, 5, 10, 20],            // posts with audio
  exploration: [0, 180, 900, 2000, 4000],   // minutes
  connection: [0, 5, 20, 50, 100],          // likes given
};
for (const levels of Object.values(thresholds)) {
  if (levels.length !== ranks.length || levels[0] !== 0 ||
      levels.some((n, i) => !Number.isSafeInteger(n) || (i > 0 && n <= levels[i - 1]))) {
    throw Error('Trophy minimums must start at zero and strictly increase');
  }
}

export function japanMonth(now: Date) {
  const local = new Date(now.getTime() + 9 * 3600000);
  const start = local.toISOString().slice(0, 7) + '-01';
  const end = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 1))
    .toISOString().slice(0, 10);
  return { start, end };
}

export function calculateTrophies(activity: Activity, month = japanMonth(new Date()).start.slice(0, 7)) {
  return (Object.keys(thresholds) as Category[]).map(type => {
    const levels = thresholds[type];
    const value = activity[type];
    const next = levels.findIndex(limit => value < limit);
    const index = next === -1 ? ranks.length - 1 : next - 1;
    const floor = levels[index];
    const target = next === -1 ? null : levels[next];
    const percent = target === null ? 100 : Math.floor((value - floor) * 100 / (target - floor));
    return {
      type, rank: ranks[index],
      progress: {
        month, value, percent, target,
        nextRank: next === -1 ? null : ranks[next],
        remaining: target === null ? 0 : target - value,
      },
    };
  });
}

type Trophies = ReturnType<typeof calculateTrophies>;

// Only aggregate the authors already authorized for this page. Use half-open JST
// intervals for timestamps and calendar dates for practice records.
export async function loadTrophies(sql: NeonQueryFunction<false, false>, ids: string[], now = new Date()) {
  const result = new Map<string, Trophies>();
  if (!ids.length) return result;
  const { start, end } = japanMonth(now);
  try {
    const rows = await sql`
      WITH authors AS (
        SELECT DISTINCT value::uuid AS id
        FROM jsonb_array_elements_text(${JSON.stringify([...new Set(ids)])}::jsonb)
      ), bounds AS (
        SELECT ${start}::date AS first_day, ${end}::date AS next_month,
          ${start + 'T00:00:00+09:00'}::timestamptz AS since,
          ${end + 'T00:00:00+09:00'}::timestamptz AS until_time
      ), published AS (
        SELECT p.user_id, COUNT(DISTINCT audio.id) AS total
        FROM public.posts p JOIN authors a ON a.id = p.user_id
        CROSS JOIN bounds b
        JOIN LATERAL (
          SELECT m.id FROM public.post_media pm
          JOIN public.media m ON m.id = pm.media_id
          WHERE pm.post_id = p.id AND m.media_type = 'audio'
            AND m.upload_status = 'ready' AND m.deleted_at IS NULL
          ORDER BY pm.display_order, m.id LIMIT 1
        ) audio ON true
        WHERE p.created_at >= b.since AND p.created_at < b.until_time
        GROUP BY p.user_id
      ), practice AS (
        SELECT r.user_id, SUM(r.duration_minutes) AS total
        FROM public.practice_records r JOIN authors a ON a.id = r.user_id
        CROSS JOIN bounds b
        WHERE r.practice_date >= b.first_day AND r.practice_date < b.next_month
        GROUP BY r.user_id
      ), given_likes AS (
        SELECT l.user_id, COUNT(*) AS total
        FROM public.post_likes l JOIN authors a ON a.id = l.user_id
        JOIN public.posts p ON p.id = l.post_id
        CROSS JOIN bounds b
        WHERE l.created_at >= b.since AND l.created_at < b.until_time
          AND l.user_id <> p.user_id
        GROUP BY l.user_id
      )
      SELECT a.id, COALESCE(published.total, 0)::int AS expression,
        COALESCE(practice.total, 0)::int AS exploration,
        COALESCE(given_likes.total, 0)::int AS connection
      FROM authors a
      LEFT JOIN published ON published.user_id = a.id
      LEFT JOIN practice ON practice.user_id = a.id
      LEFT JOIN given_likes ON given_likes.user_id = a.id
    `;
    for (const row of rows) {
      result.set(String(row.id), calculateTrophies({
        expression: Number(row.expression), exploration: Number(row.exploration), connection: Number(row.connection),
      }, start.slice(0, 7)));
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
