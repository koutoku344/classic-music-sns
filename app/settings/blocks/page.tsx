'use client';

import { useAuth } from '@clerk/react';
import { useEffect, useState } from 'react';
import { operationRequest } from '@/features/sonolii/lib/operationsApi';

type BlockedUser = { id: string; display_name: string | null };

export default function BlocksPage() {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth();
  const [blocks, setBlocks] = useState<BlockedUser[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setBlocks(null);
    setError('');
    if (isLoaded && isSignedIn) {
      void operationRequest<{ blocks: BlockedUser[] }>(getToken, '/me/blocks')
        .then(result => { if (active) setBlocks(result.blocks); })
        .catch(() => { if (active) setError('一覧を読み込めませんでした。'); });
    }
    return () => { active = false; };
  }, [isLoaded, isSignedIn, userId, getToken]);

  async function unblock(id: string) {
    setError('');
    try {
      await operationRequest(getToken, '/me/blocks/' + id, 'DELETE');
      setBlocks(rows => rows?.filter(row => row.id !== id) ?? null);
    } catch {
      setError('ブロックを解除できませんでした。');
    }
  }

  return <main aria-label="ブロックしたユーザー" className="mx-auto max-w-2xl space-y-4 px-4 py-6">
    <a href="/settings" className="text-sm underline">設定に戻る</a>
    {error && <p role="alert">{error}</p>}
    {isLoaded && !isSignedIn && <a href="/auth" className="underline">ログイン</a>}
    {isSignedIn && blocks == null && !error && <p role="status" className="text-sm text-ink-500">読み込み中…</p>}
    {isSignedIn && blocks?.length === 0 && <p role="status" className="text-sm text-ink-500">ブロックしたユーザーはいません。</p>}
    {isSignedIn && !!blocks?.length && <ul className="space-y-2">
      {blocks.map(item => <li key={item.id} className="community-entry flex justify-between">
        <span>{item.display_name ?? 'ユーザー'}</span>
        <button type="button" className="underline" onClick={() => void unblock(item.id)}>解除する</button>
      </li>)}
    </ul>}
  </main>;
}
