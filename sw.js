const CACHE='atlas-iran-v17';
const TILE_HOSTS=['tile.openstreetmap.org','basemaps.cartocdn.com','server.arcgisonline.com'];
const isTile=url=>{try{return TILE_HOSTS.includes(new URL(url).hostname)}catch{return false}};
const FILES=['./','./index.html','./manifest.webmanifest','./icon.svg'];
let offlineTiles=true;
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('atlas-iran-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{
 if(e.data?.type==='SKIP_WAITING')self.skipWaiting();
 if(e.data?.type==='ATLAS_OFFLINE_PIN')offlineTiles=true;
 if(e.data?.type==='ATLAS_CACHE_VISIBLE_TILES'&&Array.isArray(e.data.urls)){
  const urls=[...new Set(e.data.urls.filter(isTile))].slice(0,100);
  const port=e.ports?.[0];
  e.waitUntil((async()=>{let saved=0,failed=0;const cache=await caches.open(CACHE);
   for(const url of urls){try{if(await cache.match(url)){saved++;continue}const response=await fetch(url,{mode:'no-cors',credentials:'omit',cache:'force-cache'});if(response&&(response.ok||response.type==='opaque')){await cache.put(url,response.clone());saved++}else failed++}catch{failed++}}
   const keys=await cache.keys();const tiles=keys.filter(r=>isTile(r.url));if(tiles.length>500){for(const old of tiles.slice(0,tiles.length-500))await cache.delete(old)}
   port?.postMessage({saved,failed,total:urls.length});
  })());
 }
});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith((async()=>{const hit=await caches.match(e.request);if(hit)return hit;try{const r=await fetch(e.request);if(r.ok&&(new URL(e.request.url).origin===location.origin||(offlineTiles&&isTile(e.request.url)))){const cp=r.clone();caches.open(CACHE).then(async c=>{await c.put(e.request,cp);const keys=await c.keys();const tiles=keys.filter(k=>isTile(k.url));if(tiles.length>500)for(const old of tiles.slice(0,tiles.length-500))await c.delete(old)})}return r}catch(err){if(e.request.mode==='navigate')return (await caches.match('./index.html'))||Response.error();throw err}})())});
