import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import LoadError from '../components/LoadError';
import ProfileImage from '../components/ProfileImage';
import { followLabels, listFollowPeople, type FollowKind, type FollowPerson } from '../lib/followApi';
import { backTo } from '../lib/navigation';
import type { ScreenName } from '../types';

type Props = {
  kind: FollowKind;
  navigate: (screen: ScreenName, params?: Record<string, string>) => void;
};

export default function FollowList({ kind, navigate }: Props) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [people, setPeople] = useState<FollowPerson[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [request, setRequest] = useState<{ cursor?: string }>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const title = followLabels[kind];

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    const controller = new AbortController();
    const { signal } = controller;
    void listFollowPeople(kind, getToken, signal, request.cursor)
      .then(page => {
        if (signal.aborted) return;
        setPeople(previous => {
          if (!request.cursor) return page.people;
          const existing = new Set(previous.map(person => person.userId));
          return [...previous, ...page.people.filter(person => !existing.has(person.userId))];
        });
        setNextCursor(page.nextCursor);
      })
      .catch(() => {
        if (!signal.aborted) setError(title + 'の一覧を読み込めませんでした。');
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [getToken, isLoaded, isSignedIn, kind, request, title]);

  function load(cursor?: string) {
    setError('');
    setLoading(true);
    setRequest({ cursor });
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6">
      <button type="button" onClick={() => backTo(navigate, 'myPage')}
        className="touch-target mb-4 inline-flex items-center gap-2 text-sm text-ink-600">
        <ArrowLeft size={18} aria-hidden="true" /> 戻る
      </button>
      <h1 className="mb-4 font-serif text-xl font-bold text-ink-900">{title}</h1>

      {isLoaded && !isSignedIn ? (
        <div className="community-entry space-y-3">
          <p className="text-sm text-ink-600">一覧を見るにはログインしてください。</p>
          <button type="button" onClick={() => navigate('auth')} className="text-sm font-medium text-teal-700">
            ログイン
          </button>
        </div>
      ) : (
        <div className="community-entry" aria-busy={loading}>
          {people.length > 0 && (
            <ul className="divide-y divide-ink-100">
              {people.map(person => (
                <li key={person.userId}>
                  <button type="button" onClick={() => navigate('userProfile', { id: person.userId })}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-teal-50 focus-visible:outline-teal-600">
                    <ProfileImage userId={person.userId} size={36} />
                    <span className="min-w-0 flex-1 break-words text-sm font-medium text-ink-900">
                      {person.displayName || 'プロフィール未設定'}
                    </span>
                    <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-ink-400" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {loading && <p role="status" className="py-3 text-sm text-ink-600">読み込み中…</p>}
          {error && <LoadError message={error} retry={() => load(request.cursor)} />}
          {!loading && !error && people.length === 0 && (
            <p className="text-sm text-ink-600">
              {kind === 'followers' ? 'フォロワーはまだいません。' : 'フォロー中のユーザーはまだいません。'}
            </p>
          )}
          {!loading && !error && nextCursor && (
            <button type="button" onClick={() => load(nextCursor)}
              className="mt-3 w-full rounded-lg border border-ink-200 py-3 text-sm font-medium text-teal-700">
              さらに表示
            </button>
          )}
        </div>
      )}
    </div>
  );
}
