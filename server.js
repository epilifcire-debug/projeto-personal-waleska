// Servidor de produção: entrega o build (dist/), /health e /config.js com as
// variáveis públicas do Supabase lidas do ambiente (painel da Shard Cloud).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { extname, join, normalize, sep } from 'node:path';

const PORT = Number(process.env.PORT) || 80;
const DIST = join(process.cwd(), 'dist');

// Na Shard Cloud com runtime Node (sem Dockerfile) o build não roda sozinho:
// gera o dist/ na inicialização quando ele não existe ou é de outra versão.
const VERSAO = JSON.parse(readFileSync('package.json', 'utf8')).version;
const marca = join(DIST, '.versao');
if (!existsSync(join(DIST, 'index.html')) || !existsSync(marca) || readFileSync(marca, 'utf8') !== VERSAO) {
  console.log(`Gerando build v${VERSAO}...`);
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], { stdio: 'inherit' });
  writeFileSync(marca, VERSAO);
}
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8'
};

// Trava de segurança: nunca publicar a chave service_role no navegador.
function chavePublica(k) {
  try {
    const papel = JSON.parse(Buffer.from((k || '').split('.')[1] || '', 'base64url').toString()).role;
    if (papel && papel !== 'anon') {
      console.error(`SUPABASE_ANON_KEY tem papel "${papel}". Use a chave anon (pública). A chave não foi publicada.`);
      return '';
    }
  } catch { /* chaves novas (sb_publishable_...) não são JWT */ }
  if ((k || '').startsWith('sb_secret_')) { console.error('SUPABASE_ANON_KEY é uma chave secreta. Use a publishable/anon.'); return ''; }
  return k || '';
}

const publicConfig = `window.__ENV=${JSON.stringify({
  SUPABASE_URL: process.env.SUPABASE_URL || '',
  SUPABASE_ANON_KEY: chavePublica(process.env.SUPABASE_ANON_KEY)
})};`;

async function send(res, file, cache, extra = {}, status = 200) {
  const body = await readFile(file);
  res.writeHead(status, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': cache, ...extra });
  res.end(body);
}

const servidor = createServer(async (req, res) => {
  let path;
  try {
    // Endereço com % quebrado (ex.: /%E0) lançava erro fora do try e derrubava o servidor inteiro.
    path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Endereço inválido');
  }
  try {
    if (path === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
    if (path === '/config.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
      return res.end(publicConfig);
    }
    const file = normalize(join(DIST, path));
    if (file.startsWith(DIST + sep) && path !== '/') {
      const s = await stat(file).catch(() => null);
      if (s && s.isFile()) {
        // sw.js com no-store: senão a Cloudflare da Shard guarda o .js por 4 h e o aviso de versão nova atrasa.
        const cache = path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : path === '/sw.js' ? 'no-store' : 'no-cache';
        return await send(res, file, cache);
      }
    }
    // Login e painel da personal ficam fora do Google.
    const privada = /^\/(login|painel)(\/|$)/.test(path);
    // Rotas que existem no app (src/App.jsx). Qualquer outra recebe o mesmo
    // index.html (o React mostra a tela "não encontrada"), mas com código 404.
    const existe = path === '/' || privada;
    const extra = privada || !existe ? { 'X-Robots-Tag': 'noindex, nofollow' } : {};
    return await send(res, join(DIST, 'index.html'), 'no-cache', extra, existe ? 200 : 404); // SPA
  } catch (e) {
    console.error(e);
    const pagina = await readFile(join(DIST, 'erro.html')).catch(() => 'Erro');
    res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(pagina);
  }
});

// Escuta em IPv6 e IPv4 ao mesmo tempo ('::' dual-stack). A Shard Cloud
// encaminha parte do tráfego por IPv6; só '0.0.0.0' gerava 502 nesse caminho.
servidor.on('error', (e) => {
  if (e.code === 'EAFNOSUPPORT' || e.code === 'EADDRNOTAVAIL') servidor.listen(PORT, '0.0.0.0');
  else throw e;
});
servidor.listen({ port: PORT, host: '::', ipv6Only: false });
servidor.on('listening', () => console.log(`personal-waleska na porta ${PORT} (${JSON.stringify(servidor.address())})`));
