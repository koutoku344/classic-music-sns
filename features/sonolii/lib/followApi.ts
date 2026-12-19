import { API_BASE } from './repertoireApi';
import type { TokenGetter } from './mediaApi';

export type FollowKind = 'followers' | 'following';
export type FollowCounts = Record<FollowKind, number>;
export type FollowPerson = { userId: string; displayName: string };

export const followLabels: Record<FollowKind, string> = {
  followers: 'フォロワー',
  following: 'フォロー中',
};

async function read<T>(path: string, getToken: TokenGetter, signal: AbortSignal): Promise<T> {
  const token = await getToken();
  if (!token) throw Error('ログインしてください。');
  const response = await fetch(API_BASE + path, {
    headers: { Authorization: 'Bearer ' + token },
    cache: 'no-store',
    signal,
  });
  if (!response.ok) throw Error('フォロー情報を取得できませんでした。');
  return response.json();
}

export function getFollowCounts(getToken: TokenGetter, signal: AbortSignal) {
  return read<FollowCounts>('/me/follow-counts', getToken, signal);
}

export async function listFollowPeople(
  kind: FollowKind,
  getToken: TokenGetter,
  signal: AbortSignal,
  cursor?: string,
): Promise<{ people: FollowPerson[]; nextCursor: string | null }> {
  const query = cursor ? '?cursor=' + encodeURIComponent(cursor) : '';
  if (kind === 'followers') {
    const { followers, nextCursor } = await read<{
      followers: { follower_id: string; follower_name: string }[];
      nextCursor: string | null;
    }>('/me/followers' + query, getToken, signal);
    return { people: followers.map(row => ({ userId: row.follower_id, displayName: row.follower_name })), nextCursor };
  }
  const { following, nextCursor } = await read<{
    following: { followee_id: string; followee_name: string }[];
    nextCursor: string | null;
  }>('/me/following' + query, getToken, signal);
  return { people: following.map(row => ({ userId: row.followee_id, displayName: row.followee_name })), nextCursor };
}
