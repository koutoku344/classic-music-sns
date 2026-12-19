import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import { Bookmark } from 'lucide-react';
import { getSaved, setSaved, type SavedKind } from '../lib/savedApi';
import type { TokenGetter } from '../lib/mediaApi';

type Props = { kind: SavedKind; id: string; getToken: TokenGetter };

export default function SaveButton(props: Props) {
  const { userId } = useAuth();
  if (!userId) return null;
  return <ItemSaveButton key={[userId, props.kind, props.id].join(':')} {...props} />;
}

function ItemSaveButton({ kind, id, getToken }: Props) {
  const [saved, setState] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState(null);
    setNotice('');
    void getSaved(kind, id, getToken)
      .then(value => { if (active) setState(value); })
      .catch(() => { if (active) setNotice('保存状態を取得できませんでした。'); });
    return () => { active = false; };
  }, [kind, id, getToken, attempt]);

  async function toggle() {
    if (busy || saved === null) return;
    setBusy(true);
    setNotice('');
    try {
      await setSaved(kind, id, !saved, getToken);
      setState(!saved);
    } catch {
      setNotice('保存を更新できませんでした。');
    } finally {
      setBusy(false);
    }
  }

  const retry = saved === null && !!notice;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <button type="button" aria-pressed={saved ?? undefined}
        aria-label={retry ? '保存状態を再取得' : saved === null ? '保存状態を確認中' : saved ? '保存を解除' : '保存する'}
        disabled={busy || (saved === null && !retry)}
        className="touch-target inline-flex items-center gap-1 text-xs text-ink-600 p-2 disabled:opacity-50"
        onClick={event => {
          event.stopPropagation();
          if (retry) setAttempt(n => n + 1);
          else void toggle();
        }}>
        <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
        {retry ? '再試行' : saved === null ? '確認中' : saved ? '保存済み' : '保存'}
      </button>
      {notice && <span className="text-xs text-ink-500" role="status">{notice}</span>}
    </span>
  );
}
