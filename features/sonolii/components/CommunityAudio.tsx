import { type RefObject, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';

type Props = {
  src: string;
  audioRef: RefObject<HTMLAudioElement | null>;
  durationSeconds: number | null;
  onError: () => void;
  standalone?: boolean;
};

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

export default function CommunityAudio({ src, audioRef, durationSeconds, onError, standalone }: Props) {
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(durationSeconds || 0);
  const [volume, setVolume] = useState(1);
  const [speed, setSpeed] = useState(1);

  function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) return audio.pause();
    void audio.play().catch(error => {
      if (error.name !== 'AbortError' && audioRef.current === audio) onError();
    });
  }

  return (
    <div className={standalone ? 'community-audio standalone-audio' : 'community-audio'}>
      <audio ref={audioRef} src={src} preload="metadata" onError={onError}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
        onDurationChange={({ currentTarget: a }) => {
          if (Number.isFinite(a.duration) && a.duration > 0) setDuration(a.duration);
        }}
        onTimeUpdate={({ currentTarget: a }) => {
          setElapsed(a.currentTime);
          // Locally recorded WebM may not report a duration until playback.
          if (!Number.isFinite(a.duration) && a.currentTime > duration) setDuration(a.currentTime);
        }}
        onRateChange={e => setSpeed(e.currentTarget.playbackRate)}
        onVolumeChange={({ currentTarget: a }) => setVolume(a.muted ? 0 : a.volume)} />
      <button type="button" aria-label={playing ? '一時停止' : standalone ? '音声を再生' : '演奏を再生'} onClick={toggle}>
        {playing ? <Pause size={18} fill="currentColor" /> : <Play size={20} strokeWidth={1.6} fill="none" />}
      </button>
      <span>{clock(elapsed)} / {duration ? clock(duration) : '--:--'}</span>
      <input type="range" aria-label="再生位置" className="community-seek"
        min={0} max={duration || 1} step={0.1} disabled={!duration}
        value={Math.min(elapsed, duration)} aria-valuetext={clock(elapsed)}
        onChange={e => {
          if (!audioRef.current) return;
          audioRef.current.currentTime = e.target.valueAsNumber;
          setElapsed(e.target.valueAsNumber);
        }} />
      <button type="button" aria-label={volume ? 'ミュート' : 'ミュート解除'} onClick={() => {
        const a = audioRef.current;
        if (!a) return;
        if (!a.volume) a.volume = 1;
        a.muted = volume > 0;
      }}>
        {volume ? <Volume2 size={18} /> : <VolumeX size={18} />}
      </button>
      <input className="community-volume" type="range" aria-label="音量" min={0} max={1} step={0.05}
        value={volume} onChange={e => {
          if (!audioRef.current) return;
          audioRef.current.muted = false;
          audioRef.current.volume = e.target.valueAsNumber;
        }} />
      <select aria-label="再生速度" value={speed} onChange={e => {
        if (audioRef.current) audioRef.current.playbackRate = Number(e.target.value);
      }}>
        {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(rate => <option key={rate} value={rate}>{rate}×</option>)}
      </select>
    </div>
  );
}

// Previews own their player. Posts pass a shared ref for timestamp comments.
export function AudioPreview({ src }: { src: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [failed, setFailed] = useState(false);
  if (failed) return <p role="alert" className="text-sm text-red-600">音声を再生できませんでした。</p>;
  return <CommunityAudio standalone src={src} audioRef={ref} durationSeconds={null}
    onError={() => setFailed(true)} />;
}
