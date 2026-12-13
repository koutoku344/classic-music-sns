import { useState } from 'react';
import { Trophy as Cup } from 'lucide-react';
import type { Trophy, TrophyType, TrophyRank } from '../types';

const names = { expression: '発信', exploration: '探求', connection: '交流' };
const hints = {
  expression: '演奏を投稿した日が増えると育ちます。',
  exploration: 'レパートリーに違う曲を登録すると育ちます。',
  connection: '他の人の演奏にコメントしたり、自分の演奏にコメントをもらったりすると育ちます。',
};
const styles = {
  bronze: ['ブロンズ', 'text-amber-800 bg-orange-50'],
  silver: ['シルバー', 'text-slate-600 bg-slate-100'],
  gold: ['ゴールド', 'text-yellow-700 bg-yellow-50'],
  platinum: ['プラチナ', 'text-teal-700 bg-teal-50'],
  diamond: ['ダイヤモンド', 'text-sky-700 bg-sky-50'],
} as const;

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

export function TrophyPanel({ items, mine = false }: { items?: (Pick<Trophy, 'type' | 'rank'> & { progress?: string })[]; mine?: boolean }) {
  const [selected, setSelected] = useState<TrophyType | null>(null);
  if (!items?.length) return mine ? <p className="text-xs text-ink-500">トロフィーを取得できませんでした。</p> : null;
  const current = items.find(item => item.type === selected);
  return (
    <section aria-label="トロフィー" className="mt-4 border-t border-ink-100 pt-4">
      <h2 className="text-sm font-medium text-ink-800 mb-3">トロフィー</h2>
      <div className="grid grid-cols-3 gap-2">
        {items.map(({ type, rank }) => {
          const [name, color] = styles[rank];
          return <button type="button" key={type} aria-expanded={selected === type}
            onClick={() => setSelected(selected === type ? null : type)}
            className={`flex flex-col items-center gap-1 rounded-xl py-3 ${color} ${selected === type ? 'ring-1 ring-current' : ''}`}>
            <Cup size={21} strokeWidth={1.7} />
            <span className="text-sm font-medium">{names[type]}</span>
            <span className="text-[11px]">{name}</span>
          </button>;
        })}
      </div>
      {current && <p className="mt-3 text-xs leading-relaxed text-ink-600" role="status">
        {hints[current.type]}{mine && current.progress && <span className="block mt-1 text-teal-700">{current.progress}</span>}
      </p>}
    </section>
  );
}
