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
