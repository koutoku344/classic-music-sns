import CommentComposer from '../components/CommentComposer';
import { commentTime } from '../lib/commentTime';
import { createFeedbackComment } from '../lib/feedbackApi';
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
import { Plus, Users, Music2, MessageCircle, Heart } from 'lucide-react';

interface CommunityProps {
  navigate: (screen: ScreenName, params?: Record<string, string>) => void;
}

type Filter = 'all' | 'posts' | 'recruitments';

function formattedDate(iso: string): string {
  return new Date(iso).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function Community({ navigate }: CommunityProps) {
  const { isLoaded, getToken } = useAuth();
  const [filter, setFilter] = useState<Filter>('all');
  const [postRetry, setPostRetry] = useState(0);
  const [moreRecruitError, setMoreRecruitError] = useState(false);
  const [recruitRetry, setRecruitRetry] = useState(0);
  const [recruitLoading, setRecruitLoading] = useState(true);
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [recruitments, setRecruitments] = useState<RecruitmentRow[]>([]);
  const [recruitCursor, setRecruitCursor] = useState<string | null>(null);
  const [recruitMoreBusy, setRecruitMoreBusy] = useState(false);
  const [recruitError, setRecruitError] = useState('');
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [moreBusy, setMoreBusy] = useState(false);
  const [error, setError] = useState('');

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

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6">
      <div className="sticky top-16 z-30 bg-ink-50/95 backdrop-blur-md py-3 -mx-4 sm:-mx-6 px-4 sm:px-6 border-b border-ink-100">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
          {(['all', 'posts', 'recruitments'] as const).map(item => (
            <button key={item} onClick={() => { setFilter(item); window.dispatchEvent(new Event('sonolii:recruitment-changed')); }}
              className={`px-4 py-1.5 rounded-full text-sm font-medium ${filter === item
                ? 'bg-ink-900 text-white'
                : 'bg-white text-ink-600 border border-ink-200'}`}>
              {item === 'all' ? '全て' : item === 'posts' ? '投稿' : '募集'}
            </button>
          ))}
        </div>
          <div className="relative">
            <button onClick={() => setShowCreateMenu(v => !v)}
              className="flex items-center gap-1.5 px-4 py-2 bg-teal-600 text-white rounded-xl text-sm font-medium">
              <Plus size={16}/> 作成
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

      <div className="space-y-4 py-4">
        {showPosts && loading && <p className="text-sm text-ink-500">投稿を読み込み中…</p>}
        {showPosts && error && <LoadError message={error} retry={() => {
          if (cursor && posts.length) void loadMore();
          else setPostRetry(n => n + 1);
        }} />}
        {showPosts && !loading && posts.map(post => (
          <article key={post.id} role="link" tabIndex={0}
            onClick={() => navigate('postDetail', { id: post.id })}
            onKeyDown={e => {
              if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault(); navigate('postDetail', { id: post.id });
              }
            }}
            className="bg-white rounded-2xl border border-ink-100 p-4 sm:p-5 space-y-3 cursor-pointer hover:border-teal-300 hover:shadow-sm focus-visible:outline-teal-600">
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
              <span className="inline-flex items-center gap-1"><Heart size={16}/>{post.like_count??0}</span>
              <span className="inline-flex items-center gap-1"><MessageCircle size={16}/>{post.comment_count??0}</span>
            </ContentActions>
            {post.feedback_prefs?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {post.feedback_prefs.map(p => (
                  <span key={p} className="px-2 py-1 text-xs rounded-full bg-gold-50 text-gold-700">{p}</span>
                ))}
              </div>
            )}
          </article>
        ))}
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
            {!recruitLoading && !recruitError && !recruitCursor && !recruitments.some(item => item.status === 'open') && (
              <p className="py-8 text-center text-sm text-ink-500">現在、募集中のアンサンブルはありません。</p>
            )}
            {recruitments.filter(item => item.status === "open").map(item => (
              <RecruitmentCard
                key={item.id}
                recruitment={item}
                showCounts={false}
                onClick={() => navigate('recruitmentDetail', { id: item.id })}
                onUserClick={() => navigate('userProfile', { id: item.user_id })}
                actions={<ContentActions kind="recruitment" id={item.id} getToken={getToken} />}
              />
            ))}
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
