'use client';

import { useAuth } from '@clerk/react';
import { ChevronRight, Plus, Send } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { OperationBack, OperationProfile, useOperationNavigation } from '../components/OperationUI';
import { backTo } from '../lib/navigation';
import { formatOperationsDate, operationRequest } from '../lib/operationsApi';
import { useViewState } from '../lib/useViewState';
import type { ScreenName } from '../types';

const categories = { bug: '不具合・使い方', account: 'アカウント・退会', rights: '権利侵害', other: 'その他' };
type Thread = {
  id: string; category: keyof typeof categories; closed_at: string | null;
  requester_name?: string | null; requester_id?: string | null; preview?: string | null;
  created_at?: string; updated_at?: string;
};
type Detail = Thread & { messages: { id: string; staff: boolean; body: string; created_at?: string }[] };
type Navigate = (screen: ScreenName, params?: Record<string, string>) => void;
const inputClass = 'block w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm';
const sendClass = 'touch-target inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm text-white disabled:opacity-50';
const statusLabels = { open: '対応中', closed: '対応完了' };
const status = (thread: Thread) => thread.closed_at ? 'closed' : 'open';

export default function Support({ navigate, admin = false, threadId }: {
  navigate?: Navigate; admin?: boolean; threadId?: string;
}) {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth();
  const go = useOperationNavigation();
  const base = admin ? '/admin/support' : '/me/support';
  const listPath = admin ? '/admin/support' : '/support';
  const newThread = !admin && threadId === 'new';
  const detailId = newThread ? undefined : threadId;
  const listing = !threadId;
  const [filter, setFilter] = useViewState<'open' | 'closed'>('support-status', 'open');
  const [threads, setThreads] = useState<Thread[]>([]);
  const [thread, setThread] = useState<Detail | null>(null);
  const [category, setCategory] = useState<keyof typeof categories>('bug');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!newThread);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const latest = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || newThread) return;
    let active = true;
    setLoading(true);
    setError('');
    const request = detailId
      ? operationRequest<{ thread: Detail }>(getToken, base + '/' + detailId)
        .then(data => { if (active) setThread(data.thread); })
      : operationRequest<{ threads: Thread[] }>(getToken, admin ? base + '?status=' + filter : base)
        .then(data => { if (active) setThreads(data.threads); });
    void request.catch((failure: Error) => { if (active) setError(failure.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [admin, base, detailId, filter, getToken, isLoaded, isSignedIn, newThread, retry, userId]);

  function open(id: string) {
    if (navigate) navigate('support', { id });
    else go(listPath + '/' + id);
  }

  function returnToList() {
    if (navigate) backTo(navigate, 'support');
    else go(listPath, 'back');
  }

  function requester(item: Thread) {
    return <OperationProfile name={item.requester_name || 'ユーザー名未設定'}
      onOpen={item.requester_id ? () => go('/users/' + item.requester_id) : undefined} />;
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy || !body.trim()) return;
    setBusy(true);
    setError('');
    try {
      if (thread) {
        const result = await operationRequest<{ message: Detail['messages'][number] }>(
          getToken, base + '/' + thread.id + '/messages', 'POST', { body },
        );
        setThread(current => current ? { ...current, messages: [...current.messages, result.message] } : current);
        requestAnimationFrame(() => latest.current?.scrollIntoView({ block: 'nearest' }));
      } else {
        const result = await operationRequest<{ thread: { id: string } }>(getToken, base, 'POST', { body, category });
        if (navigate) navigate('support', { id: result.thread.id, intent: 'complete' });
        else open(result.thread.id);
      }
      setBody('');
    } catch (failure) { setError(failure instanceof Error ? failure.message : '送信できませんでした。'); }
    finally { setBusy(false); }
  }

  async function finish(remove: boolean) {
    if (busy || !thread || (remove && !window.confirm('対応済みの問い合わせと会話を削除しますか？'))) return;
    setBusy(true);
    setError('');
    try {
      const path = base + '/' + thread.id;
      if (remove) {
        await operationRequest(getToken, path, 'DELETE');
        returnToList();
      } else {
        const result = await operationRequest<{ thread: { closed_at: string } }>(getToken, path + '/close', 'POST', {});
        setThread(current => current ? { ...current, closed_at: result.thread.closed_at } : current);
      }
    } catch { setError('操作を完了できませんでした。'); }
    finally { setBusy(false); }
  }

  const visible = admin ? threads.filter(item => status(item) === filter) : threads;
  const formVisible = isSignedIn && (newThread || (thread && !thread.closed_at));
  return <main aria-label={admin ? '問い合わせ対応' : 'お問い合わせ'} className="mx-auto max-w-2xl space-y-4 px-4 py-6 sm:px-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <OperationBack label={!listing ? '一覧に戻る' : admin ? '全体管理に戻る' : 'ヘルプに戻る'}
        onClick={() => {
          if (!listing) returnToList();
          else if (navigate) backTo(navigate, 'help');
          else go('/admin', 'back');
        }} />
      {listing && !admin && isSignedIn && <button type="button" className={sendClass} onClick={() => open('new')}>
        <Plus size={16} aria-hidden="true" /> 新規問い合わせ
      </button>}
    </div>
    {!isLoaded && <p role="status" className="text-sm text-ink-500">読み込み中…</p>}
    {isLoaded && !isSignedIn && <a className="text-teal-700 underline" href="/auth">ログイン</a>}
    {isSignedIn && error && <div role="alert" className="space-x-3 text-sm text-red-700">
      <span>{error}</span>
      {!newThread && (listing || !thread) && <button type="button" className="underline" onClick={() => setRetry(n => n + 1)}>再試行</button>}
    </div>}
    {isSignedIn && !newThread && loading && <p role="status" className="text-sm text-ink-500">読み込み中…</p>}
    {isSignedIn && listing && <>
      <h1 className="font-serif text-lg font-semibold text-ink-900">{admin ? '問い合わせ対応' : '問い合わせ履歴'}</h1>
      {admin && <div className="flex gap-2" role="group" aria-label="対応状況で絞り込む">
        {(['open','closed'] as const).map(value => <button key={value} type="button" aria-pressed={filter === value}
          className="community-filter px-3 py-2 text-sm" onClick={() => setFilter(value)}>{statusLabels[value]}</button>)}
      </div>}
      {!loading && !error && !visible.length && <p className="text-sm text-ink-500">{admin ? `${statusLabels[filter]}の問い合わせはありません。` : '問い合わせ履歴はありません。'}</p>}
      {!loading && !error && !!visible.length && <ul className="community-entry divide-y divide-ink-100">
        {visible.map(item => <li key={item.id} className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1 space-y-1 text-sm">
            <p className="font-medium text-ink-900">{categories[item.category]}</p>
            {admin && <p className="text-ink-700">{requester(item)}</p>}
            {item.preview && <p className="truncate text-ink-600">{item.preview}</p>}
            <p className="text-xs text-ink-500">{formatOperationsDate(item.updated_at ?? item.created_at)}</p>
          </div>
          <button type="button" onClick={() => open(item.id)}
            aria-label={`${categories[item.category]}の問い合わせを開く`}
            className="touch-target group flex shrink-0 items-center gap-2 text-xs text-ink-600 hover:text-teal-700">
            {statusLabels[status(item)]} <ChevronRight size={16} aria-hidden="true" />
          </button>
        </li>)}
      </ul>}
    </>}
    {isSignedIn && thread && <section className="space-y-4">
      <header className="community-entry flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-serif font-semibold text-ink-900">{categories[thread.category]}</h1>
          {admin && <p className="mt-1 text-sm">{requester(thread)}</p>}
        </div>
        <span className="text-sm text-ink-600">{statusLabels[status(thread)]}</span>
      </header>
      <ol className="space-y-3" aria-label="問い合わせのやり取り">
        {thread.messages.map(message => {
          const mine = message.staff === admin;
          return <li key={message.id} className={mine ? 'ml-auto w-fit max-w-[85%]' : 'mr-auto w-fit max-w-[85%]'}>
            <div className={mine ? 'rounded-lg bg-teal-50 px-4 py-3' : 'rounded-lg border border-ink-200 bg-white px-4 py-3'}>
              <p className="text-xs font-medium text-ink-600">{message.staff ? 'Sonolii運営' : admin ? thread.requester_name || '問い合わせ送信者' : 'あなた'}</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-900">{message.body}</p>
              <p className="mt-1 text-xs text-ink-500">{formatOperationsDate(message.created_at)}</p>
            </div>
          </li>;
        })}
      </ol>
      <p ref={latest} />
      {admin && <button type="button" disabled={busy} className="touch-target text-sm underline"
        onClick={() => void finish(Boolean(thread.closed_at))}>{thread.closed_at ? '会話を削除する' : '対応を完了する'}</button>}
    </section>}
    {formVisible && <form onSubmit={send} className="community-entry space-y-3">
      {newThread && <>
        <h1 className="font-serif text-lg font-semibold">新規問い合わせ</h1>
        <label className="block text-sm">問い合わせ種別
          <select className={inputClass} value={category} onChange={event => setCategory(event.target.value as keyof typeof categories)}>
            {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </>}
      <label className="block text-sm">{newThread ? '内容' : '返信'}（2,000文字まで）
        <textarea className={inputClass} value={body} onChange={event => setBody(event.target.value)} maxLength={2000} rows={newThread ? 5 : 3} required />
      </label>
      {newThread && <p className="text-xs text-ink-500">パスワード、確認コード、決済情報は入力しないでください。</p>}
      <button type="submit" disabled={busy || !body.trim()} className={sendClass}>
        <Send size={15} aria-hidden="true" /> {newThread ? '問い合わせを送信' : '返信を送信'}
      </button>
    </form>}
  </main>;
}
