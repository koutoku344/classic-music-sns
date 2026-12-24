type Player = Pick<HTMLAudioElement, 'ended' | 'currentTime' | 'played'>;

// Read the media clock synchronously, before the first network request.
export function commentTime(audio: Player | null, duration?: number | null): number | null {
  if (!audio || audio.ended || !audio.played.length || !Number.isFinite(audio.currentTime)) return null;
  const second = Math.max(0, Math.floor(audio.currentTime));
  return duration && duration > 0 ? Math.min(second, Math.max(0, Math.floor(duration) - 1)) : second;
}
