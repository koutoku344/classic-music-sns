import { useState } from 'react';
import { Trophy as Cup } from 'lucide-react';
import type { TrophyType, TrophyRank } from '../types';

const names = { expression: '発信', exploration: '探求', connection: '交流' };
const units = { expression: '件', exploration: '分', connection: '件' };
const hints = {
  expression: '音声付きの演奏投稿を集計します。同じ音声の再投稿は月に1回までです。',
  exploration: '練習日を基準に、練習時間を1分につき1ptとして集計します。',
  connection: '他の人の演奏投稿に自分が付けたいいねを1件につき1ptとして集計します。',
};
const styles = {
  bronze: ['ビギナー', 'text-amber-800 bg-orange-50'],
  silver: ['アマチュア', 'text-slate-600 bg-slate-100'],
  gold: ['プロフェッショナル', 'text-yellow-700 bg-yellow-50'],
  platinum: ['レジェンド', 'text-teal-700 bg-teal-50'],
  diamond: ['マエストロ', 'text-sky-700 bg-sky-50'],
} as const;

export type MonthlyTrophy = {
  type: TrophyType;
  rank: TrophyRank;
  progress?: {
    month: string;
    value: number;
    percent: number;
    target: number | null;
    nextRank: TrophyRank | null;
    remaining: number;
  };
};

export type Badge = { rank: TrophyRank; types: TrophyType[] };

export function TrophyMark({ badge }: { badge?: Badge }) {
  const [open, setOpen] = useState(false);
  if (!badge) return null;
  const [name, color] = styles[badge.rank];
  const text = name + '（' + badge.types.map(type => names[type]).join('・') + '）';
  return (
    <span className="relative inline-flex shrink-0 align-middle">
      <button type="button" aria-label={text} aria-expanded={open}
        className={`inline-flex gap-0.5 items-center rounded-full px-1.5 py-1 text-xs font-medium ${color}`}
        onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onClick={event => { event.stopPropagation(); setOpen(true); }}
        onBlur={() => setOpen(false)} onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}>
        <Cup size={14} />×{badge.types.length}
      </button>
      {open && <span role="tooltip" className="absolute top-full left-1/2 -translate-x-1/2 z-10 mt-1 w-36 text-center rounded-lg bg-ink-900 text-white text-xs p-2 pointer-events-none">{text}</span>}
    </span>
  );
}

export function TrophyPanel({ items, mine = false }: { items?: MonthlyTrophy[]; mine?: boolean }) {
  const [selected, setSelected] = useState<TrophyType | null>(null);
  if (!items?.length) return mine ? <p className="text-xs text-ink-500">トロフィーを取得できませんでした。</p> : null;
  const current = items.find(item => item.type === selected);
  const month = mine && items[0].progress?.month;
  const detail = mine && current?.progress;
  return (
    <section aria-label="トロフィー" className="mt-4 border-t border-ink-100 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-1 mb-3">
        <h2 className="text-sm font-medium text-ink-800">今月のトロフィー</h2>
        {month && <span className="text-xs text-ink-500">{month.replace('-', '年')}月・毎月1日更新</span>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {items.map(({ type, rank, progress }) => {
          const [name, color] = styles[rank];
          return (
            <button type="button" key={type} aria-expanded={selected === type}
              onClick={() => setSelected(selected === type ? null : type)}
              className={`min-w-0 flex flex-col items-center gap-1 px-1.5 sm:px-3 rounded-xl py-3 ${color} ${selected === type ? 'ring-1 ring-current' : ''}`}>
              <Cup size={21} strokeWidth={1.7} />
              <span className="text-sm font-medium">{names[type]}</span>
              <span className="flex flex-1 items-center text-[11px] leading-tight">{name}</span>
              {mine && progress && typeof progress.percent === 'number' && <>
                <span aria-hidden="true" className="mt-1 w-full h-1.5 overflow-hidden rounded-full bg-black/10">
                  <span className="block h-full rounded-full bg-current" style={{ width: progress.percent + '%' }} />
                </span>
                <span className="text-xs font-medium tabular-nums">
                  {progress.nextRank ? progress.percent + '%' : 'MAX'}
                </span>
                <span className="text-[11px]">
                  {progress.nextRank ? 'あと' + progress.remaining.toLocaleString('ja-JP') + units[type] : '最高ランク'}
                </span>
              </>}
            </button>
          );
        })}
      </div>
      {current && <div className="mt-3 text-xs leading-relaxed text-ink-600" role="status">
        <p>{hints[current.type]}</p>
        {detail && typeof detail.value === 'number' && (
          <p className="mt-1 font-medium text-teal-700">
            今月の実績：{detail.value.toLocaleString('ja-JP')}{units[current.type]}
            {current.type !== 'expression' && '（' + detail.value.toLocaleString('ja-JP') + 'pt）'}
            {detail.nextRank && detail.target !== null
              ? ' ／ ' + styles[detail.nextRank][0] + 'の条件：' + detail.target.toLocaleString('ja-JP') + units[current.type]
              : ' ／ 最高ランクに到達しました'}
          </p>
        )}
      </div>}
    </section>
  );
}
