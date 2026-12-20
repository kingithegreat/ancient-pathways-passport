const CACHE_NAME = "ap-passport-v3";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./sfx.js",
  "./stamps.js",
  "./certificate.js",
  "./app.js",
  "./data/passport_data.js",
  "./assets/world_map.jpg",
  "./assets/heroes/leila.png",
  "./assets/heroes/flappy.png",
  "./assets/heroes/flappy_fly.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((resp) => {
        if (resp && resp.status === 200 && resp.type === "basic") {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        }
        return resp;
      }).catch(() => cached);
    })
  );
});
