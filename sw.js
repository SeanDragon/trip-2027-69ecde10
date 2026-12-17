const CACHE_NAME = "trip-pwa-f2dab1ce";
const PRECACHE_ASSETS = [
  "./manifest.webmanifest",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./guides/shots/p-12-shot-1.jpg",
  "./guides/shots/p-13-shot-1.jpg",
  "./guides/shots/p-15-shot-1.jpg",
  "./guides/shots/p-18-shot-1.jpg",
  "./guides/shots/p-18-shot-2.jpg",
  "./guides/shots/p-5-shot-1.jpg",
  "./guides/shots/p-5-shot-2.jpg",
  "./guides/shots/p-5-shot-3.jpg",
  "./guides/shots/rail-12306-shot-1.jpg",
  "./guides/p-9.html",
  "./guides/videos/p-9-poster.jpg",
  "./guides/p-8.html",
  "./guides/videos/p-8-poster.jpg",
  "./guides/p-11.html",
  "./guides/videos/p-11-poster.jpg",
  "./guides/p-12.html",
  "./guides/videos/p-12-poster.jpg",
  "./guides/p-13.html",
  "./guides/videos/p-13-poster.jpg",
  "./guides/p-5.html",
  "./guides/videos/p-5-poster.jpg",
  "./guides/p-15.html",
  "./guides/videos/p-15-poster.jpg",
  "./guides/p-24.html",
  "./guides/videos/p-24-poster.jpg",
  "./guides/p-14.html",
  "./guides/videos/p-14-poster.jpg",
  "./guides/p-16.html",
  "./guides/videos/p-16-poster.jpg",
  "./guides/p-17.html",
  "./guides/videos/p-17-poster.jpg",
  "./guides/p-18.html",
  "./guides/videos/p-18-poster.jpg",
  "./guides/p-19.html",
  "./guides/videos/p-19-poster.jpg",
  "./guides/p-20.html",
  "./guides/videos/p-20-poster.jpg",
  "./guides/p-22.html",
  "./guides/videos/p-22-poster.jpg",
  "./guides/p-25.html",
  "./guides/videos/p-25-poster.jpg",
  "./guides/p-6.html",
  "./guides/videos/p-6-poster.jpg"
];

async function fetchFresh(urlStr, timeoutMs = 12000) {
  const u = new URL(urlStr, self.location.href);
  u.searchParams.set("_swv", CACHE_NAME);
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : 0;
  try {
    const opts = { cache: "no-store" };
    if (ctrl) opts.signal = ctrl.signal;
    const resp = await fetch(new Request(u.href, opts));
    if (!resp || !resp.ok) {
      throw new Error("Precache fetch failed: " + urlStr + " (" + (resp ? resp.status : "no_resp") + ")");
    }
    return resp;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const indexResp = await fetchFresh("./index.html", 12000);
    await cache.put(new URL("./index.html", self.location.href).href, indexResp.clone());
    await cache.put(new URL("./", self.location.href).href, indexResp.clone());
    await Promise.allSettled(
      PRECACHE_ASSETS.map(async (asset) => {
        const resp = await fetchFresh(asset, 8000);
        await cache.put(new URL(asset, self.location.href).href, resp);
      })
    );
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const reqUrl = new URL(req.url);

  if (reqUrl.origin !== self.location.origin) {
    return;
  }

  if (req.headers.has("range") || reqUrl.pathname.endsWith(".mp4")) {
    return;
  }

  if (reqUrl.pathname.endsWith("/version.json") || reqUrl.pathname.endsWith("/alarms.ics") || reqUrl.searchParams.has("_swv")) {
    event.respondWith(fetch(req, { cache: "no-store" }));
    return;
  }

  if (req.mode === "navigate" && reqUrl.searchParams.has("v")) {
    event.respondWith(
      fetch(req, { cache: "no-store" })
        .then(async (resp) => {
          if (resp && resp.ok && resp.type === "basic") {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(new URL("./index.html", self.location.href).href, resp.clone());
            await cache.put(new URL("./", self.location.href).href, resp.clone());
          }
          return resp;
        })
        .catch(() => caches.match("./index.html").then((fb) => fb || Response.error()))
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      if (req.mode === "navigate") {
        return fetch(req)
          .then((resp) => {
            if (resp && resp.status === 200 && resp.type === "basic") {
              const clone = resp.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
            }
            return resp;
          })
          .catch(() => caches.match("./index.html").then((fallback) => fallback || Response.error()));
      }
      return fetch(req).then((resp) => {
        if (resp && resp.status === 200 && resp.type === "basic") {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return resp;
      });
    })
  );
});
