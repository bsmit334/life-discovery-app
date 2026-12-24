// Work a page sets off but shouldn't wait for.
import { after } from "next/server";

/**
 * Runs `work` once the page has been sent, so it doesn't compete with it, and keeps the server from being paused until
 * it's done. Never wait for this inside a page: it only starts when the page is over. Problems are left to `work`.
 */
export function afterPage(work: () => Promise<unknown>): void {
  const run = () => work().then(() => {}, () => {});
  try { after(run); } catch { void run(); } // not inside a page (a test, or start-up)
}
