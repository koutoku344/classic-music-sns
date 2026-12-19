import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const load = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("notification actor and post actions are independent", () => {
  const source = load("features/sonolii/screens/Notifications.tsx");
  assert.ok(source.includes("navigate('userProfile', { id: item.actorId, from: 'notifications' })"));
  assert.ok(source.includes("{ id: item.targetPostId, from: 'notifications' }"));
  assert.ok(source.includes("{ id: item.id, from: 'notifications', unavailable: '1' }"));
  assert.ok(!source.includes(">投稿を見る</button>"));
  assert.ok(!source.includes(">プロフィールを見る</button>"));
  assert.ok(source.includes("event.stopPropagation(); void markRead(item);"));
});

test("notification-origin return routes are preserved", () => {
  assert.ok(load("features/sonolii/screens/PostDetail.tsx").includes("fromNotifications ? 'notifications'"));
  assert.ok(load("features/sonolii/screens/UserProfile.tsx").includes("fromNotifications ? 'notifications'"));
  assert.ok(load("app/_components/RouteScreen.tsx").includes('params?.from === "notifications"'));
});

test("deleted comment does not suppress accessible post navigation", () => {
  const backend = load("backend/src/notifications.ts");
  assert.ok(backend.includes("THEN p.id ELSE NULL END AS target_post_id"));
  assert.ok(!backend.includes("comment.deleted_at IS NULL"));
  assert.ok(backend.includes("owner_pr.visibility = 'public'"));
  assert.ok(backend.includes("owner_pr.visibility = 'followers'"));
  assert.ok(backend.includes("p.user_id = ${userId}::uuid"));
});

test("unavailable notifications have no repetitive detail warning", () => {
  const ui = load("features/sonolii/screens/Notifications.tsx");
  assert.ok(!ui.includes("現在、この通知の詳細は閲覧できません"));
  assert.match(ui, /const postNotice = \['post_like', 'post_comment', 'comment_like', 'comment_reply'\]\.includes\(item.type\)/);
  assert.match(ui, /postNotice && \([\s\S]*openPost\(item\)[\s\S]*<ChevronRight/);
  assert.match(ui, /onClick=\{\(\) => openProfile\(item\)\}/);
  assert.doesNotMatch(ui, /プロフィールを見る|対応済み|通知を押すと/);
});

test("unavailable post links show a safe generic placeholder", () => {
  const routes = load("app/_components/RouteScreen.tsx");
  const detail = load("features/sonolii/screens/PostDetail.tsx");
  assert.ok(routes.includes('query.set("unavailable", "1")'));
  assert.ok(detail.includes("この投稿は閲覧できません。"));
  assert.ok(detail.includes("query.get('unavailable') === '1'"));
});

test("follow request controls use authorized decision endpoint", () => {
  const notifications = load("features/sonolii/screens/Notifications.tsx");
  const api = load("features/sonolii/lib/notificationApi.ts");
  assert.ok(notifications.includes("item.pendingFollowId"));
  assert.ok(notifications.includes("decideFollowRequest(item.pendingFollowId"));
  assert.ok(api.includes("/me/follow-requests/"));
});
