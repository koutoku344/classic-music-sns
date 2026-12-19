import type { PracticeRow } from './practiceApi';

// Treat ISO dates as calendar days so time zones and daylight saving never shift a bar.
export function practiceWeeks(records: PracticeRow[], today: string) {
  const byDate = new Map<string, PracticeRow[]>();
  for (const record of records) {
    const rows = byDate.get(record.practice_date) ?? [];
    rows.push(record);
    byDate.set(record.practice_date, rows);
  }
  const end = Date.parse(today);
  return Array.from({ length: 4 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = new Date(end - (27 - week * 7 - day) * 86400000).toISOString().slice(0, 10);
      const rows = byDate.get(date) ?? [];
      const minutes = rows.reduce((total, row) => total + row.duration_minutes, 0);
      return { date, rows, minutes };
    }),
  );
}

export function shortTime(minutes: number) {
  if (minutes < 60) return minutes + 'm';
  const rest = minutes % 60;
  return Math.floor(minutes / 60) + 'h' + (rest ? rest + 'm' : '');
}
