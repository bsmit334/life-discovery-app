// Lively service worker. It only steps in when a page can't load because the phone is offline,
// and shows a friendly offline screen instead of the browser's error. Everything else goes
// straight to the network, so new versions of the site show up as soon as they are deployed.
const CACHE = "lively-offline-v1";
const OFFLINE = "/offline.html";
const ASSETS = [OFFLINE, "/brand/lively-logo.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.mode !== "navigate") {
    if (req.method === "GET" && new URL(req.url).pathname === "/brand/lively-logo.png") {
      event.respondWith(fetch(req).catch(() => caches.match(req)));
    }
    return;
  }
  event.respondWith((async () => {
    try {
      const preloaded = await event.preloadResponse;
      if (preloaded) return preloaded;
      return await fetch(req);
    } catch {
      return (await caches.match(OFFLINE)) || Response.error();
    }
  })());
});

// Phone alerts, only for people who turned them on in Settings. iPhones cancel alerts for apps that
// receive one without showing it, so every push shows something.
self.addEventListener("push", (event) => {
  let m = {};
  try { m = event.data.json(); } catch {}
  // How many messages are unread, on the app's icon. Its own promise, so a phone that can't show it still gets the alert.
  if (typeof m.unread === "number" && "setAppBadge" in self.navigator) {
    event.waitUntil((m.unread ? self.navigator.setAppBadge(m.unread) : self.navigator.clearAppBadge()).catch(() => {}));
  }
  event.waitUntil(self.registration.showNotification(m.title || "Lively", {
    body: m.body || "",
    icon: "/apple-icon.png",
    badge: "/brand/lively-mark.png",
    ...(m.tag ? { tag: m.tag, renotify: !m.silent } : {}),
    ...(m.silent ? { silent: true } : {}),
    data: { url: m.url || "/notifications" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  let url = new URL("/notifications", self.location.origin);
  try {
    const wanted = new URL(event.notification.data.url, self.location.origin);
    if (wanted.origin === self.location.origin) url = wanted;
  } catch {}
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window" });
    if (open) {
      try {
        await open.focus();
        if (await open.navigate(url.href)) return;
      } catch {}
    }
    await self.clients.openWindow(url.href);
  })());
});
