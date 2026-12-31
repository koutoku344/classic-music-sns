"use client";

import { useRouter } from "next/navigation";
import { cancelPending, enterScreen, syncViewOwner, transition } from "@/features/sonolii/lib/navigation";
import { useEffect, useLayoutEffect, useState } from "react";
import { useAuth } from "@clerk/react";
import { getUnreadNotificationCount } from "@/features/sonolii/lib/notificationApi";
import type { ScreenName } from "@/features/sonolii/types";
import { getUnreadMessages, messagesReadEvent } from "@/features/sonolii/lib/messageApi";
import Header from "@/features/sonolii/components/Header";
import BottomNav from "@/features/sonolii/components/BottomNav";
import Landing from "@/features/sonolii/screens/Landing";
import Auth from "@/features/sonolii/screens/Auth";
import Community from "@/features/sonolii/screens/Community";
import PostDetail from "@/features/sonolii/screens/PostDetail";
import CreatePost from "@/features/sonolii/screens/CreatePost";
import Practice from "@/features/sonolii/screens/Practice";
import PracticeDetail from "@/features/sonolii/screens/PracticeDetail";
import CreatePractice from "@/features/sonolii/screens/CreatePractice";
import Recording from "@/features/sonolii/screens/Recording";
import MediaManager from "@/features/sonolii/screens/MediaManager";
import RecruitmentDetail from "@/features/sonolii/screens/RecruitmentDetail";
import CreateRecruitment from "@/features/sonolii/screens/CreateRecruitment";
import Search from "@/features/sonolii/screens/Search";
import Messages from "@/features/sonolii/screens/Messages";
import Notifications from "@/features/sonolii/screens/Notifications";
import Conversation from "@/features/sonolii/screens/Conversation";
import UserProfile from "@/features/sonolii/screens/UserProfile";
import FollowList from "@/features/sonolii/screens/FollowList";
import MyPage from "@/features/sonolii/screens/MyPage";
import Repertoire from "@/features/sonolii/screens/Repertoire";
import Subscription from "@/features/sonolii/screens/Subscription";
import Settings from "@/features/sonolii/screens/Settings";
import AccountDeletion from "@/features/sonolii/screens/AccountDeletion";
import AccountSettings from "@/features/sonolii/screens/AccountSettings";
import Terms from "@/features/sonolii/screens/Terms";
import Privacy from "@/features/sonolii/screens/Privacy";
import Help from "@/features/sonolii/screens/Help";
import Support from "@/features/sonolii/screens/Support";

const routeMap: Partial<Record<ScreenName, string>> = {
  landing: "/",
  auth: "/auth",
  community: "/posts",
  createPost: "/posts/new",
  practice: "/practice",
  createPractice: "/practice/new",
  recording: "/record",
  mediaManager: "/settings/media",
  createRecruitment: "/recruitments/new",
  search: "/search",
  messages: "/messages",
  notifications: "/notifications",
  myPage: "/my-page",
  followers: "/my-page/followers",
  following: "/my-page/following",
  repertoire: "/my-page/repertoire",
  subscription: "/my-page/subscription",
  settings: "/settings",
  accountSettings: "/settings/account",
  accountDeletion: "/settings/account-deletion",
  terms: "/terms",
  privacy: "/privacy",
  help: "/help",
  support: "/support",
  performanceHistory: "/my-page",
};

type RouteScreenProps = {
  screen: ScreenName;
  id?: string;
};

export default function RouteScreen({ screen, id = "" }: RouteScreenProps) {
  const router = useRouter();
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let active = true;
    const refresh = () => {
      void getUnreadNotificationCount(getToken)
        .then(value => { if (active) setUnreadNotifications(value); })
        .catch(() => { if (active) setUnreadNotifications(0); });
    };
    window.addEventListener("sonolii:notification-read", refresh);
    return () => {
      active = false;
      window.removeEventListener("sonolii:notification-read", refresh);
    };
  }, [isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      setUnreadNotifications(0);
      return;
    }
    let active = true;
    void getUnreadNotificationCount(getToken)
      .then(value => { if (active) setUnreadNotifications(value); })
      .catch(() => { if (active) setUnreadNotifications(0); });
    return () => { active = false; };
  }, [isLoaded, isSignedIn, getToken, screen]);

  const [unread, setUnread] = useState<{ userId: string; count: number }>();
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) {
      setUnread(undefined);
      return;
    }
    let active = true;
    let request = 0;
    const refresh = () => {
      if (document.visibilityState === 'hidden') return;
      const current = ++request;
      const update = (count: number) => {
        if (active && current === request) setUnread({ userId, count });
      };
      void getUnreadMessages(getToken).then(update, () => update(0));
    };
    refresh();
    window.addEventListener(messagesReadEvent, refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const interval = window.setInterval(refresh, 30_000);
    return () => {
      active = false;
      window.removeEventListener(messagesReadEvent, refresh);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(interval);
    };
  }, [isLoaded, isSignedIn, userId, getToken, screen]);

  useLayoutEffect(() => {
    enterScreen();
    window.addEventListener("popstate", cancelPending);
    return () => window.removeEventListener("popstate", cancelPending);
  }, [screen, id]);

  useLayoutEffect(() => {
    if (isLoaded) syncViewOwner(userId ?? null);
  }, [isLoaded, userId]);

  useEffect(() => {
    if (!isSignedIn) return;
    const verifyRestoredPage = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", verifyRestoredPage);
    return () => window.removeEventListener("pageshow", verifyRestoredPage);
  }, [isSignedIn]);

  const navigate = (next: ScreenName, params?: Record<string, string>) => {
    const targetId = params?.id ?? "";
    let href = routeMap[next] ?? "/posts";
    if (next === "postDetail") {
      href = `/posts/${targetId}`;
      const query = new URLSearchParams();
      if (params?.from === "my-page" || params?.from === "notifications") query.set("from", params.from);
      if (params?.unavailable === "1" && params?.from === "notifications") query.set("unavailable", "1");
      if (params?.commentAt && /^\d+$/.test(params.commentAt)) {
        query.set("commentAt", params.commentAt);
      }
      const queryString = query.toString();
      if (queryString) href += `?${queryString}`;
    }
    if (next === "editPost") href = `/posts/${targetId}/edit`;
    if (next === "practiceDetail") href = `/practice/${targetId}`;
    if (next === "createPractice" && targetId) {
      href = `/practice/${targetId}/edit`;
    }
    if (next === "createPractice" && params?.audioMediaId && !targetId) {
      href = `/practice/new?audioMediaId=${encodeURIComponent(params.audioMediaId)}`;
    }
    if (next === "createPost" && params?.audioMediaId) {
      href = `/posts/new?audioMediaId=${encodeURIComponent(params.audioMediaId)}`;
    }
    if (next === "recruitmentDetail") href = `/recruitments/${targetId}`;
    if (next === "support" && targetId) href = `/support/${encodeURIComponent(targetId)}`;
    if (next === "conversation") href = `/messages/${targetId}`;
    if (next === "userProfile") {
      href = `/users/${targetId}`;
      if (params?.from === "notifications") href += "?from=notifications";
    }
    transition(router, href, screen === "auth" ? "complete" : params?.intent);
  };

  if (screen === "landing") return <Landing navigate={navigate} />;
  if (screen === "auth") return <Auth navigate={navigate} />;

  const unreadMessages = isSignedIn && unread && unread.userId === userId ? unread.count : 0;

  let content: React.ReactNode;
  switch (screen) {
    case "community": content = <Community navigate={navigate} />; break;
    case "postDetail": content = <PostDetail postId={id} navigate={navigate} />; break;
    case "createPost": content = <CreatePost navigate={navigate} />; break;
    case "editPost": content = <CreatePost navigate={navigate} editId={id} />; break;
    case "practice": content = <Practice navigate={navigate} />; break;
    case "practiceDetail": content = <PracticeDetail recordId={id} navigate={navigate} />; break;
    case "createPractice": content = <CreatePractice editId={id || undefined} navigate={navigate} />; break;
    case "recording": content = <Recording navigate={navigate} />; break;
    case "mediaManager": content = <MediaManager navigate={navigate} />; break;
    case "recruitmentDetail": content = <RecruitmentDetail recruitmentId={id} navigate={navigate} />; break;
    case "createRecruitment": content = <CreateRecruitment navigate={navigate} />; break;
    case "search": content = <Search navigate={navigate} />; break;
    case "messages": content = <Messages navigate={navigate} />; break;
    case "notifications": content = <Notifications navigate={navigate} />; break;
    case "conversation": content = <Conversation conversationId={id} navigate={navigate} />; break;
    case "userProfile": content = <UserProfile userId={id} navigate={navigate} />; break;
    case "myPage": content = <MyPage navigate={navigate} />; break;
    case "followers":
    case "following": content = <FollowList kind={screen} navigate={navigate} />; break;
    case "repertoire": content = <Repertoire navigate={navigate} />; break;
    case "subscription": content = <Subscription navigate={navigate} />; break;
    case "settings": content = <Settings navigate={navigate} />; break;
    case "accountDeletion": content = <AccountDeletion key={userId} navigate={navigate} />; break;
    case "accountSettings": content = <AccountSettings navigate={navigate} />; break;
    case "terms": content = <Terms navigate={navigate} />; break;
    case "privacy": content = <Privacy navigate={navigate} />; break;
    case "help": content = <Help navigate={navigate} />; break;
    case "support": content = <Support key={id} navigate={navigate} threadId={id || undefined} />; break;
    default: content = <Community navigate={navigate} />;
  }

  return (
    <div className="min-h-screen bg-ink-50 pb-20 md:pb-0">
      <Header current={screen} navigate={navigate} unreadNotifications={unreadNotifications} unreadMessages={unreadMessages} />
      <main key={screen + ":" + id + ":" + (userId ?? (isLoaded ? "guest" : "loading"))}>{content}</main>
      <BottomNav current={screen} navigate={navigate} />
    </div>
  );
}
