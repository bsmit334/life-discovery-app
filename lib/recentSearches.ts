// What someone searched for lately. Kept only in their own browser, never sent to Lively, and each account on a
// shared device has its own list (PERSONAL in components/accounts.ts).
export interface RecentSearch { label: string; href: string; icon: string }
export const RECENT_KEY = "lively-recent-searches";
const MAX = 6;

export function withRecent(list: RecentSearch[], r: RecentSearch): RecentSearch[] {
  return [r, ...list.filter((x) => x.href !== r.href && x.label.toLowerCase() !== r.label.toLowerCase())].slice(0, MAX);
}
/** Reads what the browser kept. Anything that isn't a link inside Lively is dropped. */
export function readRecent(text: string | null): RecentSearch[] {
  try {
    const v: unknown = JSON.parse(text ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is RecentSearch => !!x && typeof x.label === "string" && typeof x.icon === "string" && typeof x.href === "string" && /^\/(?![/\\])/.test(x.href)).slice(0, MAX) : [];
  } catch { return []; }
}
export function recentSearches(): RecentSearch[] {
  try { return readRecent(localStorage.getItem(RECENT_KEY)); } catch { return []; }
}
export function rememberSearch(r: RecentSearch) {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(withRecent(recentSearches(), { ...r, label: r.label.slice(0, 100) }))); } catch { /* private browsing */ }
}
export function forgetSearches() {
  try { localStorage.removeItem(RECENT_KEY); } catch { /* fine */ }
}
