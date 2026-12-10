const CACHE = "ps-v36";
const FLAGS = ["br", "de", "it", "ar", "fr", "es", "gb-eng", "nl", "pt", "jp", "ma", "mx", "sn", "uy", "hr", "co"].map((c) => `/flags/${c}.svg`);
const SHELL = ["/", "/manifest.webmanifest", "/favicon.ico", "/favicon-32.png", "/icon-192.png", "/icon-512.png", ...FLAGS];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  // pages: show the cached shell straight away and refresh it in the background (an update shows on the next visit)
  if (req.mode === "navigate") {
    e.respondWith(
      caches.match("/").then((hit) => {
        const net = fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put("/", copy)); return r; });
        return hit ? (net.catch(() => {}), hit) : net.catch(() => caches.match("/"));
      }),
    );
    return;
  }
  // everything else (hashed JS/CSS, icons): cache first
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return r;
    })),
  );
});
