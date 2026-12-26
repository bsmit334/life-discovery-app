"use client";
// The number on Lively's icon, on the Home Screen or in the dock. While the app is closed, public/sw.js sets it from
// each phone alert. Phones and browsers that can't show one ignore all of this.

/** Show how many messages are unread, and take away alerts for chats that have been read since. `waiting`: chats with something unread. */
export function showOnIcon(unread: number, waiting: string[]) {
  if ("setAppBadge" in navigator) (unread ? navigator.setAppBadge(unread) : navigator.clearAppBadge()).catch(() => {});
  void (async () => {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      for (const n of (await reg?.getNotifications()) ?? []) {
        if (n.tag.startsWith("chat:") && !waiting.includes(n.tag.slice(5))) n.close();
      }
    } catch { /* fine */ }
  })();
}
