import type { ScreenName } from '../types';

type Navigate = (screen: ScreenName, params?: Record<string, string>) => void;

export function backTo(navigate: Navigate, fallback: ScreenName, params?: Record<string, string>) {
  navigate(fallback, { ...params, intent: 'back' });
}

// Only a confirmed in-app push establishes a predecessor. Never infer one from
// history.length or send the browser to a URL supplied by a query parameter.
type Entry = { key: string; href: string; previous: string | null };
let pending: Entry | undefined;
const views = new Map<string, Map<string, unknown>>();

function path() {
  return window.location.pathname + window.location.search;
}

function current(): Entry | undefined {
  if (typeof window === 'undefined') return;
  const entry = window.history.state?.sonolii;
  if (entry?.href === path()) return entry;
}

export function cancelPending() {
  pending = undefined;
}

export function enterScreen() {
  const href = path();
  const arrival = pending?.href === href ? pending : undefined;
  cancelPending();
  if (!arrival && current()) return;
  const entry = arrival ?? { key: crypto.randomUUID(), href, previous: null };
  window.history.replaceState({ ...window.history.state, sonolii: entry }, '');
}

export function transition(
  router: { push: (href: string) => void; replace: (href: string) => void; back: () => void },
  href: string,
  intent = 'push',
) {
  const previous = current()?.previous ?? null;
  const returning = intent === 'back';
  const completing = intent === 'complete';
  // After editing, reuse the original detail (including its origin query).
  if (previous && (returning || (completing && previous.split('?')[0] === href))) {
    cancelPending();
    router.back();
    return;
  }
  if (href === path()) return;
  const replace = returning || completing;
  pending = { key: crypto.randomUUID(), href, previous: replace ? previous : path() };
  if (replace) router.replace(href);
  else router.push(href);
}

// Keep UI choices in this tab's memory only. A fresh visit to the same URL
// gets a different key. Never cache API responses, recording blobs or drafts.
export function readView<T>(name: string): T | undefined {
  const entry = current();
  return entry ? views.get(entry.key)?.get(name) as T | undefined : undefined;
}

export function rememberView(name: string, value: unknown) {
  const entry = current();
  if (!entry) return;
  let view = views.get(entry.key);
  if (!view) {
    view = new Map();
    views.set(entry.key, view);
    if (views.size > 50) views.delete(views.keys().next().value!);
  }
  view.set(name, value);
}

export function clearViews() {
  views.clear();
}
