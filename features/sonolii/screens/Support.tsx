import { useRef, useState, type FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';
import { API_BASE } from '../lib/repertoireApi';
import { backTo } from '../lib/navigation';
import type { ScreenName } from '../types';

type SupportProps = { navigate: (screen: ScreenName) => void };

export default function Support({ navigate }: SupportProps) {
  const [category, setCategory] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState('');
  const [error, setError] = useState('');
  const requestId = useRef<string | null>(null);
  const sending = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || !category || !email.trim() || !message.trim()) return;
    sending.current = true;
    setBusy(true);
    setError('');

    try {
      requestId.current ??= crypto.randomUUID();
      const response = await fetch(`${API_BASE}/support/requests`, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: requestId.current, category, email, message }),
      });

      if (response.status === 503) {
        setError('現在、フォームで受付できません。時間をおいて再度お試しください。');
        return;
      }
      if (response.status === 429) {
        setError('送信回数が上限に達しました。しばらくしてからお試しください。');
        return;
      }
      if (response.status === 400 || response.status === 413) {
        setError('入力内容と文字数を確認してください。');
        return;
      }
      if (response.status !== 202) throw new Error('support_request_failed');
      const data = await response.json() as { request?: { id?: string } };
      if (data.request?.id !== requestId.current) throw new Error('invalid_support_receipt');
      setReceipt(data.request.id);
      setEmail('');
      setMessage('');
    } catch {
      setError('送信結果を確認できませんでした。通信状態を確認して、もう一度お試しください。');
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const fieldClass = 'mt-1 block w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm';
  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      <button type="button" onClick={() => backTo(navigate, 'help')}
        className="touch-target mb-4 flex items-center gap-1.5 text-sm text-ink-600">
        <ArrowLeft size={18} /> ヘルプに戻る
      </button>
      <h1 className="mb-6 font-serif text-2xl font-bold text-ink-900">お問い合わせフォーム</h1>
      {receipt ? (
        <p role="status" className="community-entry break-words text-sm">
          お問い合わせを受け付けました。受付番号 {receipt}
        </p>
      ) : (
        <form onSubmit={submit} className="community-entry space-y-4 text-sm text-ink-800">
          <p className="text-ink-600">パスワード、確認コード、決済情報は入力しないでください。</p>
          <label className="block">
            お問い合わせ種別
            <select className={fieldClass} required value={category} disabled={busy}
              onChange={event => { requestId.current = null; setCategory(event.target.value); }}>
              <option value="">選択してください</option>
              <option value="bug">不具合・使い方</option>
              <option value="account">アカウント・退会の相談</option>
              <option value="rights">権利侵害の連絡</option>
              <option value="other">その他</option>
            </select>
          </label>
          <label className="block">
            返信先メールアドレス
            <input className={fieldClass} type="email" autoComplete="email" maxLength={254} required
              value={email} disabled={busy} onChange={event => { requestId.current = null; setEmail(event.target.value); }} />
          </label>
          <label className="block">
            お問い合わせ内容（2,000文字まで）
            <textarea className={fieldClass} rows={6} maxLength={2000} required value={message} disabled={busy}
              onChange={event => { requestId.current = null; setMessage(event.target.value); }} />
          </label>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={busy}
            className="rounded-lg bg-teal-700 px-4 py-2 text-white disabled:opacity-50">
            {busy ? '送信中…' : '問い合わせを送信'}
          </button>
        </form>
      )}
    </div>
  );
}
