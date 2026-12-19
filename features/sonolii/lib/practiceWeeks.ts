import type { PracticeRow } from './practiceApi';

// Treat ISO dates as calendar days so time zones and daylight saving never shift a bar.
export function practiceWeeks(records: PracticeRow[], today: string) {
  const byDate = new Map<string, PracticeRow[]>();
  for (const record of records) {
    const rows = byDate.get(record.practice_date) ?? [];
    rows.push(record);
    byDate.set(record.practice_date, rows);
  }
  const month = today.slice(0, 7);
  const first = new Date(month + '-01T00:00:00Z');
  const offset = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const days = Array.from({ length: count }, (_, index) => {
    const date = month + '-' + String(index + 1).padStart(2, '0');
    const rows = byDate.get(date) ?? [];
    const minutes = rows.reduce((total, row) => total + row.duration_minutes, 0);
    return { date, rows, minutes, weekday: (offset + index) % 7 };
  });
  // Monday is column zero. Partial weeks never pull in an adjacent month.
  return Array.from({ length: Math.ceil((offset + count) / 7) }, (_, index) =>
    days.slice(Math.max(0, index * 7 - offset), (index + 1) * 7 - offset),
  );
}

export function shortTime(minutes: number) {
  if (minutes < 60) return minutes + 'm';
  const rest = minutes % 60;
  return Math.floor(minutes / 60) + 'h' + (rest ? rest + 'm' : '');
}

export function groupPracticePieces(records: PracticeRow[]) {
  const groups = new Map<string, { key: string; label: string; minutes: number; rows: PracticeRow[] }>();
  for (const row of records) {
    const label = [row.composer_name, row.piece_title].filter(Boolean).join(' / ') || '曲名未設定';
    const key = row.user_piece_id ? 'user:' + row.user_piece_id : row.piece_id ? 'master:' + row.piece_id : label;
    const group = groups.get(key) ?? { key, label, minutes: 0, rows: [] as PracticeRow[] };
    group.minutes += row.duration_minutes;
    group.rows.push(row);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.minutes - a.minutes || a.label.localeCompare(b.label, 'ja'));
}
