import type { ScreenName } from '../types';

type Navigate = (screen: ScreenName, params?: Record<string, string>) => void;

export function backTo(navigate: Navigate, fallback: ScreenName, params?: Record<string, string>) {
  navigate(fallback, { ...params, intent: 'back' });
}

type Visit = {
  key: string;
  href: string;
  next?: string;
  choices: Record<string, unknown>;
};
type BrowserHistory = {
  currentEntry: { key: string; index: number } | null;
  entries(): { key: string }[];
};
type Arrival = { href: string; previousKey?: string };
const storageKey = 'sonolii:visits:v2';
const arrivalKey = 'sonolii:arrival:v2';
const ownerKey = 'sonolii:view-owner';
let viewOwner: string | undefined;
let visits: Visit[] | undefined;
let pending: Arrival | undefined;

function path() {
  return window.location.pathname + window.location.search;
}

// The native entry key survives router rewrites of history.state. Never use
// history.length or an arbitrary return URL as evidence of an in-app visit.
function browserHistory() {
  return (window as unknown as { navigation?: BrowserHistory }).navigation;
}

function loadVisits(): Visit[] {
  if (visits) return visits;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(storageKey) ?? '[]');
    if (Array.isArray(saved)) return visits = saved;
  } catch { /* Storage disabled: keep working in memory. */ }
  return visits = [];
}

function persist() {
  try { window.sessionStorage.setItem(storageKey, JSON.stringify(loadVisits())); }
  catch { /* In-memory history remains available. */ }
}

function currentKey(): string | undefined {
  const native = browserHistory()?.currentEntry;
  if (native) return native.key;
  const marker = window.history.state?.sonolii;
  if (marker?.href === path()) return marker.key;
}

function currentVisit() {
  const key = currentKey();
  if (!key) return;
  const list = loadVisits();
  let visit = list.find(item => item.key === key && item.href === path());
  if (!visit) {
    visit = { key, href: path(), choices: {} };
    list.push(visit);
    if (list.length > 50) list.shift();
  }
  return visit;
}

function predecessor() {
  const browser = browserHistory();
  const entry = browser?.currentEntry;
  const key = entry
    ? browser?.entries()[entry.index - 1]?.key
    : window.history.state?.sonolii?.previousKey;
  if (!key) return;
  return loadVisits().find(item => item.key === key && item.next === path());
}

// Older browsers lack navigation.entries(). Carry a single pending transition
// across document loads and put its source key on the destination.
export function cancelPending() {
  pending = undefined;
  try { window.sessionStorage.removeItem(arrivalKey); } catch {}
}

export function enterScreen() {
  if (browserHistory()?.currentEntry) return;
  if (!pending) {
    try { pending = JSON.parse(window.sessionStorage.getItem(arrivalKey) ?? 'null'); } catch {}
  }
  const href = path();
  const arrival = pending?.href === href ? pending : undefined;
  cancelPending();
  if (!arrival && currentKey()) return;
  const sonolii = { key: crypto.randomUUID(), href, previousKey: arrival?.previousKey };
  window.history.replaceState({ ...window.history.state, sonolii }, '');
}

export function transition(
  router: { push: (href: string) => void; replace: (href: string) => void; back: () => void },
  href: string,
  intent = 'push',
) {
  const previous = predecessor();
  const completing = intent === 'complete';
  if (previous && (intent === 'back' || (completing && previous.href.split('?')[0] === href))) {
    cancelPending();
    persist();
    router.back();
    return;
  }
  if (href === path()) return;
  const replace = intent === 'back' || completing;
  const source = replace ? previous : currentVisit();
  if (source) source.next = href;
  // Save before the router starts. The destination may mount in a new document.
  persist();
  if (!browserHistory()?.currentEntry) {
    pending = { href, previousKey: source?.key };
    try { window.sessionStorage.setItem(arrivalKey, JSON.stringify(pending)); } catch {}
  }
  if (replace) router.replace(href);
  else router.push(href);
}

export function readView<T>(name: string): T | undefined {
  if (typeof window === 'undefined') return;
  return currentVisit()?.choices[name] as T | undefined;
}

export function rememberView(name: string, value: unknown) {
  const visit = currentVisit();
  if (visit) visit.choices[name] = value;
}

export function clearViews() {
  visits = [];
  cancelPending();
  try { window.sessionStorage.removeItem(storageKey); } catch {}
}

export function syncViewOwner(userId: string | null) {
  const owner = userId ?? '';
  if (viewOwner === undefined) {
    try { viewOwner = window.sessionStorage.getItem(ownerKey) ?? undefined; }
    catch { /* Storage disabled: compare the in-memory account. */ }
  }
  if (viewOwner === owner) return;
  clearViews();
  viewOwner = owner;
  try { window.sessionStorage.setItem(ownerKey, owner); } catch {}
}
