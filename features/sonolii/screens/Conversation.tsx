import MoreActions from '../components/MoreActions';
import ReportControl from '../components/ReportControl';
import { backTo } from '../lib/navigation';
import { userMessage } from '../lib/userMessage';
import ProfileImage from '../components/ProfileImage';
import { useEffect, useState } from 'react';
import { BlockControl } from '../components/SafetyControls';
import { useAuth } from '@clerk/react';
import { ArrowLeft, Send } from 'lucide-react';
import type { ScreenName } from '../types';
import { getConversation, listMessages, listNewMessages, markConversationRead, sendMessage, type ConversationRow, type MessageRow } from '../lib/messageApi';
import { mergeMessages } from '../lib/messageHistory';
import { API_BASE } from '../lib/repertoireApi';

export default function Conversation({conversationId,navigate}:{conversationId:string;navigate:(s:ScreenName,params?:Record<string,string>)=>void}){
 const {getToken}=useAuth();
 const [conversation,setConversation]=useState<ConversationRow|null>(null);
 const [messages,setMessages]=useState<MessageRow[]>([]);
 const [cursor,setCursor]=useState<string|null>(null);
 const [myId,setMyId]=useState('');
 const [draft,setDraft]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(true);
 const [retry, setRetry] = useState(0);

 useEffect(() => {
  let active = true;
  let polling = false;
  let initialized = false;
  let archived = false;
  let newestId: string | undefined;
  let readId: string | undefined;

  async function refresh() {
   if (polling || archived) return;
   polling = true;
   try {
    if (!initialized) {
     const [details, page, profile] = await Promise.all([
      getConversation(conversationId, getToken),
      listMessages(conversationId, getToken),
      getToken().then(async token => {
       if (!token) throw Error('ログインしてください。');
       const response = await fetch(API_BASE + '/me/profile', {
        headers: { Authorization: 'Bearer ' + token }, cache: 'no-store',
       });
       if (!response.ok) throw Error('プロフィールを取得できませんでした。');
       return response.json() as Promise<{ profile: { user_id: string } }>;
      }),
     ]);
     if (!active) return;
     archived = details.archived === true || page.archived === true;
     setConversation(archived ? { ...details, archived: true, partner_id: null, partner_name: '退会済みユーザー' } : details);
     setMyId(profile.profile.user_id);
     setMessages(page.messages.slice().reverse());
     setCursor(page.nextCursor);
     newestId = page.messages[0]?.id;
     initialized = true;
     setError('');
    } else {
     // Forward paging fetches consecutive messages without changing the older-history cursor.
     let more: string | null;
     do {
      const page = newestId
       ? await listNewMessages(conversationId, getToken, newestId)
       : await listMessages(conversationId, getToken);
      if (!active) return;
      if (page.archived) {
       archived = true;
       setConversation(previous => previous && { ...previous, archived: true, partner_id: null, partner_name: '退会済みユーザー' });
       setMessages([]);
       setCursor(null);
       setDraft('');
       setRetry(value => value + 1);
       return;
      }
      if (newestId) {
       newestId = page.messages.at(-1)?.id ?? newestId;
       more = page.nextCursor;
      } else {
       newestId = page.messages[0]?.id;
       setCursor(page.nextCursor);
       more = null;
      }
      setMessages(previous => mergeMessages(previous, page.messages));
     } while (more);
    }
    if (newestId && readId !== newestId && document.visibilityState !== 'hidden') {
     await markConversationRead(conversationId, getToken, newestId);
     readId = newestId;
    }
   } catch (cause) {
    if (active && !initialized) setError(userMessage(cause, '会話を取得できませんでした。'));
   } finally {
    polling = false;
    if (active) setLoading(false);
   }
  }

  setLoading(true);
  setError('');
  void refresh();
  const refreshVisible = () => {
   if (document.visibilityState === 'visible') void refresh();
  };
  const timer = window.setInterval(refreshVisible, 10_000);
  document.addEventListener('visibilitychange', refreshVisible);
  return () => {
   active = false;
   window.clearInterval(timer);
   document.removeEventListener('visibilitychange', refreshVisible);
  };
 }, [conversationId, getToken, retry]);
 async function send(e:React.FormEvent){
  e.preventDefault();
  if(busy||conversation?.archived||!draft.trim())return;
  setBusy(true);setError('');
  try{
   const message=await sendMessage(conversationId,draft,getToken);
   setMessages(previous => mergeMessages(previous, [message]));
   setDraft('');
  }catch(e){setError(userMessage(e, '送信できませんでした。'));}
  finally{setBusy(false);}
 }
 async function loadOlder(){
  if(!cursor||busy)return;
  setError('');
  setBusy(true);
  try{
   const page=await listMessages(conversationId,getToken,cursor);
   setMessages(previous => mergeMessages(previous, page.messages));
   setCursor(page.nextCursor);
  }catch(e){setError(userMessage(e, '過去のメッセージを読み込めませんでした。'));}finally{setBusy(false);}
 }
 const partnerId = conversation?.archived ? null : conversation?.partner_id;
 const partnerName = conversation?.partner_name ?? '会話';
 const partner = <><ProfileImage userId={partnerId} size={36} /><span className="truncate">{partnerName}</span></>;
 return <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4 flex flex-col gap-3" style={{minHeight:'calc(100vh - 8rem)'}}>
  <div className="flex items-center gap-3 pb-4 border-b border-ink-100">
   <button aria-label="戻る" onClick={()=>backTo(navigate, 'messages')}><ArrowLeft size={20}/></button>
   {partnerId
     ? <button type="button" onClick={() => navigate('userProfile', { id: partnerId })}
         aria-label={`${partnerName}のプロフィールを開く`}
         className="touch-target flex min-w-0 items-center gap-3 text-left font-semibold text-ink-900 hover:text-teal-700">
         {partner}
       </button>
     : <span className="flex min-w-0 items-center gap-3 font-semibold text-ink-900">{partner}</span>}
   {partnerId && <div className="ml-auto">
     <MoreActions label="会話相手の操作">
       <BlockControl targetId={partnerId} onBlocked={() => navigate('messages')} />
     </MoreActions>
   </div>}
  </div>
  {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
  {!loading && error && !conversation && (
   <button type="button" onClick={() => setRetry(value => value + 1)} className="text-sm text-teal-700">再試行</button>
  )}
  {loading?<p className="text-sm text-ink-500">会話を読み込み中…</p>:
  <div className="flex-1 space-y-3 py-3">
   {cursor&&<button disabled={busy} className="block mx-auto text-sm text-teal-700" onClick={()=>void loadOlder()}>以前のメッセージを表示</button>}
   {!loading&&!error&&messages.length===0&&<p className="text-center py-8 text-sm text-ink-400">まだメッセージはありません。</p>}
   {messages.filter(m => !conversation?.archived || m.sender_id === myId).map(m=><div key={m.id} className={'flex '+(m.sender_id===myId?'justify-end':'justify-start')}>
    <div className={'relative max-w-[78%] px-4 py-2.5 break-words '+(m.sender_id===myId?'border-r-2 border-gold-500 bg-gold-50 text-ink-900':'border-l-2 border-teal-400 bg-teal-50 text-ink-800')}>
     <p className="text-sm whitespace-pre-wrap break-words">{m.body}</p>
     <div className="mt-1 flex items-center justify-between gap-2">
       <time className="text-xs opacity-70">{new Date(m.created_at).toLocaleString('ja-JP',{dateStyle:'short',timeStyle:'short'})}</time>
       {myId && m.sender_id !== myId && (
         <MoreActions label="メッセージの操作" align="start">
           <ReportControl targetType="message" targetId={m.id} />
         </MoreActions>
       )}
     </div>
    </div>
   </div>)}
  </div>}
  {conversation?.archived ? (
    <p className="py-3 text-sm text-ink-600">相手が退会したため、この会話は履歴のみ表示します。</p>
  ) : conversation?.blocked ? <p className="py-3 text-sm text-ink-600">この会話は履歴のみ表示します。</p> : <form onSubmit={e=>void send(e)} className="flex gap-2 border-b border-ink-300 focus-within:border-teal-600 pt-3">
   <input aria-label="メッセージ本文" maxLength={2000} value={draft} onChange={e=>setDraft(e.target.value)}
    placeholder="メッセージを入力..." className="flex-1 min-w-0 bg-transparent py-3 text-sm"/>
   <button type="submit" disabled={loading||busy||!conversation||!draft.trim()} aria-label="送信" className="p-3 text-teal-700 disabled:opacity-50"><Send size={18}/></button>
  </form>}
 </div>;
}
