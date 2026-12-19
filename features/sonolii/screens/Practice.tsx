import { practiceWeeks } from '../lib/practiceWeeks';
import PracticeWeeks from '../components/PracticeWeeks';
import { userMessage } from '../lib/userMessage';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@clerk/react';
import type { ScreenName } from '../types';
import { getAllPractices, todayLocal } from '../lib/practiceApi';
import type { PracticeRow } from '../lib/practiceApi';
import PracticeDonut, { type DonutItem } from '../components/PracticeDonut';
import { Calendar, ChevronLeft, ChevronRight, Clock, Music2 } from 'lucide-react';

type Props = { navigate: (s: ScreenName, params?: Record<string, string>) => void };
type View = 'date' | 'piece';
type Period = 'today' | 'week' | 'month';
const ymd = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
function monthBounds(year: number, month: number): [string, string] {
  return [ymd(new Date(year, month - 1, 1)), ymd(new Date(year, month, 0))];
}

export default function Practice({ navigate }: Props) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [records, setRecords] = useState<PracticeRow[]>([]);
  const [period, setPeriod] = useState<Period>('week');
  const [view, setView] = useState<View>('date');
  const [history, setHistory] = useState(false);
  const [month, setMonth] = useState(() => ({ year: new Date().getFullYear(), month: new Date().getMonth() + 1 }));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const fromTo = history ? monthBounds(month.year, month.month) : undefined;

  useEffect(() => {
    if (!isLoaded) {
      return;
    }
    if (!isSignedIn) {
      setRecords([]);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    (async () => {
      try {
        const rows = await getAllPractices(getToken, fromTo?.[0], fromTo?.[1]);
        if (active) {
          setRecords(rows);
        }
      } catch (e) {
        if (active) {
          setError(userMessage(e, '練習記録を取得できませんでした。'));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();
    return () => { active = false; };
  }, [isLoaded, isSignedIn, getToken, history, month.year, month.month]);

  const now = todayLocal();
  const today = new Date(Number(now.slice(0, 4)), Number(now.slice(5, 7)) - 1, Number(now.slice(8, 10)));
  const weeks = useMemo(() => practiceWeeks(records, now), [records, now]);
  const currentWeek = weeks.findIndex(days => days.some(day => day.date === now));
  const periodDays = period === 'month' ? weeks.flat() : weeks[currentWeek];
  const actualMinutes = periodDays.reduce((total, day) =>
    period === 'today' && day.date !== now ? total : total + day.minutes, 0);
  const currentMonth = history ? month : { year: today.getFullYear(), month: today.getMonth() + 1 };
  const monthRange = monthBounds(currentMonth.year, currentMonth.month);
  const monthRecords = records.filter(r => r.practice_date >= monthRange[0] && r.practice_date <= monthRange[1]);
  const dailyMinutes = new Map<string, number>();
  const pieceMinutes = new Map<string, DonutItem>();
  for (const record of monthRecords) {
    dailyMinutes.set(record.practice_date, (dailyMinutes.get(record.practice_date) ?? 0) + record.duration_minutes);
    const pieceKey = record.user_piece_id ?? record.piece_id ?? record.piece_title;
    const old = pieceMinutes.get(pieceKey);
    pieceMinutes.set(pieceKey, {
      label: `${record.composer_name} / ${record.piece_title}`,
      minutes: (old?.minutes ?? 0) + record.duration_minutes,
    });
  }
  const chartItems: DonutItem[] = view === 'date'
    ? [...dailyMinutes].sort(([a], [b]) => a.localeCompare(b)).map(([label, minutes]) => ({ label, minutes }))
    : [...pieceMinutes.values()].sort((a, b) => b.minutes - a.minutes);
  const dayGroups = useMemo(() => {
    if (!history || view !== 'date') return [];
    const map = new Map<string, PracticeRow[]>();
    records.forEach((record) => {
      const existing = map.get(record.practice_date) ?? [];
      map.set(record.practice_date, [...existing, record]);
    });
    return [...map];
  }, [records, history, view]);
  const byPiece = useMemo(() => {
    if (view !== 'piece') return [];
    const map = new Map<string, { composer: string; title: string; total: number; records: PracticeRow[] }>();
    records.forEach(r => {
      const key = r.user_piece_id ? `user:${r.user_piece_id}` : `master:${r.piece_id}`;
      const item = map.get(key) ?? { composer: r.composer_name, title: r.piece_title, total: 0, records: [] };
      item.total += r.duration_minutes;
      item.records.push(r);
      map.set(key, item);
    });
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [records, view]);

  function shiftMonth(delta: number) {
    const d = new Date(month.year, month.month - 1 + delta, 1);
    setMonth({ year: d.getFullYear(), month: d.getMonth() + 1 });
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pb-8">
      <h1 className="sr-only">{history ? '過去の練習' : '練習管理'}</h1>
      <div className="sticky top-16 z-30 bg-ink-50/95 backdrop-blur-md py-3 flex items-center justify-between gap-2 mb-5">
        <div role="group" aria-label="練習の表示" className="community-filters flex items-center gap-2">
          <button type="button" onClick={() => setHistory(false)} aria-pressed={!history} className="community-filter">
            練習管理
          </button>
          <button type="button" onClick={() => setHistory(true)} aria-pressed={history} className="community-filter">
            過去の練習
          </button>
        </div>
        <button type="button" onClick={() => navigate('createPractice')}
          className="toolbar-submit bg-teal-600 text-white rounded-xl hover:bg-teal-700">
          練習記録
        </button>
      </div>
      {history ? (
        <div className="flex items-center justify-center gap-5 mb-6">
          <button onClick={() => shiftMonth(-1)} aria-label="前月" className="p-2"><ChevronLeft /></button>
          <strong className="text-lg">{month.year}年{month.month}月</strong>
          <button onClick={() => shiftMonth(1)} aria-label="翌月" className="p-2"><ChevronRight /></button>
        </div>
      ) : (
        <section className="community-entry mb-6">
          <div className="flex flex-wrap items-center justify-between gap-1 mb-2">
            <h2 className="font-medium text-sm text-ink-800">練習時間の実績</h2>
            <div className="flex" role="group" aria-label="集計期間">
              {(['today', 'week', 'month'] as const).map(p => (
                <button key={p} onClick={() => setPeriod(p)} aria-pressed={period === p}
                  className="community-filter">
                  {p === 'today' ? '今日' : p === 'week' ? '今週' : '今月'}
                </button>
              ))}
            </div>
          </div>
          <p className="text-3xl font-semibold text-teal-700 tabular-nums" aria-live="polite">
            {loading || error || !isSignedIn ? '—' : actualMinutes} <span className="text-base font-normal">分</span>
          </p>
        </section>
      )}
      <div role="group" aria-label="集計方法" className="flex gap-2 mb-5">
        <button onClick={() => setView('date')} aria-pressed={view === 'date'} className="community-filter">日付別</button>
        <button onClick={() => setView('piece')} aria-pressed={view === 'piece'} className="community-filter">曲別</button>
      </div>
      {loading && <p className="text-sm text-ink-600">練習記録を読み込み中…</p>}
      {!loading && !error && isSignedIn && <PracticeDonut items={chartItems}
        title={history ? `${month.year}年${month.month}月の練習時間の内訳` : '今月の練習時間の内訳'} />}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {!isSignedIn && isLoaded && <p>練習記録を見るにはログインしてください。</p>}
      {!loading && !error && isSignedIn && records.length === 0 && !history && view === 'piece' && <p className="text-sm text-ink-500">練習記録はまだありません。</p>}
      {!loading && !error && isSignedIn && view === 'date' && !history && (
        <PracticeWeeks key={now} weeks={weeks} currentWeek={currentWeek} today={now}
          openRecord={id => navigate('practiceDetail', { id })} />
      )}
      {!loading && !error && isSignedIn && view === 'date' && history && (
        <div className="space-y-5">
          {dayGroups.map(([date, rows]) => (
            <section key={date} className="community-entry space-y-2">
              <div className="flex justify-between items-center text-sm text-ink-700">
                <h2 className="font-semibold flex gap-2 items-center"><Calendar size={16} /> {date}</h2>
                <span><Clock size={14}
                  className="inline" /> 合計 {rows.reduce((sum, r) => sum + r.duration_minutes, 0)} 分</span>
              </div>
              {rows.map(r => (
                <button key={r.id} onClick={() => navigate('practiceDetail', { id: r.id })}
                  className="w-full border-b border-ink-100 py-3 text-left hover:bg-teal-50">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-sm text-ink-900">
                      <Music2 size={16} className="text-teal-600" />
                      <span><span
                        className="italic text-ink-500">{r.composer_name}</span> / {r.piece_title}</span>
                    </span>
                    <span className="text-teal-700 text-sm font-semibold whitespace-nowrap">{r.duration_minutes}分</span>
                  </div>
                  {r.comment && <p className="text-xs text-ink-500 mt-2 pl-6">{r.comment}</p>}
                </button>
              ))}
            </section>
          ))}
        </div>
      )}
      {!loading && !error && isSignedIn && view === 'piece' && (
        <div className="space-y-4">
          {byPiece.map((p, i) => (
            <div key={i} className="community-entry">
              <h2 className="text-sm font-semibold text-ink-900">{p.composer} / {p.title}</h2>
              <p className="text-sm text-teal-700 mt-1">{p.total}分</p>
              <div className="mt-3 space-y-1">
                {p.records.map(r => (
                  <button key={r.id} onClick={() => navigate('practiceDetail', { id: r.id })}
                    className="w-full flex justify-between text-sm py-3 border-b border-ink-100 hover:bg-teal-50">
                    <span>{r.practice_date}</span><span>{r.duration_minutes}分</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
