import DefaultPostCover from './DefaultPostCover';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/react';
import { CalendarDays, Headphones, Images, Music2, Users } from 'lucide-react';
import { postMediaReadUrl, type PostMedia } from '../lib/postApi';

export type ProfileTileKind = 'performance' | 'recruitment' | 'practice';
type Props = {
  kind: ProfileTileKind;
  title: string;
  subtitle?: string;
  compact?: boolean;
  postId?: string;
  media?: Pick<PostMedia, 'id' | 'media_type' | 'display_order'>[];
  onClick: () => void;
};

function Cover({ postId, imageId, count, audio, title }: {
  postId: string; imageId: string; count: number; audio: boolean; title: string;
}) {
  const { getToken, isLoaded, userId } = useAuth();
  const target = useRef<HTMLSpanElement>(null);
  const [src, setSrc] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const element = target.current;
    if (!element || !isLoaded) return;
    let active = true;
    setSrc('');
    setReady(false);
    function load() {
      void postMediaReadUrl(postId, imageId, getToken)
        .then(url => { if (active) setSrc(url); })
        .catch(() => { /* Keep the title and icon when access is unavailable. */ });
    }
    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === 'undefined') load();
    else {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          observer?.disconnect();
          load();
        }
      }, { rootMargin: '120px' });
      observer.observe(element);
    }
    return () => { active = false; observer?.disconnect(); };
  }, [getToken, userId, isLoaded, postId, imageId]);

  return (
    <span ref={target} className="absolute inset-0 pointer-events-none" aria-hidden="true">
      {src && <img src={src} alt="" decoding="async" referrerPolicy="no-referrer"
        onLoad={() => setReady(true)} onError={() => { setReady(false); setSrc(''); }}
        className={`absolute inset-0 w-full h-full object-cover ${ready ? 'opacity-100' : 'opacity-0'}`} />}
      {ready && <>
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent pt-5 pb-1 px-2">
          <span className="block truncate text-xs sm:text-sm text-white font-medium">{title}</span>
        </span>
        {(count > 1 || audio) && (
          <span className="absolute top-1 right-1 inline-flex items-center gap-1 rounded-md bg-black/60 text-white text-xs px-1.5 py-0.5">
            {audio && <Headphones size={13} />}
            {count > 1 && <><Images size={13} />{count}</>}
          </span>
        )}
      </>}
    </span>
  );
}

export default function ProfileTile({ kind, title, subtitle, compact = false, onClick, postId, media = [] }: Props) {
  const images = media.filter(m => m.media_type === 'image').sort((a, b) => a.display_order - b.display_order);
  const audio = media.some(m => m.media_type === 'audio');
  const Icon = kind === 'recruitment' ? Users : kind === 'practice' ? CalendarDays : audio ? Headphones : Music2;
  const label = kind === 'recruitment' ? '募集' : kind === 'practice' ? '練習' : '演奏';
  const description = [label + '：' + title, audio && '音声あり', images.length > 0 && '画像' + images.length + '枚'].filter(Boolean).join('、');
  return (
    <button type="button" onClick={onClick} aria-label={description}
      className="aspect-square w-full min-w-0 overflow-hidden bg-white border border-ink-100 rounded-xl text-left hover:border-teal-300 focus-visible:outline-teal-600 flex flex-col">
      <span className={`relative w-full flex-1 min-h-0 overflow-hidden flex flex-col justify-center items-center ${kind === 'recruitment' ? 'bg-teal-50' : 'bg-ink-50'} ${compact ? 'px-1 gap-1 sm:px-3 sm:gap-2' : 'px-3 gap-2'}`}>
        {kind === 'performance' && !images.length && <DefaultPostCover />}
        <Icon size={28} className={compact ? 'relative size-4 sm:size-7 text-teal-600' : 'relative text-teal-600'} />
        <span className={`relative font-medium text-ink-800 text-center break-words max-w-full ${compact ? 'text-xs line-clamp-2 sm:text-sm sm:line-clamp-3' : 'text-sm line-clamp-3'}`}>{title}</span>
        {kind === 'performance' && postId && images[0] && (
          <Cover key={postId + ':' + images[0].id} postId={postId} imageId={images[0].id}
            count={images.length} audio={audio} title={title} />
        )}
      </span>
      <span className={`w-full shrink-0 flex items-center justify-between ${compact ? 'p-1 gap-1 sm:px-3 sm:py-2 sm:gap-2' : 'px-3 py-2 gap-2'}`}>
        <span className="shrink-0 text-xs text-ink-500">{label}</span>
        {subtitle && <span className="text-xs text-ink-400 truncate">{subtitle}</span>}
      </span>
    </button>
  );
}
