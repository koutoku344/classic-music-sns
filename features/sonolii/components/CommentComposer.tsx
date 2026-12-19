import { useLayoutEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { userMessage } from '../lib/userMessage';

type Props = {
  disabled?: boolean;
  reply?: boolean;
  community?: boolean;
  send: (body: string) => Promise<void>;
};

export default function CommentComposer({ disabled, reply, community, send }: Props) {
  const [body, setBody] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const field = input.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = field.scrollHeight + 'px';
  }, [body]);

  async function submit() {
    if (!body.trim() || pending || disabled) return;
    setPending(true);
    setError('');
    try {
      await send(body.trim());
      setBody('');
    } catch (cause) {
      setError(userMessage(cause, '送信できませんでした。'));
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="cursor-auto" onClick={e => e.stopPropagation()}
      onSubmit={e => { e.preventDefault(); e.stopPropagation(); void submit(); }}>
      <div className={community
        ? 'flex items-end gap-1 border-b border-ink-300 focus-within:border-teal-600'
        : 'flex items-end gap-1 rounded-xl border border-ink-200 bg-ink-50 pl-3 focus-within:border-teal-500 focus-within:bg-white'}>
        <textarea ref={input} aria-label={reply ? '返信本文' : 'コメント本文'}
          autoFocus={reply} value={body} onChange={e => setBody(e.target.value)}
          disabled={disabled || pending} rows={1} maxLength={1000}
          placeholder={reply ? '返信を追加' : 'コメントを追加'}
          className="min-w-0 flex-1 resize-none max-h-40 bg-transparent py-3 text-sm leading-5 text-ink-800 placeholder:text-ink-400 focus:outline-none" />
        <button type="submit" aria-label={reply ? '返信する' : 'コメントする'}
          disabled={disabled || pending || !body.trim()}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-teal-700 hover:bg-teal-50 disabled:opacity-40">
          <Send size={18} />
        </button>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </form>
  );
}
