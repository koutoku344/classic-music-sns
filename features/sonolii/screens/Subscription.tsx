import { backTo } from '../lib/navigation';
import type { ScreenName } from '../types';
import { ArrowLeft, HardDrive } from 'lucide-react';

export default function Subscription({navigate}:{navigate:(s:ScreenName)=>void}){
 return <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6">
  <button type="button" onClick={()=>backTo(navigate, 'settings')}
   className="inline-flex items-center gap-2 text-sm text-ink-600 mb-5"><ArrowLeft size={18}/> 戻る</button>
  <div className="community-entry space-y-4">
   <h1 className="font-serif text-xl font-semibold text-ink-900">現在のプラン</h1>
   <p className="text-sm text-ink-600 leading-relaxed">
    現在は無料で利用できます。有料プランは準備中です。
   </p>
   <button type="button" onClick={()=>navigate('mediaManager')}
    className="w-full flex items-center justify-center gap-2 border border-ink-200 rounded-xl py-3 text-teal-700 text-sm">
    <HardDrive size={17}/>現在の保存容量を確認する
   </button>
  </div>
 </div>;
}
