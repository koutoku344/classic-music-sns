import { userMessage } from '../lib/userMessage';
import { TrophyMark } from '../components/Trophies';
import ProfileImage from '../components/ProfileImage';
import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import { ArrowLeft, Music2, MoreHorizontal, Trash2 } from 'lucide-react';
import type { ScreenName } from '../types';
import { getPost, deletePost, type PostRow } from '../lib/postApi';
import { API_BASE } from '../lib/repertoireApi';
import PostMediaView from '../components/PostMediaView';
import PostFeedback from '../components/PostFeedback';

type Props = {
  postId: string;
  navigate: (screen: ScreenName, params?: Record<string, string>) => void;
};

export default function PostDetail({ postId, navigate }: Props) {
  const { getToken, isLoaded } = useAuth();
  const [post, setPost] = useState<PostRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [audioSeconds, setAudioSeconds] = useState<number | null>(null);
  const [seekSeconds, setSeekSeconds] = useState<number | null>(null);
  const [seekVersion, setSeekVersion] = useState(0);
  const [timestampRequest, setTimestampRequest] = useState<{ seconds: number; id: number } | null>(null);
  // SSR and the first browser render must agree. Read the URL after hydration.
  const [fromMyPage, setFromMyPage] = useState(false);
  const [fromNotifications, setFromNotifications] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setFromMyPage(params.get('from') === 'my-page');
    setFromNotifications(params.get('from') === 'notifications');
    setUnavailable(params.get('from') === 'notifications' && params.get('unavailable') === '1');
    const commentAt = params.get('commentAt');
    if (commentAt !== null && /^\d+$/.test(commentAt)) {
      const seconds = Number(commentAt);
      if (Number.isSafeInteger(seconds) && seconds >= 0 && seconds <= 86400) {
        setTimestampRequest(previous => ({
          seconds,
          id: (previous?.id ?? 0) + 1,
        }));
      }
    }
  }, [postId]);

  useEffect(() => {
    if (!isLoaded) return;
    const query = new URLSearchParams(window.location.search);
    if (query.get('from') === 'notifications' && query.get('unavailable') === '1') {
      setPost(null);
      setError('');
      setLoading(false);
      return;
    }
    let active = true;
    setPost(null);
    setLoading(true);
    setError('');
    void getPost(postId, getToken)
      .then(data => { if (active) setPost(data); })
      .catch(e => {
        if (active) setError(userMessage(e, '投稿を取得できませんでした。'));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [postId, getToken, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    let active = true;
    (async () => {
      try {
        const token = await getToken();
        if (!token) return;
        // Only sync the Sonolii user ID. Profile creation is explicit.
        const res = await fetch(`${API_BASE}/users/sync`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json() as { user: { id: string } | null };
        if (active) setMyUserId(data.user?.id ?? null);

        const profileRes = await fetch(`${API_BASE}/me/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (profileRes.ok) {
          const profileData = await profileRes.json() as {
            profile: { display_name: string } | null
          };
          if (active) setProfileReady(
            !!profileData.profile?.display_name?.trim()
          );
        }
      } catch {
        if (active) setMyUserId(null);
      }
    })();
    return () => { active = false; };
  }, [isLoaded, getToken]);

  async function removePost() {
    if (deleting || !post || myUserId !== post.user_id) return;
    if (!window.confirm('この投稿を削除しますか？音声・画像はメディア管理に残ります。')) return;
    setDeleting(true);
    setError('');
    try {
      await deletePost(post.id, getToken);
      navigate('myPage');
    } catch (e) {
      setError(userMessage(e, '削除できませんでした。'));
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6">
      <button onClick={() => navigate(fromNotifications ? 'notifications' : fromMyPage ? 'myPage' : 'community')}
        className="flex items-center gap-1.5 text-ink-600 hover:text-ink-900 mb-4 text-sm font-medium">
        <ArrowLeft size={18}/> {fromNotifications ? '通知へ戻る' : fromMyPage ? 'マイページへ戻る' : 'コミュニティへ戻る'}
      </button>

      {unavailable && <div role="status" className="bg-white rounded-xl border border-ink-100 p-6 text-sm text-ink-600">この投稿は閲覧できません。非公開・削除済み、または閲覧権限がない可能性があります。</div>}
      {loading && <p role="status" className="text-sm text-ink-500">投稿を読み込み中…</p>}
      {error && <div role="alert" className="bg-white rounded-xl border border-ink-100 p-5 text-sm text-red-600">{error}</div>}

      {post && (
        <article className="bg-white rounded-2xl border border-ink-100 p-5 sm:p-6 space-y-5">
          <div className="flex justify-between gap-3 items-start">
            <div className="flex items-center gap-1 min-w-0">
              <button onClick={() => navigate('userProfile', { id: post.user_id })}
                className="min-w-0 truncate font-medium text-ink-900 hover:text-teal-700 text-left">
                <span className="mr-2"><ProfileImage userId={post.user_id} /></span>{post.display_name || 'ユーザー'}
              </button>
              <TrophyMark badge={post.badge} />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-ink-400">
                {new Date(post.created_at).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' })}
              </span>
              {fromMyPage && myUserId === post.user_id && (
                <div className="relative">
                  <button type="button" onClick={() => setShowMenu(v => !v)}
                    aria-label="投稿の操作" aria-expanded={showMenu}
                    className="p-2 rounded-lg hover:bg-ink-50"><MoreHorizontal size={20}/></button>
                  {showMenu && (
                    <div className="absolute right-0 top-full z-20 w-40 rounded-xl border border-ink-200 bg-white shadow-md p-1">
                      <button type="button" disabled={deleting} onClick={() => void removePost()}
                        className="flex items-center gap-2 w-full p-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50">
                        <Trash2 size={15}/> {deleting ? '削除中...' : '削除'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {post.piece_title && (
            <div className="flex items-center gap-2 text-ink-800 font-serif">
              <Music2 size={17} className="text-teal-600"/>
              <span>{post.composer_name ? `${post.composer_name} / ` : ''}{post.piece_title}</span>
            </div>
          )}

          {post.body && <p className="text-sm text-ink-700 leading-relaxed whitespace-pre-line">{post.body}</p>}

          <PostMediaView postId={post.id} media={post.media ?? []} getToken={getToken}
            onAudioTimeChange={setAudioSeconds}
            seekToSeconds={seekSeconds} seekVersion={seekVersion}
            onTimestampComment={post.comments_enabled
              ? seconds => setTimestampRequest(previous => ({ seconds, id: (previous?.id ?? 0) + 1 }))
              : undefined} />

          {post.feedback_prefs?.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              {post.feedback_prefs.map(pref => (
                <span key={pref} className="px-2.5 py-1 rounded-full text-xs bg-gold-50 text-gold-700">{pref}</span>
              ))}
            </div>
          )}

          <PostFeedback
            key={post.id}
            initialCommentCount={post.comment_count ?? 0}
            postId={post.id}
            commentsEnabled={post.comments_enabled}
            myUserId={myUserId}
            profileReady={profileReady}
            onCreateProfile={() => navigate('accountSettings')}
            ownerId={post.user_id}
            getToken={getToken}
            hasAudio={(post.media ?? []).some(m => m.media_type === 'audio')}
            currentAudioSeconds={audioSeconds}
            timestampRequest={timestampRequest}
            onSeek={seconds => {
              setSeekSeconds(seconds);
              setSeekVersion(v => v + 1);
            }}
          />
        </article>
      )}
    </div>
  );
}
