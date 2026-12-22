/* Service Worker：离线缓存（更新题库或页面后请修改 VERSION） */
const VERSION = "dgz-v1.3.0";
const ASSETS = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/app.js",
  "./data/bank-core.js",
  "./data/bank-1.js",
  "./data/bank-2.js",
  "./data/bank-3.js",
  "./data/jiancai-core.js",
  "./data/jiancai-1.js",
  "./data/jiancai-2.js",
  "./data/jiancai-3.js",
  "./data/jiancai-4.js",
  "./data/jiancai-knowledge.js",
  "./data/guixiu-core.js",
  "./data/guixiu-1.js",
  "./data/guixiu-2.js",
  "./data/guixiu-3.js",
  "./data/guixiu-knowledge.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 页面导航：网络优先，失败回退到缓存的 index.html
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put("./index.html", copy));
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // 静态资源：缓存优先
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});