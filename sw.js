/* GYM offline cache: fresh app on online launch, cached app offline. */
var V = "gym-v8-workout";
var SCOPE = new URL(self.registration.scope);
var INDEX = new URL("index.html", SCOPE).href;
var ASSETS = ["index.html","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png"];
self.addEventListener("install", function(e){
  e.waitUntil(caches.open(V).then(function(c){
    return c.addAll(ASSETS.map(function(p){return new Request(new URL(p,SCOPE).href,{cache:"reload"});}));
  }).then(function(){return self.skipWaiting();}));
});
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){return /^gym-v\d+(?:-|$)/.test(k)&&k!==V;}).map(function(k){return caches.delete(k);}));
  }).then(function(){return self.clients.claim();}));
});
self.addEventListener("fetch", function(e){
  var req=e.request, url=new URL(req.url);
  if(req.method!=="GET"||url.origin!==SCOPE.origin||url.pathname.indexOf(SCOPE.pathname)!==0)return;
  var appNavigation=req.mode==="navigate"&&(url.pathname===SCOPE.pathname||url.pathname===new URL(INDEX).pathname);
  if(appNavigation){
    e.respondWith((async function(){
      var cache=await caches.open(V), abort=new AbortController(), timer=setTimeout(function(){abort.abort();},3500);
      try{
        var response=await fetch(req,{cache:"no-store",signal:abort.signal});
        if(!response.ok)throw new Error("Network response "+response.status);
        try{await cache.put(INDEX,response.clone());}catch(_){}
        return response;
      }catch(err){var offline=await cache.match(INDEX);if(offline)return offline;throw err;}
      finally{clearTimeout(timer);}
    })());
    return;
  }
  if(ASSETS.some(function(p){return url.href===new URL(p,SCOPE).href;})){
    e.respondWith(caches.open(V).then(function(c){return c.match(req).then(function(hit){return hit||fetch(req);});}));
  }
});
