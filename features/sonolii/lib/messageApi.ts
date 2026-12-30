import { API_BASE } from './repertoireApi';
import type { TokenGetter } from './mediaApi';

export type ConversationRow = {
 id:string; partner_name:string; partner_id?:string|null; archived?:boolean; blocked?:boolean;
 last_message?:string|null; unread_count?:number; updated_at?:string;
};
export type MessageRow = {id:string;sender_id:string;body:string;created_at:string};

async function call(path:string,getToken:TokenGetter,init:RequestInit={}):Promise<Response>{
 const token=await getToken();
 if(!token)throw Error('ログインしてください。');
 const response=await fetch(API_BASE+path,{
  ...init,cache:'no-store',signal:AbortSignal.timeout(15000),
  headers:{...(init.body?{'Content-Type':'application/json'}:{}),Authorization:'Bearer '+token}
 });
 if(!response.ok)throw Error('メッセージAPIエラー（HTTP '+response.status+'）');
 return response;
}
export const messagesReadEvent = 'sonolii:messages-read';

export async function getUnreadMessages(getToken: TokenGetter): Promise<number> {
 const data = await (await call('/conversations/unread', getToken)).json() as { unread: boolean };
 return data.unread === true ? 1 : 0;
}

export async function listConversations(getToken:TokenGetter):Promise<ConversationRow[]>{
 return (await (await call('/conversations',getToken)).json() as {conversations:ConversationRow[]}).conversations;
}
export async function getConversation(id:string,getToken:TokenGetter):Promise<ConversationRow>{
 return (await (await call('/conversations/'+encodeURIComponent(id),getToken)).json() as {conversation:ConversationRow}).conversation;
}
type MessagePage = { messages: MessageRow[]; nextCursor: string | null; archived?: boolean };

export async function listMessages(id:string,getToken:TokenGetter,cursor?:string):Promise<MessagePage>{
 return await (await call('/conversations/'+encodeURIComponent(id)+'/messages'+(cursor?'?cursor='+encodeURIComponent(cursor):''),getToken)).json();
}
export async function listNewMessages(id: string, getToken: TokenGetter, after: string): Promise<MessagePage> {
 return (await call('/conversations/' + encodeURIComponent(id) + '/messages?after=' + encodeURIComponent(after), getToken)).json();
}

export async function sendMessage(id:string,body:string,getToken:TokenGetter):Promise<MessageRow>{
 return (await (await call('/conversations/'+encodeURIComponent(id)+'/messages',getToken,{method:'POST',body:JSON.stringify({body})})).json() as {message:MessageRow}).message;
}
export async function markConversationRead(id: string, getToken: TokenGetter, through: string): Promise<void> {
 await call('/conversations/' + encodeURIComponent(id) + '/read?through=' + encodeURIComponent(through), getToken, { method: 'POST' });
 window.dispatchEvent(new Event(messagesReadEvent));
}
export async function getOrCreateConversation(partnerId:string,getToken:TokenGetter):Promise<string>{
 const response=await call('/users/'+encodeURIComponent(partnerId)+'/conversation',getToken,{method:'POST'});
 return (await response.json() as {conversationId:string}).conversationId;
}
