const CACHE_NAME = "trip-pwa-3cbffcbf";
const PRECACHE_ASSETS = [
  "./manifest.webmanifest",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./guides/p-5.html",
  "./guides/p-15.html",
  "./guides/p-24.html",
  "./guides/p-14.html",
  "./guides/p-16.html",
  "./guides/p-17.html",
  "./guides/p-19.html",
  "./guides/p-20.html",
  "./guides/p-22.html",
  "./guides/p-25.html",
  "./guides/p-6.html"
];

async function fetchFresh(urlStr) {
  const u = new URL(urlStr, self.location.href);
  u.searchParams.set("_swv", CACHE_NAME);
  const resp = await fetch(new Request(u.href, { cache: "no-store" }));
  if (!resp || !resp.ok) {
    throw new Error("Precache fetch failed: " + urlStr + " (" + (resp ? resp.status : "no_resp") + ")");
  }
  return resp;
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const indexResp = await fetchFresh("./index.html");
    await cache.put(new URL("./index.html", self.location.href).href, indexResp.clone());
    await cache.put(new URL("./", self.location.href).href, indexResp.clone());
    await Promise.all(
      PRECACHE_ASSETS.map(async (asset) => {
        const resp = await fetchFresh(asset);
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
    event.respondWith(
      fetch(req).catch(() => new Response("", { status: 204, statusText: "Offline Cross-Origin Guard" }))
    );
    return;
  }

  if (reqUrl.pathname.endsWith("/version.json") || reqUrl.pathname.endsWith("/alarms.ics") || reqUrl.searchParams.has("_swv")) {
    event.respondWith(fetch(req, { cache: "no-store" }));
    return;
  }

  if (req.mode === "navigate" && reqUrl.searchParams.has("v")) {
    event.respondWith(
      fetch(req, { cache: "no-store" }).catch(() => caches.match("./index.html").then((fb) => fb || Response.error()))
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      if (req.mode === "navigate") {
        return caches.match("./index.html").then((fallback) => fallback || fetch(req));
      }
      return fetch(req).then((resp) => {
        if (resp && resp.ok && resp.type === "basic") {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return resp;
      });
    })
  );
});
