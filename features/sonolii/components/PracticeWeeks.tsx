import { useViewState } from '../lib/useViewState';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { groupPracticePieces, type practiceWeeks, shortTime } from '../lib/practiceWeeks';

type Props = {
  weeks: ReturnType<typeof practiceWeeks>;
  currentWeek: number;
  today: string;
  view: 'date' | 'piece';
  openRecord: (id: string) => void;
};

function shortDate(date: string) {
  return Number(date.slice(5, 7)) + '/' + Number(date.slice(8));
}

export default function PracticeWeeks({ weeks, currentWeek, today, view, openRecord }: Props) {
  const [index, setIndex] = useViewState('index:' + weeks[0][0].date, currentWeek);
  const [selected, setSelected] = useViewState('selected:' + weeks[0][0].date, '');
  const days = weeks[index];
  const pieces = view === 'piece' ? groupPracticePieces(days.flatMap(day => day.rows)) : [];
  const active = view === 'date' ? days.find(day => day.date === selected) : pieces.find(piece => piece.key === selected);
  const month = Number(days[0].date.slice(5, 7));
  const piecePeak = Math.max(1, ...pieces.map(piece => piece.minutes));
  const total = days.reduce((sum, day) => sum + day.minutes, 0);
  const peak = Math.max(1, ...weeks.flat().map(day => day.minutes));

  function changeWeek(next: number) {
    setSelected('');
    setIndex(next);
  }

  return (
    <section className="community-entry" aria-label={view === 'date' ? '日別練習時間' : '曲別練習時間'}>
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <h2 className="text-sm font-semibold">{month}月の練習時間</h2>
        <div className="flex items-center text-sm">
          <button type="button" aria-label="前の週" disabled={index === 0}
            className="p-3 disabled:opacity-30" onClick={() => changeWeek(index - 1)}>
            <ChevronLeft size={18} />
          </button>
          <span className="text-gold-700">第{index + 1}週</span>
          <button type="button" aria-label="次の週" disabled={index === weeks.length - 1}
            className="p-3 disabled:opacity-30" onClick={() => changeWeek(index + 1)}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <p className="text-xs text-ink-500 mb-4" aria-live="polite">
        第{index + 1}週　{shortDate(days[0].date)} 〜 {shortDate(days[days.length - 1].date)}　合計 {total}分
      </p>
      {view === 'date' ? (
        <div className="grid grid-cols-7 tabular-nums text-[10px] sm:text-xs">
          {days.map(({ date, minutes, rows, weekday }) => (
            <button key={date} style={{ gridColumnStart: weekday + 1 }} type="button" disabled={!rows.length}
              aria-label={`${date}、${minutes}分、${rows.length}件`}
              aria-expanded={rows.length > 1 ? selected === date : undefined}
              onClick={() => {
                if (rows.length === 1) openRecord(rows[0].id);
                else setSelected(selected === date ? '' : date);
              }}
              className="group min-w-0 disabled:cursor-default">
              <span className="flex h-40 flex-col justify-end items-center border-b border-ink-300">
                <span className={minutes ? 'text-ink-800 mb-1' : 'text-ink-400 mb-1'}>{shortTime(minutes)}</span>
                <span className={`w-1/2 max-w-9 group-hover:bg-gold-500 ${selected === date ? 'bg-gold-500' : 'bg-teal-400'}`}
                  style={{ height: minutes ? Math.max(3, 128 * minutes / peak) : 0 }} />
              </span>
              <span className={`block pt-2 ${date === today ? 'text-gold-700' : 'text-ink-500'}`}>{shortDate(date)}
                <span className="block mt-1">{'月火水木金土日'[weekday]}</span>
              </span>
            </button>
          ))}
        </div>
      ) : pieces.length === 0 ? (
        <p className="text-sm text-ink-500">この週の練習記録はありません。</p>
      ) : (
        <>
          <div className="flex overflow-x-auto pb-2 tabular-nums">
            {pieces.map(({ key, minutes, label, rows }, i) => (
              <button key={key} type="button" className="group flex-1 min-w-14 text-xs focus-visible:outline-offset-[-2px]"
                aria-label={`${i + 1}番、${label}、${minutes}分`}
                aria-expanded={rows.length > 1 ? selected === key : undefined}
                onClick={() => {
                  if (rows.length === 1) openRecord(rows[0].id);
                  else setSelected(selected === key ? '' : key);
                }}>
                <span className="flex h-40 flex-col justify-end items-center border-b border-ink-300">
                  <span className="text-ink-800 mb-1">{shortTime(minutes)}</span>
                  <span className={`w-1/2 max-w-9 group-hover:bg-gold-500 ${selected === key ? 'bg-gold-500' : 'bg-teal-400'}`}
                    style={{ height: Math.max(3, 128 * minutes / piecePeak) }} />
                </span>
                <span className="inline-block mt-2 rounded-full border border-teal-400 min-w-5 leading-5">{i + 1}</span>
              </button>
            ))}
          </div>
          <ol aria-label="曲名の凡例" className="mt-3 space-y-2 text-sm">
            {pieces.map(({ key, label, minutes }, i) => (
              <li key={key} className="flex gap-2 items-start">
                <span className="shrink-0 rounded-full border border-teal-400 text-center min-w-5 text-xs leading-5">{i + 1}</span>
                <span className="flex-1 min-w-0">{label}</span>
                <span className="shrink-0 text-teal-700">{minutes}分</span>
              </li>
            ))}
          </ol>
        </>
      )}
      {active && (
        <div className="mt-5 text-sm">
          <h3 className="text-gold-700">{'date' in active ? shortDate(active.date) : active.label} の練習記録</h3>
          {active.rows.map(row => (
            <button key={row.id} type="button" onClick={() => openRecord(row.id)}
              className="flex w-full items-center justify-between gap-3 border-b border-ink-100 py-3 text-left hover:bg-teal-50">
              <span className="min-w-0">{view === 'piece' ? row.practice_date : `${row.composer_name} / ${row.piece_title}`}
                {row.comment && <span className="block text-xs text-ink-500">{row.comment}</span>}
              </span>
              <span className="shrink-0 text-teal-700">{row.duration_minutes}分</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
