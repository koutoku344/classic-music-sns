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
