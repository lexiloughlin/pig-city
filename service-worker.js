// Only public game files, never Supabase traffic, auth redirects or town data.
importScripts('./mobile-cache.js');
const scope = self.registration.scope;
const prefix = 'pig-city:' + scope + ':';
const name = prefix + self.PIG_VERSION;
const urls = new Set(self.PIG_FILES.map(file => new URL(file,scope).href));
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(name);
  // Limit parallel requests on cellular connections. Incomplete installs never activate.
  const files = Array.from(urls);
  for (let i=0; i<files.length; i+=12) {
    await cache.addAll(files.slice(i,i+12).map(url => new Request(url,{cache:'reload', credentials:'omit'})));
  }
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(prefix) && key !== name) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(scope)) return;
  const url = new URL(req.url);
  // Auth callbacks and shared city snapshots are dynamic navigations; never cache them.
  if (req.mode === 'navigate' && ['code','error','share','access_token','refresh_token'].some(k => url.searchParams.has(k))) return;
  if (req.mode === 'navigate' && url.pathname === new URL(scope).pathname) url.pathname += 'index.html';
  url.search = '';
  if (!urls.has(url.href)) return;
  event.respondWith(serve(req,url));
});

async function serve(req,url) {
  const cached = await (await caches.open(name)).match(url.href);
  if (!cached) return fetch(req);
  const range = req.headers.get('range');
  if (!range) return cached;
  // Safari requests small byte ranges to probe and stream the soundtrack.
  const match = /^bytes=(\d+)-(\d*)$/.exec(range);
  if (!match || !url.pathname.endsWith('.m4a')) return fetch(req);
  const audio = await cached.blob();
  const start = Number(match[1]);
  const end = Math.min(audio.size-1, match[2] ? Number(match[2]) : audio.size-1);
  if (start > end) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+audio.size}});
  return new Response(audio.slice(start,end+1), {status:206, headers:{
    'Content-Type':'audio/mp4', 'Accept-Ranges':'bytes',
    'Content-Length':String(end-start+1), 'Content-Range':'bytes '+start+'-'+end+'/'+audio.size
  }});
}
