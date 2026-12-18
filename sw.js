/* AURORA by Vincitore: makes repeat visits instant.
   The page itself always comes from the network (so changes show at once, the device copy is only
   used offline). Pictures, fonts and scripts come from the device straight away and are refreshed
   in the background. Videos are left to the browser. */
const CACHE = "aurora-" + (new URL(location.href).searchParams.get("b") || "1");

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("aurora-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.headers.has("range") || /\.(mp4|webm)$/i.test(url.pathname)) return;

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => {
    const net = fetch(req).then(res => {
      if (res.ok && res.type === "basic") c.put(req, res.clone());
      return res;
    }).catch(() => hit);
    return hit || net;
  })));
});
