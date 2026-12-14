// Offline cache. Bump VERSION whenever a file changes, so tablets pick up the new build.
const VERSION = "ww-3";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./js/vendor/matter.min.js", "./js/world.js", "./js/levels-extra.js", "./js/levels.js",
  "./js/game.js", "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Network first, so an update shows when online; the cache answers when offline.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
