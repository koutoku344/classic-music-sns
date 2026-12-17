import { canStartRefresh, isRefreshSwipe } from '../lib/messageSwipe';
import LoadError from '../components/LoadError';
import { userMessage } from '../lib/userMessage';
import ProfileImage from '../components/ProfileImage';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/react';
import { Mail } from 'lucide-react';
import type { ScreenName } from '../types';
import { listConversations, type ConversationRow } from '../lib/messageApi';

export default function Messages({navigate}:{navigate:(s:ScreenName,params?:Record<string,string>)=>void}){
 const {isLoaded,isSignedIn,getToken}=useAuth();
 const [rows,setRows]=useState<ConversationRow[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [search,setSearch]=useState('');
 const [retry,setRetry]=useState(0);
 const start = useRef<{ clientX: number; clientY: number } | null>(null);
 const [pulling, setPulling] = useState(false);
 useEffect(() => {
   // Avoid triggering both browser pull-to-refresh and our own reload.
   const root = document.documentElement;
   const previous = root.style.overscrollBehaviorY;
   root.style.overscrollBehaviorY = 'contain';
   return () => { root.style.overscrollBehaviorY = previous; };
 }, []);
 useEffect(() => {
   if (!isLoaded) return;
   if (!isSignedIn) { setRows([]); setLoading(false); setError(''); return; }
   let active = true;
   let pending = false;
   async function refresh() {
     if (pending) return;
     pending = true;
     try {
       const data = await listConversations(getToken);
       if (active) { setRows(data); setError(''); }
     } catch (e) {
       if (active) setError(userMessage(e, '会話を読み込めませんでした。'));
     } finally {
       pending = false;
       if (active) setLoading(false);
     }
   }
   setLoading(true);
   setError('');
   void refresh();
   const timer = window.setInterval(() => {
     if (document.visibilityState === 'visible') void refresh();
   }, 10000);
   return () => { active = false; window.clearInterval(timer); };
 }, [isLoaded, isSignedIn, getToken, retry]);
 const visible=rows.filter(r=>r.partner_name?.toLowerCase().includes(search.toLowerCase()));
 return <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 space-y-4 min-h-[calc(100dvh-9rem)]"
  onTouchStart={event => {
    start.current = null;
    setPulling(false);
    const page = document.scrollingElement;
    if (!page || event.touches.length !== 1) return;
    if (!canStartRefresh(page)) return;
    const point = event.touches[0];
    start.current = { clientX: point.clientX, clientY: point.clientY };
  }}
  onTouchMove={event => {
    if (!start.current) return;
    const point = event.touches[0];
    if (event.touches.length !== 1 || point.clientY < start.current.clientY - 8) {
      start.current = null;
      setPulling(false);
      return;
    }
    setPulling(isRefreshSwipe(start.current, point));
  }}
  onTouchCancel={() => { start.current = null; setPulling(false); }}
  onTouchEnd={event => {
    const origin = start.current;
    start.current = null;
    setPulling(false);
    if (!origin || event.touches.length || !event.changedTouches.length) return;
    if (document.scrollingElement && canStartRefresh(document.scrollingElement)
      && isRefreshSwipe(origin, event.changedTouches[0])) {
      window.location.reload();
    }
  }}>
  {pulling && <span role="status" className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-full border border-ink-200 bg-white px-4 py-2 text-sm text-gold-600 shadow-lg pointer-events-none">離して更新</span>}
  <h1 className="font-serif text-2xl font-bold text-ink-900">メッセージ</h1>
  <input aria-label="会話を検索" placeholder="名前で会話を検索" value={search} onChange={e=>setSearch(e.target.value)}
   className="w-full px-4 py-3 border border-ink-200 rounded-xl bg-white text-sm"/>
  {loading&&<p className="text-sm text-ink-500">読み込み中…</p>}
  {!isSignedIn&&!loading&&<p>ログインすると会話を確認できます。</p>}
  {error && <LoadError message={error} retry={() => setRetry(n => n + 1)} />}
  {!loading&&isSignedIn&&!error&&visible.length===0&&<div className="text-center py-16 text-ink-400"><Mail className="mx-auto mb-3"/><p>{search.trim() ? "一致する会話がありません。" : "会話はまだありません。相手のプロフィールからメッセージを始められます。"}</p></div>}
  <div className="space-y-2">
   {visible.map(r=><button key={r.id} onClick={()=>navigate('conversation',{id:r.id})} className="w-full text-left border border-ink-100 bg-white rounded-xl p-4">
    <div className="flex justify-between items-center">
     <span className="inline-flex items-center gap-2 font-semibold text-sm"><ProfileImage userId={r.partner_id} size={36} />{r.partner_name}</span>
     {!!r.unread_count&&<span className="text-xs text-teal-700 font-bold">未読 {r.unread_count}</span>}
    </div>
    <p className="text-sm text-ink-500 truncate mt-1">{r.last_message??'メッセージを送って会話を始めましょう'}</p>
   </button>)}
  </div>
 </div>;
}
