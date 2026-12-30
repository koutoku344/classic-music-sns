import { API_BASE } from './repertoireApi';
import type { TokenGetter } from './mediaApi';

export async function operationRequest<T>(getToken: TokenGetter, path: string, method = 'GET', data?: object): Promise<T> {
  const token = await getToken();
  if (!token) throw new Error('ログインしてください。');
  const response = await fetch(API_BASE + path, {
    method, cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, ...(data ? { 'Content-Type': 'application/json' } : {}) },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    if (response.status === 404) throw new Error('対象を表示できません。');
    if (response.status === 429) throw new Error('しばらく待ってからお試しください。');
    throw new Error('操作を完了できませんでした。');
  }
  return response.json() as Promise<T>;
}

export function formatOperationsDate(value?: string) {
  return value ? new Date(value).toLocaleString('ja-JP', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tokyo',
  }) : '';
}
