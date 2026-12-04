/* PHOENIX service worker.
 * - Static build assets and brand images: cache-first (they are content-hashed / immutable).
 * - Public marketing pages: network-first with a cached copy for offline viewing.
 * - Private areas (/admin, /sales, /portal, /account), APIs, receipts and every non-GET request
 *   are NEVER cached, so no customer or financial data is stored on the device.
 * - When a navigation fails offline, the /offline page is shown.
 */
const VERSION = "phoenix-v1";
const STATIC = `${VERSION}-static`;
const PAGES = `${VERSION}-pages`;
const OFFLINE_URL = "/offline";
const PUBLIC_PAGES = ["/", "/services", "/pricing", "/request", "/join"];
const PRIVATE = /^\/(admin|sales|portal|account|api|receipts|print|login|forgot|reset)(\/|$)/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC).then((c) => c.addAll([OFFLINE_URL, "/brand/phoenix-mark.svg", "/brand/icon-192.png"])).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
  // Called on logout: drop any cached pages.
  if (event.data === "CLEAR_PAGES") caches.delete(PAGES);
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.headers.has("next-action") || req.headers.get("rsc") === "1" || url.searchParams.has("_rsc")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/brand/")) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(STATIC).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
    return;
  }

  if (req.mode === "navigate") {
    const cacheable = !PRIVATE.test(url.pathname) && (PUBLIC_PAGES.includes(url.pathname) || url.pathname.startsWith("/services/"));
    event.respondWith(
      fetch(req).then((res) => {
        if (cacheable && res.ok && res.type === "basic") { const copy = res.clone(); caches.open(PAGES).then((c) => c.put(url.pathname, copy)); }
        return res;
      }).catch(async () => (cacheable && (await caches.match(url.pathname))) || (await caches.match(OFFLINE_URL)) || Response.error()),
    );
  }
});
