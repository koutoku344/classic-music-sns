'use client';

import { useAuth, useClerk, useReverification } from '@clerk/react';
import { useState } from 'react';
import { Ban } from 'lucide-react';
import { API_BASE } from '../lib/repertoireApi';
import { operationRequest } from '../lib/operationsApi';

export function BlockControl({ targetId, onBlocked }: { targetId: string; onBlocked: () => void }) {
  const { isSignedIn, getToken } = useAuth();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  if (!isSignedIn) return null;

  async function block() {
    if (busy || !window.confirm('このユーザーをブロックし、フォロー関係を解除しますか？')) return;
    setBusy(true);
    try {
      await operationRequest(getToken, '/me/blocks/' + targetId, 'PUT');
      onBlocked();
    } catch {
      setNotice('ブロックできませんでした。');
      setBusy(false);
    }
  }

  return <div className="text-sm text-ink-600">
    <button type="button" disabled={busy} onClick={() => void block()}
      className="touch-target flex w-full items-center gap-2 rounded-md px-2 py-2 hover:bg-ink-50 hover:text-ink-900">
      <Ban size={14} aria-hidden="true" /> ブロック
    </button>
    {notice && <p role="alert" className="px-2">{notice}</p>}
  </div>;
}

export function AccountDeletionControl() {
  const { getToken, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const [stage, setStage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const requestDeletion = useReverification(async () => {
    const token = await getToken({ skipCache: true });
    if (!token) throw new Error('ログインしてください。');
    return fetch(API_BASE + '/me/account-deletion-requests', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: true }),
    });
  });

  async function remove() {
    setBusy(true);
    setNotice('');
    try {
      const response = await requestDeletion();
      if (!response) return;
      if (!response.ok) {
        setNotice(response.status === 503 ? '現在、退会の受付を利用できません。'
          : response.status === 409 ? 'Clerkで確認済みのメールアドレスが必要です。'
          : '退会を受け付けられませんでした。');
        return;
      }
      const json = await response.json() as { request: { id: string } };
      setNotice('退会を受け付けました。受付番号 ' + json.request.id);
      setStage(3);
    } catch {
      setNotice('退会を受け付けられませんでした。');
    } finally { setBusy(false); }
  }

  if (!isSignedIn) return null;
  return <section className="community-entry mt-6 space-y-3">
    <h2 className="font-serif font-semibold">退会</h2>
    {stage === 0 && <button type="button" className="text-sm text-red-700 underline" onClick={() => setStage(1)}>退会手続きへ進む</button>}
    {stage === 1 && <>
      <p className="text-sm">アカウント、投稿、練習記録、保存した音声・画像、送信したDMが削除されます。相手自身のDMは相手側に残ります。</p>
      <button type="button" className="text-sm text-red-700 underline" onClick={() => setStage(2)}>内容を確認し、退会へ進む</button>
    </>}
    {stage === 2 && <>
      <p className="text-sm">本当に退会しますか？ 受付後は取り消せません。確認済みメールアドレスに処理完了をお知らせします。</p>
      <button type="button" disabled={busy} className="text-sm text-red-700 underline" onClick={() => void remove()}>
        {busy ? '確認中…' : 'アカウントを削除する'}
      </button>
    </>}
    {(stage === 1 || stage === 2) && <button type="button" disabled={busy} onClick={() => { setStage(0); setNotice(''); }} className="ml-3 text-sm underline">キャンセル</button>}
    {notice && <p role="status" className="break-all text-sm">{notice}</p>}
    {stage === 3 && <button type="button" className="text-sm underline" onClick={() => void signOut({ redirectUrl: '/auth' })}>ログアウト</button>}
  </section>;
}
