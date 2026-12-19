import { useViewState } from '../lib/useViewState';
import { groupPracticePieces, practiceWeeks } from '../lib/practiceWeeks';
import PracticeWeeks from '../components/PracticeWeeks';
import { userMessage } from '../lib/userMessage';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@clerk/react';
import type { ScreenName } from '../types';
import { getAllPractices, todayLocal } from '../lib/practiceApi';
import type { PracticeRow } from '../lib/practiceApi';
import PracticeDonut, { type DonutItem } from '../components/PracticeDonut';
import { ChevronLeft, ChevronRight } from 'lucide-react';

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
  const [period, setPeriod] = useViewState<Period>('period', 'week');
  const [view, setView] = useViewState<View>('view', 'date');
  const [history, setHistory] = useViewState('history', false);
  const [month, setMonth] = useViewState('month', () => ({ year: new Date().getFullYear(), month: new Date().getMonth() + 1 }));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const now = todayLocal();
  const currentMonth = history ? month : { year: Number(now.slice(0, 4)), month: Number(now.slice(5, 7)) };
  const [from, to] = monthBounds(currentMonth.year, currentMonth.month);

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
        const rows = await getAllPractices(getToken, from, to);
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
  }, [isLoaded, isSignedIn, getToken, from, to]);

  const weeks = useMemo(() => practiceWeeks(records, from), [records, from]);
  const currentWeek = Math.max(0, weeks.findIndex(days => days.some(day => day.date === now)));
  const days = weeks.flat();
  const periodDays = period === 'month' ? days : weeks[currentWeek];
  const actualMinutes = periodDays.reduce((total, day) =>
    period === 'today' && day.date !== now ? total : total + day.minutes, 0);
  const chartItems: DonutItem[] = view === 'date'
    ? days.map(day => ({ label: day.date, minutes: day.minutes }))
    : groupPracticePieces(days.flatMap(day => day.rows));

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
      {!loading && !error && isSignedIn && (
        <PracticeWeeks key={from} weeks={weeks} currentWeek={currentWeek} today={now} view={view}
          openRecord={id => navigate('practiceDetail', { id })} />
      )}
    </div>
  );
}
