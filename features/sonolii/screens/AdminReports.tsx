'use client';

import { useAuth } from '@clerk/react';
import { ChevronRight } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { OperationBack, OperationProfile, useOperationNavigation } from '../components/OperationUI';
import { formatOperationsDate, operationRequest } from '../lib/operationsApi';
import { useViewState } from '../lib/useViewState';

type Report = {
  id: string; target_type: string; reason: string; disposition?: string | null; owner_id?: string | null;
  reporter_name?: string | null; reported_name?: string | null; created_at?: string;
  reporter_profile_id?: string | null; reported_profile_id?: string | null;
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
const statusLabels = { pending: '未対応', resolved: '対応済み', no_action: '措置なし' };
const status = (report: Report) => report.disposition === 'no_action' ? 'no_action'
  : report.disposition === 'resolved' ? 'resolved' : 'pending';
const base = '/admin/reports';

function ReportUsers({ report, openProfile }: { report: Report; openProfile: (id: string) => void }) {
  const { reporter_profile_id: reporter, reported_profile_id: reported } = report;
  return <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
    <div className="flex gap-2"><dt className="text-ink-500">通報したユーザー</dt>
      <dd><OperationProfile name={report.reporter_name || 'ユーザー名未設定'}
        onOpen={reporter ? () => openProfile(reporter) : undefined} /></dd></div>
    <div className="flex gap-2"><dt className="text-ink-500">通報されたユーザー</dt>
      <dd><OperationProfile name={report.reported_name || (report.owner_id ? 'ユーザー名未設定' : '対象を確認できません')}
        onOpen={reported ? () => openProfile(reported) : undefined} /></dd></div>
  </dl>;
}

export default function AdminReports({ reportId }: { reportId?: string }) {
  const { getToken, isSignedIn, userId } = useAuth();
  const go = useOperationNavigation();
  const [filter, setFilter] = useViewState<keyof typeof statusLabels>('report-status', 'pending');
  const [reports, setReports] = useState<Report[] | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [action, setAction] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [preview, setPreview] = useState<{ url: string; type: string } | null>(null);

  useEffect(() => {
    if (!isSignedIn) return;
    let active = true;
    setError('');
    if (!reportId) setReports(null);
    const request = reportId
      ? operationRequest<Detail>(getToken, base + '/' + reportId)
        .then(data => { if (active) setDetail(data); })
      : operationRequest<{ reports: Report[] }>(getToken, base + '?status=' + filter)
        .then(data => { if (active) setReports(data.reports); });
    void request.catch(() => { if (active) setError('通報を読み込めませんでした。'); });
    return () => { active = false; };
  }, [filter, getToken, isSignedIn, reportId, retry, userId]);

  async function update(deleteReport: boolean) {
    if (!detail || busy) return;
    if (deleteReport ? !window.confirm('対応済みの通報と対応記録を削除しますか？') : !action || !reason.trim()) return;
    setBusy(true);
    setError('');
    try {
      const path = base + '/' + detail.report.id;
      if (deleteReport) {
        await operationRequest(getToken, path, 'DELETE');
        go(base, 'back');
      } else {
        await operationRequest(getToken, path + '/actions', 'POST', { action, reason });
        setAction('');
        setReason('');
        setDetail(await operationRequest<Detail>(getToken, path));
      }
    } catch { setError('操作を完了できませんでした。'); }
    finally { setBusy(false); }
  }

  async function openMedia(id: string, type: string) {
    if (!reportId) return;
    try {
      const result = await operationRequest<{ url: string }>(getToken, base + '/' + reportId + '/media/' + id, 'POST');
      setPreview({ url: result.url, type });
    } catch { setError('添付を開けませんでした。'); }
  }

  const openProfile = (id: string) => go('/users/' + id);
  const visible = reports?.filter(report => status(report) === filter);
  return <main className="mx-auto max-w-2xl space-y-4 px-4 py-6 sm:px-6">
    <OperationBack label={reportId ? '一覧に戻る' : '全体管理に戻る'}
      onClick={() => go(reportId ? base : '/admin', 'back')} />
    <h1 className="font-serif text-xl font-bold text-ink-900">{reportId ? '通報の詳細' : '通報対応'}</h1>
    {error && <div role="alert" className="space-x-3 text-sm text-red-700">
      <span>{error}</span>
      {!detail && !reports && <button type="button" className="underline" onClick={() => setRetry(n => n + 1)}>再試行</button>}
    </div>}
    {!error && !detail && !reports && <p role="status" className="text-sm text-ink-500">読み込み中…</p>}
    {!reportId && <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="対応状況で絞り込む">
        {Object.entries(statusLabels).map(([value,label]) => <button key={value} type="button"
          aria-pressed={filter === value} className="community-filter px-3 py-2 text-sm"
          onClick={() => setFilter(value as keyof typeof statusLabels)}>{label}</button>)}
      </div>
      {visible?.length === 0 && <p className="text-sm text-ink-500">{statusLabels[filter]}の通報はありません。</p>}
      {!!visible?.length && <ul className="community-entry divide-y divide-ink-100">
        {visible.map(report => <li key={report.id} className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-medium">{targets[report.target_type]} · {reasons[report.reason]}</p>
            <ReportUsers report={report} openProfile={openProfile} />
            <p className="text-xs text-ink-500">{formatOperationsDate(report.created_at)}</p>
          </div>
          <button type="button" onClick={() => go(base + '/' + report.id)}
            aria-label={`${targets[report.target_type]}の通報詳細を開く`}
            className="touch-target flex shrink-0 items-center gap-2 text-xs text-ink-600 hover:text-teal-700">
            {statusLabels[status(report)]} <ChevronRight size={16} aria-hidden="true" />
          </button>
        </li>)}
      </ul>}
    </>}
    {detail && <>
      <section className="community-entry space-y-2">
        <h2 className="font-semibold">{targets[detail.report.target_type]} · {reasons[detail.report.reason]}</h2>
        <ReportUsers report={detail.report} openProfile={openProfile} />
        <p className="text-xs text-ink-500">{statusLabels[status(detail.report)]} · {formatOperationsDate(detail.report.created_at)}</p>
      </section>
      <section className="community-entry space-y-3">
        <h2 className="font-semibold">通報対象</h2>
        <p className="whitespace-pre-wrap break-words text-sm">{detail.report.body ?? '対象の本文を表示できません。'}</p>
        {detail.report.media?.map(media => <button type="button" key={media.id}
          className="touch-target mr-3 text-sm underline" onClick={() => void openMedia(media.id, media.type)}>
          {media.type === 'audio' ? '音声を確認' : '画像を確認'}
        </button>)}
        {preview && (preview.type === 'audio' ? <audio controls src={preview.url} /> :
          <img src={preview.url} alt="対象投稿の添付画像" className="max-h-80" />)}
      </section>
      <form className="community-entry space-y-3" onSubmit={(event: FormEvent) => { event.preventDefault(); void update(false); }}>
        <label className="block text-sm">措置
          <select value={action} required onChange={event => setAction(event.target.value)}
            className="mt-1 block w-full rounded border border-ink-200 bg-white p-2">
            <option value="">選択してください</option>
            {Object.entries(actions).filter(([id]) =>
              id === 'resolve' || id === 'no_action' || detail.report.owner_id &&
              (detail.report.target_type !== 'message' || (id !== 'hide' && id !== 'restore'))
            ).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label className="block text-sm">対応理由
          <textarea value={reason} maxLength={500} required onChange={event => setReason(event.target.value)}
            className="mt-1 block w-full rounded border border-ink-200 bg-white p-2" />
        </label>
        <button type="submit" disabled={busy || !action || !reason.trim()}
          className="touch-target rounded-lg bg-teal-700 px-4 py-2 text-sm text-white disabled:opacity-50">措置を記録</button>
      </form>
      <section className="community-entry space-y-2">
        <h2 className="font-semibold">対応履歴</h2>
        {detail.history.length === 0 && <p className="text-sm text-ink-500">対応履歴はありません。</p>}
        <ul className="space-y-2 text-sm">
          {detail.history.map(item => <li key={item.id}>
            {actions[item.action]} · {item.reason} <span className="text-xs text-ink-500">{formatOperationsDate(item.created_at)}</span>
          </li>)}
        </ul>
        {detail.report.disposition && <button type="button" disabled={busy} className="touch-target text-sm underline"
          onClick={() => void update(true)}>通報記録を削除する</button>}
      </section>
    </>}
  </main>;
}
