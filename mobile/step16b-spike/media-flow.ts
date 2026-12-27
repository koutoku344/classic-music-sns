type GetToken = () => Promise<string | null>;
type PutFile = (url: string, headers: Record<string, string>) => Promise<{ ok: boolean; status: number }>;

export function parseApiOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password &&
      url.pathname === '/' && !url.search && !url.hash ? url.origin : null;
  } catch {
    return null;
  }
}

export class MediaFlowError extends Error {
  readonly mediaId?: string;

  constructor(message: string, mediaId?: string) {
    super(message);
    this.name = 'MediaFlowError';
    this.mediaId = mediaId;
  }
}

export function createMediaClient(origin: string, getToken: GetToken, apiFetch = fetch) {
  if (parseApiOrigin(origin) !== origin) throw new Error('APIのHTTPSオリジンを確認してください。');

  async function request(path: string, label: string, method: 'GET' | 'POST', body?: object) {
    const token = await getToken();
    if (!token) throw new MediaFlowError('アプリからClerkへログインしてください。');
    let response: Response;
    try {
      response = await apiFetch(origin + path, {
        method,
        redirect: 'error',
        headers: {
          Authorization: 'Bearer ' + token,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new MediaFlowError(label + 'でAPIに接続できませんでした。');
    }
    if (!response.ok) throw new MediaFlowError(label + 'に失敗しました（HTTP ' + response.status + '）。');
    return response;
  }

  return {
    async checkAuth() {
      const response = await request('/auth-check', '認証確認', 'GET');
      const data = await response.json() as { status?: string; clerkUserId?: string };
      if (data.status !== 'authenticated' || typeof data.clerkUserId !== 'string' || !data.clerkUserId) {
        throw new MediaFlowError('認証確認の応答がSonolii APIの契約と一致しません。');
      }
    },

    async uploadAudio(input: { bytes: number; durationSeconds: number }, putFile: PutFile) {
      if (!Number.isSafeInteger(input.bytes) || input.bytes < 1 || input.bytes > 200_000_000) {
        throw new MediaFlowError('音声ファイルのサイズが無効です。');
      }
      if (!Number.isFinite(input.durationSeconds) || input.durationSeconds <= 0 || input.durationSeconds > 1800) {
        throw new MediaFlowError('録音時間が無効です。30分以内の音声を選んでください。');
      }
      const mimeType = 'audio/mp4';
      const response = await request('/media/upload', '音声アップロードの予約', 'POST', {
        mediaType: 'audio', mimeType, sizeBytes: input.bytes,
      });
      const reservation = await response.json() as {
        mediaId?: string; uploadUrl?: string; headers?: Record<string, string>;
      };
      const { mediaId, uploadUrl, headers } = reservation;
      if (!mediaId || !uploadUrl || !uploadUrl.startsWith('https://') || headers?.['Content-Type'] !== mimeType) {
        throw new MediaFlowError('予約応答が音声APIの契約と一致しません。', mediaId);
      }

      try {
        // Upload the raw file with the signed Content-Type. No Clerk token goes to R2.
        const uploaded = await putFile(uploadUrl, { 'Content-Type': mimeType });
        if (!uploaded.ok) throw new MediaFlowError('音声送信に失敗しました（HTTP ' + uploaded.status + '）。');
        await request('/media/' + encodeURIComponent(mediaId) + '/complete', '音声の保存確定', 'POST', {
          durationSeconds: Math.max(1, Math.round(input.durationSeconds)),
        });
      } catch (error) {
        throw new MediaFlowError(
          error instanceof MediaFlowError ? error.message : '音声の送信または保存確定に失敗しました。',
          mediaId,
        );
      }
      return mediaId;
    },

    async checkReadable(mediaId: string) {
      const response = await request('/media/' + encodeURIComponent(mediaId) + '/read-url', '再生URLの発行確認', 'POST');
      const result = await response.json() as { readUrl?: string };
      if (!result.readUrl?.startsWith('https://')) throw new MediaFlowError('再生URLを発行できませんでした。');
    },
  };
}
