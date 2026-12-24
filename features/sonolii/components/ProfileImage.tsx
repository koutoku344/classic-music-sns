import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/react';
import { UserRound } from 'lucide-react';
import { API_BASE } from '../lib/repertoireApi';

// Share concurrent requests for the same author, without caching across sessions.
const pending = new Map<string, Promise<Blob | null>>();
function loadImage(id: string, token: string | null) {
  const key = id + ':' + (token ?? '');
  const existing = pending.get(key);
  if (existing) return existing;
  const request = fetch(API_BASE + '/profiles/' + encodeURIComponent(id) + '/avatar', {
    headers: token ? { Authorization: 'Bearer ' + token } : {},
    cache: 'no-store', signal: AbortSignal.timeout(15000),
  }).then(async response => {
    if (response.status === 204) return null;
    if (!response.ok) throw Error('Image unavailable');
    return response.blob();
  }).finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}

type Props = {
  userId?: string | null;
  size?: number;
  onStatus?: (status: 'present' | 'missing' | 'error') => void;
};

export default function ProfileImage({ userId, size = 30, onStatus }: Props) {
  const { isLoaded, userId: viewer, getToken } = useAuth();
  const container = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const target = container.current;
    if (!target || typeof IntersectionObserver === 'undefined') { setVisible(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: '150px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  const [image, setImage] = useState<{ key: string; url: string } | null>(null);
  const key = [viewer, userId].join(':');
  useEffect(() => {
    if (!visible || !isLoaded || !userId) return;
    let active = true;
    let url = '';
    setImage(null);
    void (async () => {
      const token = viewer ? await getToken() : null;
      if (!active) return;
      const blob = await loadImage(userId, token);
      if (!active) return;
      if (!blob) { onStatus?.('missing'); return; }
      url = URL.createObjectURL(blob);
      setImage({ key, url });
    })().catch(() => { if (active) onStatus?.('error'); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [visible, userId, key, viewer, getToken, isLoaded, onStatus]);

  return (
    <span ref={container} aria-hidden="true" style={{ width: size, height: size }}
      className="inline-flex shrink-0 align-middle items-center justify-center overflow-hidden rounded-full bg-ink-100 text-ink-400">
      {image?.key === key
        ? <img alt="" src={image.url} className="w-full h-full object-cover"
            onLoad={() => onStatus?.('present')} onError={() => { setImage(null); onStatus?.('error'); }} />
        : <UserRound size={Math.round(size * 0.54)} />}
    </span>
  );
}
