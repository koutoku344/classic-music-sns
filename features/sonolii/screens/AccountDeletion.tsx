'use client';

import { useAuth, useClerk, useReverification } from '@clerk/react';
import { isReverificationCancelledError } from '@clerk/react/errors';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { backTo } from '../lib/navigation';
import { operationRequest } from '../lib/operationsApi';
import { API_BASE } from '../lib/repertoireApi';
import type { ScreenName } from '../types';

const path = '/me/account-deletion-requests';
type Receipt = { id: string };
type DeletionResult = { request?: Receipt | null; error?: string; clerk_error?: unknown };
const actionClass = 'touch-target inline-flex items-center gap-1 rounded-lg border border-ink-200 px-3 py-2 text-sm font-medium hover:bg-ink-50 disabled:opacity-50';

export default function AccountDeletion({ navigate }: {
  navigate: (screen: ScreenName, params?: Record<string, string>) => void;
}) {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const [confirm, setConfirm] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let active = true;
    void operationRequest<DeletionResult>(getToken, path)
      .then(result => { if (active && result.request?.id) setReceipt(result.request); })
      .catch(() => { /* The receipt can also be checked after a submission. */ })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [getToken, isLoaded, isSignedIn]);

  const requestDeletion = useReverification(async () => {
    const token = await getToken({ skipCache: true });
    if (!token) return { error: 'unauthorized' } satisfies DeletionResult;

    const response = await fetch(API_BASE + path, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: true }),
    });
    return await response.json() as DeletionResult;
  });

  async function submit() {
    setBusy(true);
    setError('');
    try {
      const result = await requestDeletion();
      if (!result) return;
      if (result.request?.id) {
        setReceipt(result.request);
      } else if (result.error === 'account_deletion_unavailable') {
        setError('現在、退会の受付を利用できません。');
      } else if (result.clerk_error || result.error === 'unauthorized') {
        setError('本人確認の状態を確認できませんでした。ログインし直してお試しください。');
      } else {
        await recover();
      }
    } catch (failure) {
      if (!isReverificationCancelledError(failure)) await recover();
    } finally {
      setBusy(false);
    }
  }

  async function recover() {
    try {
      const result = await operationRequest<DeletionResult>(getToken, path);
      if (result.request?.id) {
        setReceipt(result.request);
        return;
      }
      setError('退会の受付を確認できませんでした。もう一度お試しください。');
    } catch {
      setError('受付状況を確認できませんでした。時間をおいてこの画面を開き直してください。');
    }
  }

  return <main className="mx-auto max-w-2xl space-y-4 px-4 py-6 sm:px-6">
    {!receipt && <button type="button" onClick={() => backTo(navigate, 'settings')}
      className="touch-target inline-flex items-center gap-1.5 text-sm text-ink-600 hover:text-ink-900">
      <ArrowLeft size={18} aria-hidden="true" /> 設定に戻る
    </button>}
    <h1 className="font-serif text-2xl font-bold text-ink-900">退会手続き</h1>
    {!isLoaded && <p role="status" className="text-sm text-ink-500">読み込み中…</p>}
    {isLoaded && !isSignedIn && !receipt && <a href="/auth" className="text-sm text-teal-700 underline">ログイン</a>}
    {receipt ? <section className="community-entry space-y-3">
      <div role="status" className="space-y-1 break-all">
        <h2 className="font-semibold">退会を受け付けました</h2>
        <p className="text-sm">受付番号 {receipt.id}</p>
        <p className="text-sm text-ink-600">受付番号を控えてください。データの削除は順次処理されます。</p>
      </div>
      <button type="button" className={actionClass} onClick={() => void signOut({ redirectUrl: '/auth' })
        .catch(() => setError('ログアウトできませんでした。もう一度お試しください。'))}>ログアウト</button>
    </section> : isSignedIn && <section className="community-entry space-y-3">
      {checking ? <p role="status" className="text-sm text-ink-500">受付状況を確認中…</p> : !confirm ? <>
        <p className="text-sm">アカウント、投稿、練習記録、保存した音声・画像、送信したDMが削除されます。相手自身のDMは相手側に残ります。</p>
        <button type="button" className={actionClass} onClick={() => setConfirm(true)}>
          内容を確認して次へ <ChevronRight size={16} aria-hidden="true" />
        </button>
      </> : <>
        <p className="text-sm">本当に退会しますか？ 受付後は取り消せません。画面に表示される受付番号を控えてください。</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" className={actionClass + ' text-red-700'} disabled={busy} onClick={() => void submit()}>
            {busy ? '確認中…' : 'アカウントを削除する'}
          </button>
          <button type="button" className={actionClass} disabled={busy} onClick={() => { setConfirm(false); setError(''); }}>キャンセル</button>
        </div>
      </>}
    </section>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </main>;
}
