// Service worker enxuto:
// - assets versionados do build: cache (cache-first);
// - páginas: sempre da rede; se a rede falhar ou o servidor responder 5xx
//   (ex.: 502 da hospedagem), mostra a página de erro do próprio app.
// - sem internet: página offline do app;
// - versão nova espera o "Atualizar agora" do aviso (não troca escondido).
// Dados do Supabase nunca passam por aqui (outra origem).
const VERSAO = '__VERSAO__'; // trocada no build (vite.config.js) para o navegador perceber a versão nova
const CACHE = 'waleska-static-v3';
const ERRO = '/erro.html';
const OFFLINE = '/offline.html';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([ERRO, OFFLINE])));
});

self.addEventListener('message', (e) => {
  if (e.data === 'VERSAO') e.ports[0]?.postMessage(VERSAO);
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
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
        .catch(() => caches.match(OFFLINE).then((p) => p || Response.error()))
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
