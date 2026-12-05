// Ignite Lab service worker: just enough to open the app offline.
//
// v1 cached every same-origin response forever, under a name that never
// changed: the cache grew with each deploy and kept error pages too.
// Now:
//  - page loads: network first; the last good index.html is kept as the
//    offline fallback.
//  - /assets/*: Vite's hashed, never-changing files; cache first, at most
//    MAX_ASSETS of them, oldest dropped.
//  - everything else (API calls, other sites): untouched.
// Bump VERSION to clear every cache on the next visit.

const VERSION = "v2";
const PAGE_CACHE = `ignite-lab-pages-${VERSION}`;
const ASSET_CACHE = `ignite-lab-assets-${VERSION}`;
const MAX_ASSETS = 80;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(PAGE_CACHE).then((cache) => cache.addAll(["/index.html", "/manifest.json"]))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  const keep = new Set([PAGE_CACHE, ASSET_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(PAGE_CACHE).then((c) => c.put("/index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("/index.html").then((r) => r || new Response("Offline", { status: 503 })))
    );
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok && res.type === "basic") {
              const copy = res.clone();
              caches
                .open(ASSET_CACHE)
                .then((c) => c.put(req, copy))
                .then(() => trim(ASSET_CACHE, MAX_ASSETS));
            }
            return res;
          })
      )
    );
  }
});
