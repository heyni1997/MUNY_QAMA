const CACHE_NAME = "munay-qama-v3"; // <-- Cambié a v3 para que tu navegador se actualice
const ASSETS = ["./", "./index.html", "./styles.css", "./script.js", "./manifest.json", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", (event) => { event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener("activate", (event) => { event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener("fetch", (event) => {
  if (event.request.url.includes("/api/")) return;
  event.respondWith(caches.match(event.request).then((cacheada) => cacheada || fetch(event.request)));
});