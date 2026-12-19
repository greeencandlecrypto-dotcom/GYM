/* GYM loads the installed app first; updates download in the background. */
var V = "gym-v10-offline";
var SCOPE = new URL(self.registration.scope);
var INDEX = new URL("index.html", SCOPE);
var ASSETS = ["manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"].map(function (path) {
  return new URL(path, SCOPE).href;
});

self.addEventListener("install", function (event) {
  event.waitUntil((async function () {
    var cache = await caches.open(V);
    var shell = await fetch(INDEX.href, {cache: "reload", redirect: "error"});
    if (!shell.ok || !/^text\/html\b/i.test(shell.headers.get("content-type") || "")) {
      throw new Error("Cannot prepare GYM for offline use");
    }
    await cache.put(INDEX.href, shell);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.filter(function (key) {
      return /^gym-v\d+(?:-|$)/.test(key) && key !== V;
    }).map(function (key) { return caches.delete(key); }));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", function (event) {
  var req = event.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== SCOPE.origin) return;
  if (req.mode === "navigate" && (url.pathname === SCOPE.pathname || url.pathname === INDEX.pathname)) {
    event.respondWith((async function () {
      var cache = await caches.open(V);
      // A stalled connection must not delay an already installed app.
      var cached = await cache.match(INDEX.href);
      if (cached) return cached;
      var response = await fetch(INDEX.href, {cache: "no-store", redirect: "error"});
      if (response.ok && /^text\/html\b/i.test(response.headers.get("content-type") || "")) {
        try { await cache.put(INDEX.href, response.clone()); } catch (_) {}
      }
      return response;
    })());
  } else if (ASSETS.indexOf(url.href) !== -1) {
    event.respondWith((async function () {
      var cache = await caches.open(V);
      var hit = await cache.match(url.href);
      if (hit) return hit;
      var response = await fetch(req);
      if (response.ok && !response.redirected) {
        try { await cache.put(url.href, response.clone()); } catch (_) {}
      }
      return response;
    })());
  }
});
