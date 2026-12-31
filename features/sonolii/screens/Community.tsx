import { useViewState } from '../lib/useViewState';
import CommentComposer from '../components/CommentComposer';
import { commentTime } from '../lib/commentTime';
import { userMessage } from '../lib/userMessage';
import { createFeedbackComment, getPostLikes, setPostLiked } from '../lib/feedbackApi';
import LoadError from '../components/LoadError';
import ProfileImage from '../components/ProfileImage';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/react';
import type { ScreenName } from '../types';
import { listRecruitments, type RecruitmentRow } from '../lib/recruitmentApi';
import { listPosts, type PostRow } from '../lib/postApi';
import PostMediaView from '../components/PostMediaView';
import ContentActions from '../components/ContentActions';
import RecruitmentCard from '../components/RecruitmentCard';
import { Users, Music2, MessageCircle, Heart } from 'lucide-react';

interface CommunityProps {
  navigate: (screen: ScreenName, params?: Record<string, string>) => void;
}

type Filter = 'all' | 'posts' | 'recruitments';
type FeedEntry =
  | { kind: 'post'; item: PostRow }
  | { kind: 'recruitment'; item: RecruitmentRow };

function formattedDate(iso: string): string {
  return new Date(iso).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function Community(props: CommunityProps) {
  const { userId } = useAuth();
  return <CommunityFeed key={userId ?? 'guest'} {...props} />;
}

function CommunityFeed({ navigate }: CommunityProps) {
  const { isLoaded, getToken } = useAuth();
  const [filter, setFilter] = useViewState<Filter>('filter', 'all');
  const [postRetry, setPostRetry] = useState(0);
  const [moreRecruitError, setMoreRecruitError] = useState(false);
  const [recruitRetry, setRecruitRetry] = useState(0);
  const [recruitLoading, setRecruitLoading] = useState(true);
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [pendingLikes, setPendingLikes] = useState<Set<string>>(() => new Set());
  const [likeErrors, setLikeErrors] = useState<Record<string, string>>({});
  const [recruitments, setRecruitments] = useState<RecruitmentRow[]>([]);
  const [recruitCursor, setRecruitCursor] = useState<string | null>(null);
  const [recruitMoreBusy, setRecruitMoreBusy] = useState(false);
  const [recruitError, setRecruitError] = useState('');
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [moreBusy, setMoreBusy] = useState(false);
  const [error, setError] = useState('');

  async function toggleLike(post: PostRow) {
    const id = post.id;
    if (pendingLikes.has(id)) return;
    setPendingLikes(current => new Set(current).add(id));
    setLikeErrors(current => ({ ...current, [id]: '' }));
    try {
      const liked = !post.liked_by_me;
      await setPostLiked(id, liked, getToken);
      // The write succeeded even if refreshing the aggregate fails.
      const status = await getPostLikes(id, getToken).catch(() => ({
        likedByMe: liked,
        likeCount: Math.max(0, (post.like_count ?? 0) + (liked ? 1 : -1)),
      }));
      setPosts(rows => rows.map(row => row.id === id
        ? { ...row, liked_by_me: status.likedByMe, like_count: status.likeCount }
        : row));
    } catch (cause) {
      const message = userMessage(cause, 'いいねを更新できませんでした。');
      setLikeErrors(current => ({ ...current, [id]: message }));
    } finally {
      setPendingLikes(current => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  }

  useEffect(() => {
    if (!isLoaded) return;
    let active = true;
    setLoading(true);
    setError('');
    void listPosts(getToken)
      .then(data => {
        if (active) {
          setPosts(data.posts);
          setCursor(data.nextCursor);
        }
      })
      .catch(e => {
        if (active) setError('投稿を読み込めませんでした。');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isLoaded, getToken, postRetry]);

  useEffect(() => {
    if (!isLoaded) return;
    let active = true;
    let generation = 0;
    const reloadRecruitments = () => {
      const request = ++generation;
      setRecruitLoading(true);
      setMoreRecruitError(false);
      setRecruitError('');
      void listRecruitments(getToken).then(data => {
        if (!active || generation !== request) return;
        setRecruitments(data.recruitments);
        setRecruitCursor(data.nextCursor);
      }).catch(() => {
        if (active && generation === request) setRecruitError('募集を読み込めませんでした。');
      }).finally(() => {
        if (active && generation === request) setRecruitLoading(false);
      });
    };
    reloadRecruitments();
    const onFocus = () => { if (document.visibilityState === 'visible') reloadRecruitments(); };
    window.addEventListener('focus', onFocus);
    window.addEventListener('sonolii:recruitment-changed', reloadRecruitments);
    return () => { active = false; window.removeEventListener('focus', onFocus); window.removeEventListener('sonolii:recruitment-changed', reloadRecruitments); };
  }, [isLoaded, getToken, recruitRetry]);

  async function loadMoreRecruitments() {
    if (!recruitCursor || recruitMoreBusy) return;
    setRecruitError('');
    setRecruitMoreBusy(true);
    try {
      const data = await listRecruitments(getToken, { cursor: recruitCursor });
      setRecruitments(old => [...old, ...data.recruitments.filter(item => !old.some(x => x.id === item.id))]);
      setRecruitCursor(data.nextCursor);
    } catch { setMoreRecruitError(true); setRecruitError('追加の募集を読み込めませんでした。'); }
    finally { setRecruitMoreBusy(false); }
  }

  async function loadMore() {
    if (!cursor || moreBusy) return;
    setMoreBusy(true);
    setError('');
    try {
      const data = await listPosts(getToken, cursor);
      setPosts(previous => [...previous, ...data.posts.filter(
        item => !previous.some(p => p.id === item.id)
      )]);
      setCursor(data.nextCursor);
    } catch (e) {
      setError('追加の投稿を読み込めませんでした。');
    } finally {
      setMoreBusy(false);
    }
  }

  const showPosts = filter !== 'recruitments';
  const showRecruitments = filter !== 'posts';
  const openRecruitments = recruitments.filter(item => item.status === "open");
  const feedEntries: FeedEntry[] = [
    ...(showPosts && !loading ? posts.map(item => ({ kind: 'post' as const, item })) : []),
    ...(showRecruitments ? openRecruitments.map(item => ({ kind: 'recruitment' as const, item })) : []),
  ];
  if (filter === 'all') {
    feedEntries.sort((a, b) => Date.parse(b.item.created_at) - Date.parse(a.item.created_at));
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6">
      <div className="sticky top-16 z-30 bg-ink-50/95 backdrop-blur-md py-3 -mx-4 sm:-mx-6 px-4 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <div className="community-filters flex items-center gap-2">
          {(['all', 'posts', 'recruitments'] as const).map(item => (
            <button key={item} onClick={() => { setFilter(item); window.dispatchEvent(new Event('sonolii:recruitment-changed')); }}
              aria-pressed={filter === item} className="community-filter">
              {item === 'all' ? '全て' : item === 'posts' ? '投稿' : '募集'}
            </button>
          ))}
        </div>
          <div className="relative">
            <button onClick={() => setShowCreateMenu(v => !v)}
              aria-expanded={showCreateMenu} className="toolbar-submit bg-teal-600 touch-target text-white rounded-xl hover:bg-teal-700">
              作成
            </button>
            {showCreateMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowCreateMenu(false)}/>
                <div className="absolute right-0 top-full mt-2 z-50 bg-white rounded-xl shadow-lg border border-ink-100 py-1.5 w-40">
                  <button onClick={() => { setShowCreateMenu(false); navigate('createPost'); }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-teal-50">
                    <Music2 size={16}/> 演奏を投稿
                  </button>
                  <button onClick={() => { setShowCreateMenu(false); navigate('createRecruitment'); }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-teal-50">
                    <Users size={16}/> 募集を作成
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-9 py-5">
        {showPosts && loading && <p className="text-sm text-ink-500">投稿を読み込み中…</p>}
        {showPosts && error && <LoadError message={error} retry={() => {
          if (cursor && posts.length) void loadMore();
          else setPostRetry(n => n + 1);
        }} />}
        {feedEntries.map(entry => {
          if (entry.kind === 'recruitment') {
            const item = entry.item;
            return <RecruitmentCard
              key={`recruitment-${item.id}`}
              recruitment={item}
              community
              showCounts={false}
              onClick={() => navigate('recruitmentDetail', { id: item.id })}
              onUserClick={() => navigate('userProfile', { id: item.user_id })}
              actions={<ContentActions kind="recruitment" id={item.id} getToken={getToken} />}
            />;
          }
          const post = entry.item;
          return <article key={`post-${post.id}`} role="link" tabIndex={0}
              onClick={() => navigate('postDetail', { id: post.id })}
              onKeyDown={e => {
                if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault(); navigate('postDetail', { id: post.id });
                }
              }}
              className="community-entry space-y-3 cursor-pointer focus-visible:outline-teal-600">
              <div className="flex items-center justify-between gap-2">
                <button type="button" onClick={e => { e.stopPropagation(); navigate('userProfile', { id: post.user_id }); }}
                  className="min-w-0 truncate font-medium text-ink-900 text-sm hover:text-teal-700">
                  <span className="mr-2"><ProfileImage userId={post.user_id} /></span>{post.display_name || 'ユーザー'}
                </button>
                <span className="text-xs text-ink-400">{formattedDate(post.created_at)}</span>
              </div>
              {post.piece_title && (
                <p className="font-serif text-sm text-ink-700">
                  {post.composer_name ? `${post.composer_name} / ` : ''}{post.piece_title}
                </p>
              )}
              {post.body && <p className="text-sm text-ink-700 whitespace-pre-line">{post.body}</p>}
              <FeedMedia post={post} onComment={() => setPosts(rows => rows.map(row =>
                row.id === post.id ? { ...row, comment_count: (row.comment_count ?? 0) + 1 } : row
              ))} />
              <ContentActions kind="post" id={post.id} getToken={getToken}>
                <button type="button" aria-pressed={!!post.liked_by_me}
                  aria-label={`いいね ${post.like_count ?? 0}件`} disabled={pendingLikes.has(post.id)}
                  onClick={event => { event.stopPropagation(); void toggleLike(post); }}
                  className="touch-target inline-flex min-h-10 min-w-10 items-center gap-1 aria-pressed:text-rose-600 disabled:opacity-60">
                  <Heart size={16} fill={post.liked_by_me ? 'currentColor' : 'none'} />
                  {post.like_count ?? 0}
                </button>
                <span className="inline-flex items-center gap-1"><MessageCircle size={16}/>{post.comment_count??0}</span>
              </ContentActions>
              {likeErrors[post.id] && <p role="alert" className="text-xs text-red-600">{likeErrors[post.id]}</p>}
              {post.feedback_prefs?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {post.feedback_prefs.map(p => (
                    <span key={p} className="px-2 py-1 text-xs rounded-full bg-gold-50 text-gold-700">{p}</span>
                  ))}
                </div>
              )}
          </article>;
        })}
        {showPosts && !loading && posts.length === 0 && !error && (
          <div className="text-center py-12 text-ink-400">
            <MessageCircle className="mx-auto mb-3 opacity-40" size={32}/>
            <p>表示できる投稿はまだありません。</p>
          </div>
        )}
        {showPosts && cursor && !error && (
          <button onClick={() => void loadMore()} disabled={moreBusy}
            className="w-full py-3 text-sm text-teal-700 border border-ink-200 rounded-xl disabled:opacity-50">
            {moreBusy ? '読み込み中…' : 'さらに投稿を読み込む'}
          </button>
        )}
        {showRecruitments && (
          <>
            {recruitLoading && !recruitments.length && <p role="status" className="text-sm text-ink-500">募集を読み込み中…</p>}
            {recruitError && <LoadError message={recruitError} retry={() => {
              if (moreRecruitError) void loadMoreRecruitments();
              else setRecruitRetry(n => n + 1);
            }} />}
            {!recruitLoading && !recruitError && !recruitCursor && openRecruitments.length === 0 && (
              <p className="py-8 text-center text-sm text-ink-500">現在、募集中のアンサンブルはありません。</p>
            )}
            {recruitCursor && !recruitError && !recruitLoading && <button onClick={() => void loadMoreRecruitments()} disabled={recruitMoreBusy}
              className="w-full py-3 text-sm text-teal-700 border border-ink-200 rounded-xl disabled:opacity-50">
              {recruitMoreBusy ? '読み込み中…' : 'さらに募集を読み込む'}
            </button>}
          </>
        )}
      </div>
    </div>
  );
}

function FeedMedia({ post, onComment }: { post: PostRow; onComment: () => void }) {
  const { getToken, isSignedIn } = useAuth();
  const audioRef = useRef<HTMLAudioElement>(null);
  const audio = post.media?.find(item => item.media_type === 'audio');
  return (
    <div className="space-y-3 cursor-auto" onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
      <PostMediaView postId={post.id} media={post.media ?? []} getToken={getToken} compact audioRef={audioRef} />
      {post.comments_enabled && isSignedIn && (
        <CommentComposer send={async body => {
          const seconds = commentTime(audioRef.current, audio?.duration_seconds);
          await createFeedbackComment(post.id, getToken, body, seconds, null);
          onComment();
        }} />
      )}
    </div>
  );
}
