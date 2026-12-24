import { userMessage } from '../lib/userMessage';
import { useEffect, useRef, useState } from 'react';
import { Image, X } from 'lucide-react';
import {
  imageReadUrl, uploadImage,
  type TokenGetter,
} from '../lib/mediaApi';

type Props = {
  getToken: TokenGetter;
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
};

export default function PostImagePicker({
  getToken, value, onChange, disabled = false, onBusyChange,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { onBusyChange?.(uploading); }, [uploading, onBusyChange]);

  // GET signatures expire after 5 minutes. New previews are requested when
  // selected images change; expired previews are reloaded on selection refresh.
  useEffect(() => {
    let active = true;
    (async () => {
      for (const id of value) {
        if (preview[id]) continue;
        try {
          const url = await imageReadUrl(id, getToken);
          if (active) setPreview(p => ({ ...p, [id]: url }));
        } catch {
          if (active) setError('画像のプレビューを取得できませんでした。');
        }
      }
    })();
    return () => { active = false; };
  }, [value, getToken]);

  async function addFiles(files: FileList | null) {
    if (!files || disabled || uploading) return;
    const items = Array.from(files);
    if (items.length + value.length > 5) {
      setError('画像は最大5枚までです。');
      return;
    }
    setError('');
    setUploading(true);
    const added: string[] = [];
    try {
      for (const file of items) {
        const id = await uploadImage(file, getToken);
        added.push(id);
      }
      onChange([...value, ...added]);
    } catch (e) {
      // Successfully uploaded files remain available in media management
      // even when a later item fails.
      if (added.length) onChange([...value, ...added]);
      setError(userMessage(e, '画像を追加できませんでした。もう一度お試しください。'));
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <input ref={input} type="file" accept=".jpg,.jpeg,.png,.webp,.heic,.heif" multiple hidden
        disabled={disabled || uploading || value.length >= 5}
        onChange={e => { void addFiles(e.target.files); e.target.value = ''; }} />
      <button type="button" aria-label="画像を追加" onClick={() => input.current?.click()}
        disabled={disabled || uploading || value.length >= 5}
        className="flex items-center gap-2 px-3 py-2 text-teal-700 rounded-lg hover:bg-teal-50 disabled:opacity-50">
        <Image size={21} /><span className="text-sm">画像{value.length ? ` ${value.length}/5枚` : ''}</span>
      </button>
      {value.length > 0 && (
        <div className="grid basis-full grid-cols-3 gap-2">
          {value.map((id, index) => (
            <div key={id} className="relative border border-ink-200 rounded-xl overflow-hidden">
              {preview[id]
                ? <img alt={`投稿画像 ${index + 1}`} src={preview[id]} className="w-full h-28 object-cover" />
                : <div className="h-28 flex items-center justify-center text-xs text-ink-400">読み込み中</div>}
              <span className="absolute bottom-1 left-1 bg-black/60 text-white text-xs px-1.5 rounded">{index + 1}</span>
              <button type="button" disabled={disabled || uploading} onClick={() => onChange(value.filter(x => x !== id))}
                aria-label={`画像 ${index + 1} を解除`}
                className="absolute top-1 right-1 p-1 bg-black/60 text-white rounded-full disabled:opacity-40"><X size={14}/></button>
            </div>
          ))}
        </div>
      )}
      {uploading && <p role="status" className="text-sm text-ink-600">画像をアップロード中です。画面を閉じずにお待ちください。</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </>
  );
}
