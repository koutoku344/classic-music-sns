'use client';

import { useAuth } from '@clerk/react';
import { useCallback, useEffect, useState } from 'react';
import { operationRequest } from '@/features/sonolii/lib/operationsApi';

type Report = {
  id: string; target_type: string; reason: string; disposition?: string | null; owner_id?: string | null;
  body?: string | null; display_name?: string | null; media?: Array<{ id: string; type: string }>;
};
type Detail = { report: Report; history: Array<{ id: string; action: string; reason: string }> };
const targets: Record<string, string> = {
  profile: 'アカウント・プロフィール', post: '投稿', comment: 'コメント', recruitment: '募集', message: 'DM',
};
const reasons: Record<string, string> = {
  spam: '迷惑行為・スパム', inappropriate: '不適切な内容', rights_infringement: '権利侵害', other: 'その他',
};
const actions: Record<string, string> = {
  hide: '公開物を非表示', restore: '公開物を復元', suspend: '利用停止', unsuspend: '利用停止を解除',
  resolve: '対応済み', no_action: '措置なし',
};
const base = '/admin/reports';

export default function ReportsPage() {
  const { getToken, isSignedIn, isLoaded } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState<{ url: string; type: string } | null>(null);

  const refresh = useCallback(async () => {
    const data = await operationRequest<{ reports: Report[] }>(getToken, base);
    setReports(data.reports);
    setReady(true);
  }, [getToken]);

  useEffect(() => {
    if (isSignedIn) void refresh().catch(() => setNotice('運営者の権限を確認できませんでした。'));
    else { setReports([]); setDetail(null); setReady(false); setPreview(null); }
  }, [isSignedIn, refresh]);

  async function show(id: string) {
    setPreview(null);
    setNotice('');
    try { setDetail(await operationRequest(getToken, base + '/' + id)); }
    catch { setNotice('通報を取得できませんでした。'); }
  }

  async function update(action: string) {
    if (!detail || busy) return;
    if (action === 'delete' ? !window.confirm('対応済みの通報と対応記録を削除しますか？') : !reason.trim()) return;
    setBusy(true);
    try {
      const path = base + '/' + detail.report.id;
      if (action === 'delete') {
        await operationRequest(getToken, path, 'DELETE');
        setDetail(null);
        setPreview(null);
      } else {
        await operationRequest(getToken, path + '/actions', 'POST', { action, reason });
        await show(detail.report.id);
      }
      setReason('');
      await refresh();
    } catch { setNotice('操作を完了できませんでした。'); }
    finally { setBusy(false); }
  }

  return <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">
    <h1 className="font-serif text-2xl font-bold">通報対応</h1>
    {isLoaded && !isSignedIn && <a href="/auth" className="underline">ログイン</a>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {ready && <a href="/admin/support" className="text-sm text-teal-700 underline">問い合わせ対応</a>}
    <ul className="space-y-2">
      {reports.map(report => <li key={report.id}>
        <button type="button" className="text-sm text-teal-700 underline" onClick={() => void show(report.id)}>
          {targets[report.target_type]} · {reasons[report.reason]} · {report.disposition ? '対応完了' : '未対応'}
        </button>
      </li>)}
    </ul>
    {detail && <section className="community-entry space-y-3">
      <h2 className="font-semibold">{targets[detail.report.target_type]}</h2>
      {detail.report.display_name && <p>{detail.report.display_name}</p>}
      <p className="whitespace-pre-wrap break-words text-sm">{detail.report.body ?? '対象の本文を表示できません。'}</p>
      {detail.report.media?.map(media => <button type="button" key={media.id} className="mr-3 text-sm underline"
        onClick={async () => {
          try {
            const result = await operationRequest<{ url: string }>(getToken, base + '/' + detail.report.id + '/media/' + media.id, 'POST');
            setPreview({ url: result.url, type: media.type });
          } catch { setNotice('添付を開けませんでした。'); }
        }}>{media.type === 'audio' ? '音声を確認' : '画像を確認'}</button>)}
      {preview && (preview.type === 'audio' ? <audio controls src={preview.url} /> :
        <img src={preview.url} alt="対象投稿の添付画像" className="max-h-80" />)}
      <label className="block text-sm">対応理由
        <textarea value={reason} maxLength={500} onChange={event => setReason(event.target.value)}
          className="mt-1 block w-full rounded border border-ink-200 p-2" />
      </label>
      <div className="flex flex-wrap gap-2">
        {Object.entries(actions).filter(([id]) =>
          id === 'resolve' || id === 'no_action' || detail.report.owner_id &&
          (detail.report.target_type !== 'message' || (id !== 'hide' && id !== 'restore'))
        ).map(([id, label]) => <button type="button" key={id} disabled={busy || !reason.trim()}
          className="rounded border border-ink-200 px-2 py-1 text-sm disabled:opacity-50" onClick={() => void update(id)}>{label}</button>)}
      </div>
      {detail.report.disposition && <button type="button" disabled={busy} className="text-sm underline"
        onClick={() => void update('delete')}>通報記録を削除する</button>}
      <ul className="space-y-1 text-sm">
        {detail.history.map(item => <li key={item.id}>{actions[item.action]} · {item.reason}</li>)}
      </ul>
    </section>}
  </main>;
}
