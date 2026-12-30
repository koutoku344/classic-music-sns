'use client';

import { useAuth } from '@clerk/react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { backTo } from '../lib/navigation';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { formatOperationsDate, operationRequest } from '../lib/operationsApi';
import type { ScreenName } from '../types';

const categories = { bug: '不具合・使い方', account: 'アカウント・退会', rights: '権利侵害', other: 'その他' };
type Thread = {
  id: string; category: keyof typeof categories; closed_at: string | null;
  requester_name?: string | null; preview?: string | null; created_at?: string;
};
type Detail = Thread & { messages: { id: string; staff: boolean; body: string; created_at?: string }[] };
const inputClass = 'block w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm';

export default function Support({ navigate, admin = false }: { navigate?: (screen: ScreenName) => void; admin?: boolean }) {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const base = admin ? '/admin/support' : '/me/support';
  const [threads, setThreads] = useState<Thread[]>([]);
  const [thread, setThread] = useState<Detail | null>(null);
  const [category, setCategory] = useState<keyof typeof categories>('bug');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (id?: string) => {
    if (id) {
      const result = await operationRequest<{ thread: Detail }>(getToken, base + '/' + id);
      setThread(result.thread);
    } else {
      const result = await operationRequest<{ threads: Thread[] }>(getToken, base);
      setThreads(result.threads);
      setReady(true);
    }
  }, [getToken, base]);

  useEffect(() => {
    if (isSignedIn) void load().catch((error: Error) => setError(error.message));
    else { setThreads([]); setThread(null); setReady(false); }
  }, [isSignedIn, load]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy || !body.trim()) return;
    setBusy(true);
    setError('');
    try {
      if (thread) {
        await operationRequest(getToken, base + '/' + thread.id + '/messages', 'POST', { body });
        await load(thread.id);
      } else {
        const result = await operationRequest<{ thread: Thread }>(getToken, base, 'POST', { body, category });
        await load(result.thread.id);
        await load();
      }
      setBody('');
    } catch (error) {
      setError(error instanceof Error ? error.message : '送信できませんでした。');
    } finally { setBusy(false); }
  }

  async function finish(remove: boolean) {
    if (busy || !thread || (remove && !window.confirm('対応済みの問い合わせと会話を削除しますか？'))) return;
    setBusy(true);
    try {
      const path = base + '/' + thread.id;
      if (remove) {
        await operationRequest(getToken, path, 'DELETE');
        setThread(null);
      } else {
        await operationRequest(getToken, path + '/close', 'POST', {});
        await load(thread.id);
      }
      await load();
    } catch { setError('操作を完了できませんでした。'); }
    finally { setBusy(false); }
  }

  return <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">
    {navigate && <button type="button" onClick={() => backTo(navigate, 'help')} className="text-sm text-teal-700">ヘルプに戻る</button>}
    {admin && <a href="/admin" className="touch-target inline-flex items-center gap-1.5 text-sm text-ink-600 hover:text-ink-900">
      <ArrowLeft size={18} aria-hidden="true" /> 全体管理に戻る
    </a>}
    <h1 className="font-serif text-2xl font-bold">{admin ? '問い合わせ対応' : 'お問い合わせ'}</h1>

    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {isLoaded && !isSignedIn && <a className="text-teal-700 underline" href="/auth">ログイン</a>}
    {isSignedIn && ready && <>
      {admin && threads.length === 0 && <p className="text-sm text-ink-500">問い合わせはありません。</p>}
      <ul className="space-y-2">
        {threads.map(item => <li key={item.id} className={admin ? 'community-entry' : undefined}>
          <button type="button"
            className={admin ? 'touch-target flex w-full items-center justify-between gap-3 py-2 text-left text-sm hover:text-teal-700' : 'text-sm text-teal-700 underline'}
            onClick={() => {
              setError(''); setBody(''); void load(item.id).catch((error: Error) => setError(error.message));
            }}>
            {admin ? <>
              <span className="font-medium">{item.requester_name || 'ユーザー名未設定'} · {categories[item.category]}</span>
              <span className="flex shrink-0 items-center gap-2 text-xs text-ink-500">
                {item.closed_at ? '対応完了' : '対応中'} <ChevronRight size={16} aria-hidden="true" />
              </span>
            </> : `${categories[item.category]} ${item.closed_at ? '（対応完了）' : '（対応中）'} · ${item.id.slice(0, 8)}`}
          </button>
          {admin && <>
            {item.preview && <p className="line-clamp-2 text-sm text-ink-700">{item.preview}</p>}
            <p className="mt-1 text-xs text-ink-500">{formatOperationsDate(item.created_at)}</p>
          </>}
        </li>)}
      </ul>
      {thread && <section className="community-entry space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">{categories[thread.category]}</h2>
          <button type="button" className="text-xs underline" onClick={() => { setThread(null); setBody(''); }}>一覧に戻る</button>
        </div>
        {admin && <p className="text-sm text-ink-600">
          {thread.requester_name || 'ユーザー名未設定'} · {formatOperationsDate(thread.created_at)}
        </p>}
        {thread.messages.map(message => <article key={message.id} className="border-b border-ink-100 pb-2">
          <p className="text-xs font-medium">{message.staff ? 'Sonolii運営' : admin ? thread.requester_name || '問い合わせ送信者' : '問い合わせ送信者'}
            {admin && <span className="ml-2 font-normal text-ink-500">{formatOperationsDate(message.created_at)}</span>}</p>
          <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
        </article>)}
        {thread.closed_at && <p role="status" className="text-sm">対応完了</p>}
        {admin && <button type="button" disabled={busy} className="text-sm underline"
          onClick={() => void finish(Boolean(thread.closed_at))}>{thread.closed_at ? '会話を削除する' : '対応を完了する'}</button>}
      </section>}
      {(!thread && !admin || thread && !thread.closed_at) && <form onSubmit={send} className="community-entry space-y-3">
        {!thread && <label className="block text-sm">問い合わせ種別
          <select className={inputClass} value={category} onChange={event => setCategory(event.target.value as keyof typeof categories)}>
            {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>}
        <label className="block text-sm">内容（2,000文字まで）
          <textarea className={inputClass} value={body} onChange={event => setBody(event.target.value)} maxLength={2000} rows={5} required />
        </label>
        <p className="text-xs text-ink-500">パスワード、確認コード、決済情報は入力しないでください。</p>
        <button type="submit" disabled={busy || !body.trim()} className="rounded-lg bg-teal-700 px-3 py-2 text-sm text-white disabled:opacity-50">送信</button>
      </form>}
    </>}
  </main>;
}
