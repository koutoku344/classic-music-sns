import LoadError from '../components/LoadError';
import { userMessage } from '../lib/userMessage';
import ProfileImage from '../components/ProfileImage';
import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import { Mail, RefreshCw } from 'lucide-react';
import type { ScreenName } from '../types';
import { listConversations, type ConversationRow } from '../lib/messageApi';

export default function Messages({navigate}:{navigate:(s:ScreenName,params?:Record<string,string>)=>void}){
 const {isLoaded,isSignedIn,getToken}=useAuth();
 const [rows,setRows]=useState<ConversationRow[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [search,setSearch]=useState('');
 const [retry,setRetry]=useState(0);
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
 return <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 space-y-4">
  <div className="flex items-center justify-between">
   <h1 className="font-serif text-2xl font-bold text-ink-900">メッセージ</h1>
   <button aria-label="再読み込み" className="p-2 border border-ink-200 rounded-lg"
    disabled={loading || !isSignedIn} onClick={() => setRetry(n => n + 1)}><RefreshCw size={18}/></button>
  </div>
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
