'use client';

import { useAuth } from '@clerk/react';
import { useCallback, useEffect, useState } from 'react';
import { operationRequest } from '@/features/sonolii/lib/operationsApi';

type BlockedUser = { id: string; display_name: string | null };
export default function BlocksPage() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [blocks, setBlocks] = useState<BlockedUser[]>([]);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    const result = await operationRequest<{ blocks: BlockedUser[] }>(getToken, '/me/blocks');
    setBlocks(result.blocks);
  }, [getToken]);
  useEffect(() => {
    if (isSignedIn) void load().catch(() => setError('一覧を読み込めませんでした。'));
    else setBlocks([]);
  }, [isSignedIn, load]);

  return <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">
    <a href="/settings" className="text-sm underline">設定に戻る</a>
    <h1 className="font-serif text-2xl font-bold">ブロックしたユーザー</h1>
    {error && <p role="alert">{error}</p>}
    {isLoaded && !isSignedIn && <a href="/auth" className="underline">ログイン</a>}
    <ul className="space-y-2">
      {blocks.map(item => <li key={item.id} className="community-entry flex justify-between">
        <span>{item.display_name ?? 'ユーザー'}</span>
        <button type="button" className="underline" onClick={async () => {
          try {
            await operationRequest(getToken, '/me/blocks/' + item.id, 'DELETE');
            setBlocks(rows => rows.filter(row => row.id !== item.id));
          } catch { setError('ブロックを解除できませんでした。'); }
        }}>解除する</button>
      </li>)}
    </ul>
  </main>;
}
