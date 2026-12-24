// Preserve actionable form validation, but never display transport diagnostics.
export function userMessage(cause: unknown, fallback: string): string {
  if (!(cause instanceof Error)) return fallback;
  const message = cause.message.trim();
  if (/HTTP\s*401\b/.test(message)) return 'もう一度ログインしてください。';
  if (/HTTP\s*429\b/.test(message)) return '操作が集中しています。少し待ってからお試しください。';
  if (cause.name === 'TimeoutError') return '通信に時間がかかっています。接続を確認してからお試しください。';
  if (/Failed to fetch|fetch failed|NetworkError|Load failed|CORS|接続できません/i.test(message))
    return '通信できませんでした。インターネット接続を確認してからお試しください。';
  if (message.length > 160 || !/[ぁ-んァ-ン一-龠]/.test(message) ||
      /HTTP|API|Backend|R2|Console|SQL|URL|Exception|Error:|[{}<>_]|https?:|\n/i.test(message)) return fallback;
  return message;
}
