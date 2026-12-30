import MoreActions from './MoreActions';
import ReportControl from './ReportControl';
import CommentComposer from './CommentComposer';
import { commentTime } from '../lib/commentTime';
import { userMessage } from '../lib/userMessage';
import ProfileImage from './ProfileImage';
import ContentActions from './ContentActions';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { Heart, MessageCircle, Trash2, Reply, Clock3 } from 'lucide-react';
import type { TokenGetter } from '../lib/mediaApi';
import {
  createFeedbackComment, deleteFeedbackComment, getPostLikes,
  listPostComments, listCommentReplies, setCommentLiked, setPostLiked,
  type FeedbackComment, type LikeStatus,
} from '../lib/feedbackApi';

type Props = {
  postId: string;
  initialCommentCount?: number;
  commentsEnabled: boolean;
  myUserId: string | null;
  profileReady: boolean;
  onCreateProfile: () => void;
  ownerId: string;
  getToken: TokenGetter;
  hasAudio: boolean;
  audioRef: RefObject<HTMLAudioElement | null>;
  duration?: number | null;
  onSeek: (seconds: number) => void;
};

function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  const remainder = Math.floor(seconds % 60);
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
    : `${minutes}:${String(remainder).padStart(2, '0')}`;
}

export default function PostFeedback({
  postId, initialCommentCount = 0, commentsEnabled, myUserId, profileReady, onCreateProfile,
  ownerId, getToken, hasAudio,
  audioRef, duration, onSeek,
}: Props) {
  const [commentCount, setCommentCount] = useState(initialCommentCount);
  const commentsRef = useRef<HTMLHeadingElement>(null);
  const [roots, setRoots] = useState<FeedbackComment[]>([]);
  const [rootCursor, setRootCursor] = useState<string | null>(null);
  const [replies, setReplies] = useState<Record<string, FeedbackComment[]>>({});
  const [replyCursors, setReplyCursors] = useState<Record<string, string | null>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [postLikes, setPostLikes] = useState<LikeStatus>({ likeCount: 0, likedByMe: false });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [replyTarget, setReplyTarget] = useState<{ id: string; name: string; root: string } | null>(null);
  const [error, setError] = useState('');
  const [showProfilePrompt, setShowProfilePrompt] = useState(false);

  function requireProfile(): boolean {
    if (!myUserId) {
      setError('操作するにはログインしてください。');
      return false;
    }
    if (!profileReady) {
      setShowProfilePrompt(true);
      return false;
    }
    return true;
  }
  const loadRoots = useCallback(async (cursor: string | null = null) => {
    const page = await listPostComments(postId, getToken, cursor);
    setRoots(current => cursor ? [...current, ...page.comments] : page.comments);
    setRootCursor(page.nextCursor);
  }, [postId, getToken]);

  const loadReplies = useCallback(async (rootId: string, cursor: string | null = null) => {
    const page = await listCommentReplies(postId, rootId, getToken, cursor);
    setReplies(current => ({
      ...current,
      [rootId]: cursor ? [...(current[rootId] ?? []), ...page.comments] : page.comments,
    }));
    setReplyCursors(current => ({ ...current, [rootId]: page.nextCursor }));
  }, [postId, getToken]);

  useEffect(() => {
    let active = true;
    setRoots([]);
    setReplies({});
    setExpanded({});
    setLoading(true);
    setError('');
    void Promise.all([listPostComments(postId, getToken), getPostLikes(postId, getToken)])
      .then(([page, likes]) => {
        if (!active) return;
        setRoots(page.comments);
        setRootCursor(page.nextCursor);
        setPostLikes(likes);
      })
      .catch(cause => {
        if (active) setError(userMessage(cause, 'コメントの読み込みに失敗しました。'));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [postId, getToken]);

  async function toggleReplies(rootId: string) {
    const next = !expanded[rootId];
    setExpanded(current => ({ ...current, [rootId]: next }));
    if (next && !replies[rootId]) {
      try { await loadReplies(rootId); }
      catch (cause) { setError(userMessage(cause, '返信を読み込めませんでした。')); }
    }
  }

  async function submit(body: string, target: typeof replyTarget = null) {
    if (busy || !commentsEnabled || !requireProfile()) throw new Error('現在送信できません。');
    const seconds = target ? null : commentTime(audioRef.current, duration);
    setBusy(true);
    setError('');
    try {
      await createFeedbackComment(postId, getToken, body, seconds, target?.id ?? null);
      setCommentCount(count => count + 1);
      // A failed refresh must never make the composer resubmit a saved comment.
      try {
        if (target) {
          setReplyTarget(null);
          setRoots(rows => rows.map(row => row.id === target.root
            ? { ...row, has_replies: true, reply_count: row.reply_count === undefined ? undefined : row.reply_count + 1 }
            : row));
          setExpanded(current => ({ ...current, [target.root]: true }));
          await loadReplies(target.root);
        } else {
          await loadRoots();
        }
      } catch {
        setError('送信済みです。最新のコメントを表示するには画面を更新してください。');
      }
    } finally { setBusy(false); }
  }

  async function togglePostLike() {
    if (busy) return;
    if (!requireProfile()) return;
    setBusy(true);
    setError('');
    try {
      await setPostLiked(postId, !postLikes.likedByMe, getToken);
      setPostLikes(await getPostLikes(postId, getToken));
    } catch (cause) {
      setError(userMessage(cause, 'いいねを更新できませんでした。'));
    } finally { setBusy(false); }
  }

  async function toggleCommentLike(item: FeedbackComment) {
    if (busy) return;
    if (!requireProfile()) return;
    setBusy(true);
    setError('');
    try {
      await setCommentLiked(postId, item.id, !item.liked_by_me, getToken);
      // Re-fetch authoritative counts rather than risking stale optimistic state.
      if (item.parent_comment_id) await loadReplies(item.parent_comment_id);
      else await loadRoots();
    } catch (cause) {
      setError(userMessage(cause, 'いいねを更新できませんでした。'));
    } finally { setBusy(false); }
  }

  async function removeComment(item: FeedbackComment) {
    if (busy || !window.confirm('このコメントを削除しますか？返信は残ります。')) return;
    setBusy(true);
    setError('');
    try {
      await deleteFeedbackComment(postId, item.id, getToken);
      setCommentCount(count => Math.max(0, count - 1));
      if (item.parent_comment_id) {
        await loadReplies(item.parent_comment_id);
        await loadRoots();
      } else {
        await loadRoots();
      }
      if (replyTarget?.id === item.id) setReplyTarget(null);
    } catch (cause) {
      setError(userMessage(cause, 'コメントを削除できませんでした。'));
    } finally { setBusy(false); }
  }

  function beginReply(item: FeedbackComment) {
    if (!commentsEnabled || item.deleted_at) return;
    if (!requireProfile()) return;
    setReplyTarget({
      id: item.id,
      name: item.display_name || 'ユーザー',
      root: item.parent_comment_id ?? item.id,
    });
  }

  function renderComment(item: FeedbackComment) {
    const deleted = item.deleted_at !== null;
    const canDelete = !deleted && !!myUserId &&
      (myUserId === item.user_id || myUserId === ownerId);

    return (
      <div key={item.id} className="border-b border-ink-100 py-3 last:border-b-0">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium text-ink-800">
            {!deleted && <span className="mr-2"><ProfileImage userId={item.user_id} size={24} /></span>}
            {deleted ? '削除されたコメント' : item.display_name || 'ユーザー'}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-xs text-ink-400">
              {new Date(item.created_at).toLocaleDateString('ja-JP')}
            </span>
            {!deleted && myUserId !== item.user_id && (
              <MoreActions label="コメントの操作">
                <ReportControl targetType="comment" targetId={item.id} />
              </MoreActions>
            )}
          </div>
        </div>
        {deleted ? (
          <p className="text-sm text-ink-400 mt-1">削除されたコメントです</p>
        ) : (
          <>
            {item.reply_to_comment_id && (
              <span className="text-xs text-teal-700">
                {item.reply_to_display_name
                  ? `@${item.reply_to_display_name} `
                  : '削除されたコメントへの返信 '}
              </span>
            )}
            {item.audio_timestamp_seconds !== null && (
              <button type="button" className="touch-target inline-flex items-center gap-1 text-xs text-teal-700 mr-2"
                disabled={!hasAudio}
                onClick={() => onSeek(item.audio_timestamp_seconds!)}>
                <Clock3 size={13} /> {formatTime(item.audio_timestamp_seconds)}
              </button>
            )}
            <p className="text-sm text-ink-700 mt-1 whitespace-pre-wrap break-words">{item.body}</p>
          </>
        )}
        {!deleted && (
          <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-ink-500">
            <button type="button" disabled={busy} onClick={() => void toggleCommentLike(item)}
              className={item.liked_by_me ? 'touch-target text-rose-600 flex items-center gap-1' : 'touch-target flex items-center gap-1'}>
              <Heart size={14} fill={item.liked_by_me ? 'currentColor' : 'none'}/>
              {item.like_count}
            </button>
            {commentsEnabled && (
              <button type="button" disabled={busy} onClick={() => beginReply(item)}
                className="touch-target inline-flex items-center gap-1"><Reply size={14}/> 返信</button>
            )}
            {canDelete && (
              <button type="button" disabled={busy} onClick={() => void removeComment(item)}
                className="inline-flex items-center gap-1 text-red-600"><Trash2 size={13}/> 削除</button>
            )}
          </div>
        )}
        {replyTarget?.id === item.id && (
          <div className="mt-3 space-y-1">
            <div className="flex justify-between text-xs text-ink-500">
              <span>@{replyTarget.name} への返信</span>
              <button type="button" disabled={busy} onClick={() => setReplyTarget(null)}
                className="text-teal-700">返信をやめる</button>
            </div>
            <CommentComposer reply disabled={busy} send={body => submit(body, replyTarget)} />
          </div>
        )}
        {!item.parent_comment_id && (item.has_replies || (replies[item.id]?.length ?? 0) > 0) && (
          <div className="mt-2">
            <button type="button" aria-expanded={!!expanded[item.id]} onClick={() => void toggleReplies(item.id)}
              className="text-xs text-teal-700">
              {expanded[item.id] ? '返信を閉じる' : item.reply_count == null ? '返信を表示' : '返信を表示（' + item.reply_count + '件）'}
            </button>
            {expanded[item.id] && (
              <div className="ml-4 pl-3 border-l-2 border-ink-100 mt-2">
                {(replies[item.id] ?? []).map(child => renderComment(child))}
                {replyCursors[item.id] && (
                  <button type="button" className="text-xs text-teal-700 py-2"
                    onClick={() => void loadReplies(item.id, replyCursors[item.id])}>
                    さらに返信を表示
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="space-y-4">
      {showProfilePrompt && (
        <div role="dialog" aria-modal="true" aria-label="プロフィールを作成してください"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="font-semibold text-ink-900 text-lg">プロフィールを作成してください</h3>
            <p className="text-sm text-ink-600">
              いいね・コメント・返信をするには表示名を設定してください。
              投稿やコメントの閲覧は設定前でも可能です。
            </p>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setShowProfilePrompt(false)}
                className="px-4 py-2 text-sm text-ink-600">あとで</button>
              <button type="button" onClick={onCreateProfile}
                className="px-4 py-2 rounded-lg bg-teal-600 text-white text-sm">
                プロフィールを設定する
              </button>
            </div>
          </div>
        </div>
      )}
      {!profileReady && myUserId && commentsEnabled && (
        <p className="text-sm text-ink-600 bg-ink-50 rounded-lg p-3">
          いいね・コメントにはプロフィールが必要です。
          <button type="button" className="ml-2 text-teal-700 underline"
            onClick={onCreateProfile}>プロフィールを設定する</button>
        </p>
      )}
      {commentsEnabled && profileReady && myUserId && (
        <CommentComposer disabled={busy || loading} send={body => submit(body)} />
      )}
      {commentsEnabled && !myUserId && <p className="text-sm text-ink-500">コメントするにはログインしてください</p>}
      {!commentsEnabled && <p className="text-sm text-ink-500">この投稿はコメントを受け付けていません。既存のコメントは閲覧できます。</p>}
      <ContentActions kind="post" id={postId} getToken={getToken}>
        <button type="button" disabled={busy || loading} onClick={() => void togglePostLike()}
          aria-pressed={postLikes.likedByMe} aria-label={`いいね ${postLikes.likeCount}件`}
          className={postLikes.likedByMe ? 'touch-target inline-flex items-center gap-1 text-rose-600' : 'touch-target inline-flex items-center gap-1'}>
          <Heart size={16} fill={postLikes.likedByMe ? 'currentColor' : 'none'} />
          {postLikes.likeCount}
        </button>
        <button type="button" className="touch-target inline-flex items-center gap-1"
          aria-label={`コメント ${commentCount}件`}
          onClick={() => {
            const target = commentsRef.current;
            target?.focus({ preventScroll: true });
            target?.scrollIntoView({ block: 'center' });
          }}>
          <MessageCircle size={16} />{commentCount}
        </button>
      </ContentActions>
      <div className="border-t border-ink-100 pt-4">
        <h3 ref={commentsRef} tabIndex={-1} className="font-semibold text-ink-900 flex gap-2 items-center">
          <MessageCircle size={18}/> コメント
        </h3>
        {loading && <p className="text-sm text-ink-500 mt-3">読み込み中…</p>}
        {error && <p role="alert" className="text-sm text-red-600 mt-2">{error}</p>}
        {!loading && !error && roots.length === 0 && (
          <p className="text-sm text-ink-500 mt-3">まだコメントはありません。</p>
        )}
        {!loading && roots.map(renderComment)}
        {rootCursor && (
          <button type="button" className="text-sm text-teal-700 mt-3"
            onClick={() => void loadRoots(rootCursor)}>さらにコメントを表示</button>
        )}
      </div>
    </section>
  );
}
