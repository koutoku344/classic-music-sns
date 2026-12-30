import LoadError from '../components/LoadError';
import { userMessage } from '../lib/userMessage';
import ProfileImage from '../components/ProfileImage';
import type { ScreenName } from '../types';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import { Bell, Heart, MessageCircle, UserPlus, Check, RefreshCw, ChevronRight } from 'lucide-react';
import {
  listNotifications, getUnreadNotificationCount, markNotificationRead,
  markAllNotificationsRead, decideFollowRequest, type NotificationRow, type NotificationType,
} from '../lib/notificationApi';

const labels: Record<NotificationType, string> = {
  post_like: 'があなたの投稿にいいねしました',
  post_comment: 'があなたの投稿にコメントしました',
  comment_reply: 'があなたのコメントに返信しました',
  comment_like: 'があなたのコメントにいいねしました',
  follow: 'があなたをフォローしました',
  follow_request: 'からフォロー申請が届きました',
  follow_accepted: 'があなたのフォロー申請を承認しました',
  recruitment_application: 'があなたの募集に応募しました',
  recruitment_accepted: 'があなたの応募を承認しました',
  recruitment_rejected: 'があなたの応募を却下しました',
  direct_message: 'からメッセージが届きました',
  support_reply: 'お問い合わせにSonolii運営から返信がありました',
};

function NoticeIcon({ type }: { type: string }) {
  if (type === 'post_like' || type === 'comment_like') return <Heart size={18} className="text-burgundy-500" />;
  if (type === 'post_comment' || type === 'comment_reply') return <MessageCircle size={18} className="text-teal-600" />;
  return <UserPlus size={18} className="text-ink-500" />;
}

export default function Notifications({ navigate }: {
  navigate: (screen: ScreenName, params?: Record<string, string>) => void;
}) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [decisionBusyId, setDecisionBusyId] = useState<string | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);
  const [allBusy, setAllBusy] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!isSignedIn) return;
    setLoading(true);
    setError('');
    try {
      const [page, unreadCount] = await Promise.all([
        listNotifications(getToken),
        getUnreadNotificationCount(getToken),
      ]);
      setItems(page.notifications);
      setCursor(page.nextCursor);
      setUnread(unreadCount);
    } catch (e) {
      setError(userMessage(e, '通知を取得できませんでした。'));
    } finally {
      setLoading(false);
    }
  }, [getToken, isSignedIn]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setItems([]);
      setCursor(null);
      setUnread(0);
      setLoading(false);
      return;
    }
    void reload();
  }, [isLoaded, isSignedIn, reload]);

  const markRead = async (item: NotificationRow) => {
    if (item.readAt || busyId || allBusy) return;
    setBusyId(item.id);
    setError('');
    try {
      await markNotificationRead(item.id, getToken);
      const at = new Date().toISOString();
      setItems(existing => existing.map(n => n.id === item.id ? { ...n, readAt: at } : n));
      setUnread(await getUnreadNotificationCount(getToken));
      window.dispatchEvent(new Event('sonolii:notification-read'));
    } catch (e) {
      setError(userMessage(e, '既読にできませんでした。'));
      await reload();
    } finally {
      setBusyId(null);
    }
  };

  const markAllRead = async () => {
    if (!unread || allBusy || busyId) return;
    if (!window.confirm('すべての未読通知を既読にしますか？')) return;
    setAllBusy(true);
    setError('');
    try {
      await markAllNotificationsRead(getToken);
      await reload();
      window.dispatchEvent(new Event('sonolii:notification-read'));
    } catch (e) {
      setError(userMessage(e, '一括既読にできませんでした。'));
    } finally {
      setAllBusy(false);
    }
  };

  const loadMore = async () => {
    if (!cursor || moreBusy) return;
    setMoreBusy(true);
    setError('');
    try {
      const page = await listNotifications(getToken, cursor);
      setItems(existing => [...existing, ...page.notifications.filter(n => !existing.some(x => x.id === n.id))]);
      setCursor(page.nextCursor);
    } catch (e) {
      setError(userMessage(e, '追加の通知を取得できませんでした。'));
    } finally {
      setMoreBusy(false);
    }
  };

  const decide = async (item: NotificationRow, decision: 'accept' | 'reject') => {
    if (!item.pendingFollowId || decisionBusyId) return;
    setDecisionBusyId(item.id);
    setError('');
    try {
      await decideFollowRequest(item.pendingFollowId, decision, getToken);
      setItems(existing => existing.map(row =>
        row.id === item.id ? { ...row, pendingFollowId: null } : row
      ));
    } catch (e) {
      setError(userMessage(e, 'フォロー申請の処理に失敗しました。'));
      await reload();
    } finally {
      setDecisionBusyId(null);
    }
  };

  function openProfile(item: NotificationRow) {
    if (item.actorId) navigate('userProfile', { id: item.actorId, from: 'notifications' });
  }

  function openPost(item: NotificationRow) {
    navigate('postDetail', item.targetPostId
      ? { id: item.targetPostId, from: 'notifications' }
      : { id: item.id, from: 'notifications', unavailable: '1' });
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <h1 className="sr-only">通知</h1>
          {isSignedIn && !loading && !error && <p className="text-sm text-ink-500 mt-1">未読 {unread}件</p>}
        </div>
        {isSignedIn && (
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void reload()} disabled={loading}
              aria-label="通知を更新" className="p-2 rounded-lg border border-ink-200 disabled:opacity-50">
              <RefreshCw size={16} />
            </button>
            <button type="button" onClick={() => void markAllRead()}
              disabled={loading || allBusy || !!busyId || unread === 0}
              className="toolbar-submit rounded-xl bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50">
              全て既読
            </button>
          </div>
        )}
      </div>

      {!isLoaded || loading ? <p className="text-ink-500 text-sm">通知を読み込み中…</p> : null}
      {isLoaded && !isSignedIn && <p className="text-ink-500 text-sm">通知を見るにはログインしてください。</p>}
      {error && <LoadError message={error} retry={() => void reload()} />}

      {isSignedIn && !loading && (
        <>
          <div className="community-entry divide-y divide-ink-100">
            {items.map(item => {
              const postNotice = ['post_like', 'post_comment', 'comment_like', 'comment_reply'].includes(item.type);
              const name = (item.actorName || 'ユーザー') + 'さん';
              const message = labels[item.type];
              const { recruitmentId, conversationId, supportThreadId } = item;
              return (
                <div key={item.id} className={`flex items-start gap-2 py-4 px-1 sm:px-3 ${!item.readAt ? 'bg-teal-50/40' : ''}`}>
                  <div className="shrink-0 pt-1"><NoticeIcon type={item.type} /></div>
                  <div className="flex-1 min-w-0 text-sm text-ink-800">
                    {item.type === 'support_reply' ? (
                      supportThreadId ? <button type="button" className="text-left text-teal-700 hover:underline"
                        onClick={() => {
                          void markRead(item);
                          navigate('support', { id: supportThreadId });
                        }}>{message}</button> : message
                    ) : <>
                    {item.actorId ? (
                      <button type="button" onClick={() => openProfile(item)}
                        className="max-w-full align-middle font-semibold text-teal-700 hover:underline">
                        <span className="mr-2"><ProfileImage userId={item.actorId} size={24} /></span>{name}
                      </button>
                    ) : name}
                    {item.type === 'direct_message' && conversationId ? (
                      <button type="button" className="text-left hover:underline"
                        onClick={() => navigate('conversation', { id: conversationId })}>{message}</button>
                    ) : item.type.startsWith('recruitment_') && recruitmentId ? (
                      <button type="button" className="text-left hover:underline"
                        onClick={() => navigate('recruitmentDetail', { id: recruitmentId, from: 'notifications' })}>{message}</button>
                    ) : message}
                    </>}
                    <time className="block mt-1 text-xs text-ink-400" dateTime={item.createdAt}>
                      {new Date(item.createdAt).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' })}
                    </time>
                    {item.type === 'follow_request' && item.pendingFollowId && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        <button type="button" disabled={!!decisionBusyId} onClick={() => void decide(item, 'reject')}
                          className="px-3 py-1.5 text-xs rounded-lg border border-ink-200 disabled:opacity-50">却下</button>
                        <button type="button" disabled={!!decisionBusyId} onClick={() => void decide(item, 'accept')}
                          className="px-3 py-1.5 text-xs rounded-lg bg-teal-700 text-white disabled:opacity-50">承認</button>
                      </div>
                    )}
                  </div>
                  {!item.readAt && (
                    <button type="button"
                      onClick={event => { event.stopPropagation(); void markRead(item); }}
                      onKeyDown={event => event.stopPropagation()}
                      disabled={!!busyId || allBusy}
                      className="flex items-center gap-1 text-xs text-teal-700 hover:underline disabled:opacity-50"
                      aria-label="この通知を既読にする">
                      <Check size={15} /> 既読
                    </button>
                  )}
                  {postNotice && (
                    <button type="button" onClick={() => openPost(item)} aria-label={name + 'の通知の対象投稿を開く'}
                      className="shrink-0 p-2 text-ink-400 hover:text-teal-700">
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
            {!error && items.length === 0 && (
              <div className="text-center py-16">
                <Bell size={32} className="mx-auto text-ink-300 mb-2" />
                <p className="text-ink-400 text-sm">通知はありません</p>
              </div>
            )}
          </div>
          {cursor && (
            <button type="button" onClick={() => void loadMore()} disabled={moreBusy}
              className="block mx-auto mt-5 px-5 py-2 rounded-xl border border-ink-200 bg-white text-sm disabled:opacity-50">
              {moreBusy ? '読み込み中…' : 'もっと見る'}
            </button>
          )}
        </>
      )}
    </div>
  );
}
