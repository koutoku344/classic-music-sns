import CommunityAudio from './CommunityAudio';
import DefaultPostCover from './DefaultPostCover';
import LoadError from './LoadError';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { postMediaReadUrl, type PostMedia } from '../lib/postApi';
import type { TokenGetter } from '../lib/mediaApi';

type Props = {
  postId: string;
  media: PostMedia[];
  getToken: TokenGetter;
  compact?: boolean;
  community?: boolean;
  audioRef?: RefObject<HTMLAudioElement | null>;
  seekToSeconds?: number | null;
  seekVersion?: number;
};

function MediaItem({
  postId, item, getToken, compact, community, audioRef, seekToSeconds, seekVersion,
}: {
  postId: string;
  item: PostMedia;
  getToken: TokenGetter;
  compact: boolean;
  community?: boolean;
  audioRef?: RefObject<HTMLAudioElement | null>;
  seekToSeconds?: number | null;
  seekVersion?: number;
}) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (item.media_type !== 'audio' || seekToSeconds === null || seekToSeconds === undefined) return;
    const audio = audioRef?.current;
    if (!audio) return;
    const seek = () => { audio.currentTime = seekToSeconds; };
    if (audio.readyState >= 1) seek();
    else audio.addEventListener('loadedmetadata', seek, { once: true });
    return () => audio.removeEventListener('loadedmetadata', seek);
  }, [item.media_type, seekToSeconds, seekVersion, url, audioRef]);

  useEffect(() => {
    let active = true;
    setUrl('');
    setError('');
    void postMediaReadUrl(postId, item.id, getToken)
      .then(value => { if (active) setUrl(value); })
      .catch(e => {
        if (active) setError('メディアを読み込めません。');
      });
    return () => { active = false; };
  }, [postId, item.id, getToken, retry]);

  if (error) {
    return <LoadError message={error} retry={() => setRetry(v => v + 1)} />;
  }

  if (!url) {
    return <div className="bg-ink-50 rounded-lg p-4 text-sm text-ink-400">読み込み中…</div>;
  }

  if (item.media_type === 'audio') {
    if (community && audioRef) {
      return <CommunityAudio key={url} src={url} audioRef={audioRef} durationSeconds={item.duration_seconds}
        onError={() => setError('音声の再生に失敗しました。')} />;
    }
    return (
      <div className="space-y-1">
        <audio
          ref={audioRef}
          aria-label="演奏を再生"
          controls
          controlsList="nodownload"
          preload="metadata"
          src={url}
          className="w-full opacity-[0.85] focus-visible:opacity-100"
          onError={() => setError('音声の再生に失敗しました。')}
        />
      </div>
    );
  }

  return (
    <img
      src={url}
      alt="投稿画像"
      className={compact ? 'w-full h-52 object-cover rounded-lg' : 'w-full min-h-44 max-h-[650px] object-contain rounded-lg bg-ink-50'}
      onError={() => setError('画像の読み込みに失敗しました。')}
    />
  );
}

export default function PostMediaView({
  postId, media, getToken, compact = false, community = false,
  audioRef, seekToSeconds, seekVersion,
}: Props) {
  const audio = media.find(m => m.media_type === 'audio');
  const images = media.filter(m => m.media_type === 'image')
    .sort((a, b) => a.display_order - b.display_order);
  const [activeImage,setActiveImage]=useState(0);
  const imageIndex=Math.min(activeImage,Math.max(0,images.length-1));
  const touchStart=useRef<number|null>(null);
  function move(delta:number){
    setActiveImage(index=>Math.max(0,Math.min(images.length-1,index+delta)));
  }
  return (
    <div className="relative overflow-hidden rounded-lg bg-ink-50">
      {!images.length && <div className={compact ? 'h-52' : 'aspect-video min-h-44'}><DefaultPostCover /></div>}
      {images.length>0&&<div className="relative min-h-44" onTouchStart={e=>{touchStart.current=e.touches[0]?.clientX??null;}}
        onTouchEnd={e=>{
          if(touchStart.current===null)return;
          const diff=e.changedTouches[0].clientX-touchStart.current;
          if(Math.abs(diff)>45)move(diff<0?1:-1);
          touchStart.current=null;
        }}>
        <MediaItem key={images[imageIndex].id} postId={postId} item={images[imageIndex]} getToken={getToken} compact={compact}/>
        {images.length>1&&<>
          <button type="button" aria-label="前の画像" disabled={imageIndex===0}
            onClick={e=>{e.stopPropagation();move(-1);}}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow disabled:opacity-30">
            <ChevronLeft size={20}/>
          </button>
          <button type="button" aria-label="次の画像" disabled={imageIndex===images.length-1}
            onClick={e=>{e.stopPropagation();move(1);}}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow disabled:opacity-30">
            <ChevronRight size={20}/>
          </button>
          <span className="absolute top-2 right-2 bg-black/70 text-white px-2 py-1 rounded text-xs">
            {imageIndex+1} / {images.length}
          </span>
        </>}
      </div>}
      {audio && (
        <div className={community ? 'absolute inset-x-0 bottom-0' : 'absolute bottom-2 inset-x-2 sm:inset-x-4'}>
          <MediaItem key={audio.id} postId={postId} item={audio} getToken={getToken} compact={compact}
            community={community} audioRef={audioRef} seekToSeconds={seekToSeconds} seekVersion={seekVersion} />
        </div>
      )}
    </div>
  );
}
