'use client';

import { useAuth } from '@clerk/react';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { formatOperationsDate, operationRequest } from '@/features/sonolii/lib/operationsApi';

type Report = {
  id: string; target_type: string; reason: string; disposition?: string | null; owner_id?: string | null;
  reporter_name?: string | null; reported_name?: string | null; created_at?: string;
  body?: string | null; media?: Array<{ id: string; type: string }>;
};
type Detail = { report: Report; history: Array<{ id: string; action: string; reason: string; created_at?: string }> };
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
const dispositionLabel = (disposition?: string | null) =>
  disposition === 'no_action' ? '措置なし' : disposition === 'resolved' ? '対応済み' : '未対応';

function ReportUsers({ report }: { report: Report }) {
  return <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
    <div className="flex gap-2"><dt className="text-ink-500">通報したユーザー</dt>
      <dd>{report.reporter_name || 'ユーザー名未設定'}</dd></div>
    <div className="flex gap-2"><dt className="text-ink-500">通報されたユーザー</dt>
      <dd>{report.reported_name || (report.owner_id ? 'ユーザー名未設定' : '対象を確認できません')}</dd></div>
  </dl>;
}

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

  return <main className="mx-auto max-w-2xl space-y-4 px-4 py-6 sm:px-6">
    <a href="/admin" className="touch-target inline-flex items-center gap-1.5 text-sm text-ink-600 hover:text-ink-900">
      <ArrowLeft size={18} aria-hidden="true" /> 全体管理に戻る
    </a>
    <h1 className="font-serif text-2xl font-bold text-ink-900">通報対応</h1>
    {isLoaded && !isSignedIn && <a href="/auth" className="underline">ログイン</a>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {ready && reports.length === 0 && <p className="text-sm text-ink-500">通報はありません。</p>}
    {ready && reports.length > 0 && <ul className="space-y-2">
      {reports.map(report => <li key={report.id} className="community-entry">
        <button type="button" onClick={() => void show(report.id)}
          className="touch-target flex w-full items-center justify-between gap-3 py-2 text-left text-sm hover:text-teal-700">
          <span className="font-medium">{targets[report.target_type]} · {reasons[report.reason]}</span>
          <span className="flex shrink-0 items-center gap-2 text-xs text-ink-500">
            {dispositionLabel(report.disposition)} <ChevronRight size={16} aria-hidden="true" />
          </span>
        </button>
        <ReportUsers report={report} />
        <p className="mt-1 text-xs text-ink-500">{formatOperationsDate(report.created_at)}</p>
      </li>)}
    </ul>}
    {detail && <section className="community-entry space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">{targets[detail.report.target_type]}の通報</h2>
        <button type="button" className="touch-target text-xs underline" onClick={() => { setDetail(null); setPreview(null); }}>閉じる</button>
      </div>
      <ReportUsers report={detail.report} />
      <p className="text-xs text-ink-500">{reasons[detail.report.reason]} · {dispositionLabel(detail.report.disposition)} · {formatOperationsDate(detail.report.created_at)}</p>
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
        {detail.history.map(item => <li key={item.id}>{actions[item.action]} · {item.reason} <span className="text-xs text-ink-500">{formatOperationsDate(item.created_at)}</span></li>)}
      </ul>
    </section>}
  </main>;
}
