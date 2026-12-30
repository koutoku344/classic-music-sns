'use client';

import { useAuth } from '@clerk/react';
import { Flag } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { API_BASE } from '../lib/repertoireApi';

type Target = 'post' | 'comment' | 'recruitment' | 'profile' | 'message';
const labels: Record<Target, string> = {
  post: '投稿', comment: 'コメント', recruitment: '募集', profile: 'プロフィール', message: 'メッセージ',
};
const reasons = [
  { value: 'spam', label: '迷惑行為・スパム' },
  { value: 'inappropriate', label: '不適切な内容' },
  { value: 'rights_infringement', label: '権利侵害' },
  { value: 'other', label: 'その他' },
];

export default function ReportControl({ targetType, targetId }: { targetType: Target; targetId: string }) {
  const { getToken, isSignedIn } = useAuth();
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState('');
  const [error, setError] = useState('');

  if (!isSignedIn) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !reason) return;
    setBusy(true);
    setError('');
    try {
      const token = await getToken();
      if (!token) {
        setError('ログインし直してからお試しください。');
        return;
      }
      const response = await fetch(`${API_BASE}/reports`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType, targetId, reason }),
      });
      if (response.status === 404) {
        setError('通報の対象を確認できませんでした。');
        return;
      }
      if (response.status === 429) {
        setError('しばらく待ってから再度お試しください。');
        return;
      }
      if (!response.ok) throw new Error('report_failed');

      const data = await response.json() as { report?: { id?: string } };
      if (typeof data.report?.id !== 'string' || !data.report.id) throw new Error('invalid_receipt');
      setReceipt(data.report.id);
      setOpen(false);
    } catch {
      setError('通報を送信できませんでした。通信状態を確認して再度お試しください。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="text-ink-600">
      {receipt ? (
        <p role="status" className="text-xs break-words">通報を受け付けました。受付番号 {receipt}</p>
      ) : (
        <button type="button" aria-label={`${labels[targetType]}を通報`} aria-expanded={open}
          aria-controls={open ? formId : undefined} disabled={busy} onClick={() => setOpen(value => !value)}
          className="touch-target flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-ink-50 hover:text-ink-900">
          <Flag size={14} aria-hidden="true" /> 通報
        </button>
      )}
      {open && (
        <form id={formId} onSubmit={submit} className="mt-2 space-y-2 rounded-lg border border-ink-200 bg-white p-3">
          <label className="block text-sm text-ink-800">
            通報理由
            <select value={reason} onChange={event => setReason(event.target.value)} disabled={busy}
              className="mt-1 block w-full rounded-md border border-ink-300 px-2 py-1.5 text-sm">
              <option value="">選択してください</option>
              {reasons.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
          <button type="submit" disabled={!reason || busy}
            className="rounded-md bg-teal-700 px-3 py-1.5 text-sm text-white disabled:opacity-50">
            {busy ? '送信中…' : '通報を送信'}
          </button>
        </form>
      )}
    </div>
  );
}
