'use client';

import { useAuth } from '@clerk/react';
import { useState } from 'react';
import { Ban } from 'lucide-react';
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
