import { CalendarDays, Music2, Users } from 'lucide-react';
export type ProfileTileKind='performance'|'recruitment'|'practice';
export default function ProfileTile({kind,title,subtitle,compact=false,onClick}:{kind:ProfileTileKind;title:string;subtitle?:string;compact?:boolean;onClick:()=>void}){
 const Icon=kind==='recruitment'?Users:kind==='practice'?CalendarDays:Music2;
 const label=kind==='recruitment'?'募集':kind==='practice'?'練習':'演奏';
 return <button type="button" onClick={onClick} aria-label={label+'：'+title}
  className="aspect-square w-full min-w-0 overflow-hidden bg-white border border-ink-100 rounded-xl text-left hover:border-teal-300 focus-visible:outline-teal-600 flex flex-col">
  <div className={`flex-1 min-h-0 bg-ink-50 flex flex-col justify-center items-center ${compact ? "px-1 gap-1 sm:px-3 sm:gap-2" : "px-3 gap-2"}`}>
   <Icon size={28} className={compact ? "size-4 sm:size-7 text-teal-600" : "text-teal-600"}/>
   <p className={`font-medium text-ink-800 text-center break-words max-w-full ${compact ? "text-xs line-clamp-2 sm:text-sm sm:line-clamp-3" : "text-sm line-clamp-3"}`}>{title}</p>
  </div>
  <div className={`shrink-0 flex items-center justify-between ${compact ? "p-1 gap-1 sm:px-3 sm:py-2 sm:gap-2" : "px-3 py-2 gap-2"}`}>
   <span className="shrink-0 text-xs text-ink-500">{label}</span>
   {subtitle&&<span className="text-xs text-ink-400 truncate">{subtitle}</span>}
  </div>
 </button>;
}
