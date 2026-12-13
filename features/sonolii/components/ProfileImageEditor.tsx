import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/react';
import { API_BASE } from '../lib/repertoireApi';
import ProfileImage from './ProfileImage';

async function prepare(file: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)
    throw Error('10MB以下のJPEG・PNG・WebP画像を選択してください。');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const w = image.naturalWidth, h = image.naturalHeight;
    const side = Math.min(w, h);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 384;
    const ctx = canvas.getContext('2d');
    if (!ctx || !side) throw Error();
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 384, 384);
    ctx.drawImage(image, (w-side)/2, (h-side)/2, side, side, 0, 0, 384, 384);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(Error()), 'image/jpeg', 0.88);
    });
  } catch {
    throw Error('画像を読み込めませんでした。別の画像を選択してください。');
  } finally { URL.revokeObjectURL(url); }
}

export default function ProfileImageEditor({ userId, visibilityPending }: { userId: string; visibilityPending: boolean }) {
  const { getToken } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Blob | null>(null);
  const [preview, setPreview] = useState('');
  const [status, setStatus] = useState<'present' | 'missing' | 'error' | 'loading'>('loading');
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!draft) { setPreview(''); return; }
    const url = URL.createObjectURL(draft);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [draft]);

  async function select(file: File) {
    setBusy(true);
    setNote('');
    try { setDraft(await prepare(file)); }
    catch (e) { setNote(e instanceof Error ? e.message : '画像を確認してください。'); }
    finally { setBusy(false); }
  }

  function refresh() {
    setStatus('loading');
    setVersion(v => v + 1);
  }

  async function update(remove: boolean) {
    if (busy || (!remove && (visibilityPending || !draft))) return;
    if (remove && !window.confirm('プロフィール画像を削除しますか？')) return;
    setBusy(true);
    setNote('');
    try {
      const token = await getToken();
      if (!token) throw Error();
      const headers = new Headers({ Authorization: 'Bearer ' + token });
      if (!remove) headers.set('Content-Type', 'image/jpeg');
      const response = await fetch(API_BASE + '/me/avatar', {
        method: remove ? 'DELETE' : 'PUT', headers, body: remove ? null : draft,
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw Error();
      setDraft(null);
      refresh();
      setNote(remove ? '画像を削除しました。' : '画像を保存しました。');
    } catch { setNote('画像を更新できませんでした。もう一度お試しください。'); }
    finally { setBusy(false); }
  }

  const button = 'text-sm font-medium px-3 py-2 rounded-lg border border-ink-200 disabled:opacity-50';
  return (
    <div className="mb-5 space-y-2">
      <div className="flex items-center gap-4">
        {draft && preview
          ? <img src={preview} alt="保存前のプロフィール画像" className="w-20 h-20 rounded-full shrink-0 object-cover" />
          : <ProfileImage key={version} userId={userId} size={80} onStatus={setStatus} />}
        <input hidden ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="プロフィール画像"
          onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void select(file);
          }} />
        <div className="flex flex-wrap gap-2">
          {draft ? <>
            <button type="button" disabled={busy || visibilityPending} className="text-sm px-3 py-2 rounded-lg bg-teal-600 text-white disabled:opacity-50"
              onClick={() => void update(false)}>画像を保存</button>
            <button type="button" disabled={busy} className={button} onClick={() => { setDraft(null); setNote(''); }}>キャンセル</button>
          </> : <>
            <button type="button" disabled={busy} className={button} onClick={() => input.current?.click()}>
              {status === 'present' ? '画像を変更' : '画像を選択'}
            </button>
            {(status === 'present' || status === 'error') && <button type="button" disabled={busy}
              className="text-sm text-red-600 p-2" onClick={() => void update(true)}>画像を削除</button>}
            {status === 'error' && <button type="button" className={button} onClick={refresh}>画像を再読込</button>}
          </>}
        </div>
      </div>
      <p className="text-xs text-ink-500">JPEG・PNG・WebP（10MBまで）。中央を正方形に切り取ります。画像はプロフィールの公開範囲に従い、基本情報とは別に保存されます。</p>
      {visibilityPending && draft && <p className="text-sm text-ink-600">公開範囲の変更を先にページ下部の「保存する」で確定してください。</p>}
      <p role="status" className="text-sm text-ink-600">{busy ? '処理中…' : note}</p>
    </div>
  );
}
