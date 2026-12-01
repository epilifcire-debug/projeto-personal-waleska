// Servidor de produção: entrega o build (dist/), /health e /config.js com as
// variáveis públicas do Supabase lidas do ambiente (painel da Shard Cloud).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const PORT = Number(process.env.PORT) || 80;
const DIST = join(process.cwd(), 'dist');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};

const publicConfig = `window.__ENV=${JSON.stringify({
  SUPABASE_URL: process.env.SUPABASE_URL || '',
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY || ''
})};`;

async function send(res, file, cache) {
  const body = await readFile(file);
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': cache });
  res.end(body);
}

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try {
    if (path === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
    if (path === '/config.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
      return res.end(publicConfig);
    }
    const file = normalize(join(DIST, path));
    if (file.startsWith(DIST) && path !== '/') {
      const s = await stat(file).catch(() => null);
      if (s && s.isFile()) {
        const cache = path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
        return send(res, file, cache);
      }
    }
    return send(res, join(DIST, 'index.html'), 'no-cache'); // SPA
  } catch (e) {
    console.error(e);
    const pagina = await readFile(join(DIST, 'erro.html')).catch(() => 'Erro');
    res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(pagina);
  }
}).listen(PORT, '0.0.0.0', () => console.log(`personal-waleska na porta ${PORT}`));
