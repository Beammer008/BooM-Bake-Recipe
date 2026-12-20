/* REBEL BAKER 10.5.22 offline application shell */
const CACHE_NAME = "rebel-baker-shell-10.5.22-structural1";
const LEGACY_CACHES = new Set(["bakery-studio-v10-3-27"]);
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=10.5.22",
  "./app.js?v=10.5.22-structural1",
  "./smart-import-fixes.js?v=10.5.22",
  "./smart-import-intelligence.js?v=10.5.22",
  "./smart-import-pipeline.js?v=10.5.22-structural1",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS)));
  self.skipWaiting();
});
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => LEGACY_CACHES.has(key) || (key.startsWith("rebel-baker-shell-") && key !== CACHE_NAME))
        .map(key => caches.delete(key))
    )).then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        return response;
      }
      return caches.open(CACHE_NAME).then(cache => cache.match(request)).then(cached => cached || response);
    }).catch(() => caches.open(CACHE_NAME).then(async cache => {
      const cached = await cache.match(request);
      if (cached) return cached;
      if (request.mode === "navigate") {
        const shell = await cache.match("./index.html");
        if (shell) return shell;
      }
      return Response.error();
    }))
  );
});
