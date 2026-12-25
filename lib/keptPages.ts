/**
 * Pages kept in the browser for a few minutes after a visit, so going back to one is instant. Each exports
 * `unstable_dynamicStaleTime` (Next needs it written in the page itself; tests/keptPages.test.ts checks this list).
 * Never messages, notifications or a plan with friends: those must be up to the second.
 */
export const KEPT = [
  "/home", "/reels", "/discover", "/board", "/map",
  "/events", "/weekend", "/food", "/travel", "/gym", "/style", "/music", "/careers", "/hustles", "/skills", "/guide", "/leagues",
];
export const isKept = (path: string) => KEPT.includes(path);
