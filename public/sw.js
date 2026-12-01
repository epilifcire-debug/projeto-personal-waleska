// Service worker enxuto:
// - assets versionados do build: cache (cache-first);
// - páginas: sempre da rede; se a rede falhar ou o servidor responder 5xx
//   (ex.: 502 da hospedagem), mostra a página de erro do próprio app.
// Dados do Supabase nunca passam por aqui (outra origem).
const CACHE = 'waleska-static-v2';
const ERRO = '/erro.html';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(ERRO)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('waleska-static-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => (res.status >= 500 ? caches.match(ERRO).then((p) => p || res) : res))
        .catch(() => caches.match(ERRO).then((p) => p || Response.error()))
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      })
    );
  }
});
