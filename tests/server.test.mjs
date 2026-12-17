// Sobe o server.js de verdade num dist/ de mentira e confere cache, 404 e a trava de pasta.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';

const SERVER = new URL('../server.js', import.meta.url).pathname;
const PORT = 20000 + Math.floor(Math.random() * 20000);
let proc;

function get(path) {
  return new Promise((ok, falha) => {
    const r = request({ host: '127.0.0.1', port: PORT, path, method: 'GET' }, (res) => {
      let corpo = ''; res.on('data', (c) => { corpo += c; }); res.on('end', () => ok({ status: res.statusCode, headers: res.headers, corpo }));
    });
    r.on('error', falha); r.end();
  });
}

before(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'waleska-'));
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ version: '9.9.9' }));
  mkdirSync(join(dir, 'dist', 'assets'), { recursive: true });
  mkdirSync(join(dir, 'dist-segredo'));
  writeFileSync(join(dir, 'dist', '.versao'), '9.9.9');
  writeFileSync(join(dir, 'dist', 'index.html'), '<!doctype html>app');
  writeFileSync(join(dir, 'dist', 'sw.js'), 'self.x=1');
  writeFileSync(join(dir, 'dist', 'assets', 'a.js'), 'x');
  writeFileSync(join(dir, 'dist-segredo', 'senha.txt'), 'SEGREDO');
  proc = spawn(process.execPath, [SERVER], { cwd: dir, env: { ...process.env, PORT: String(PORT), SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'sb_publishable_teste' } });
  await new Promise((ok, falha) => {
    proc.stdout.on('data', (d) => { if (String(d).includes('porta')) ok(); });
    proc.on('exit', (c) => falha(new Error(`server saiu com ${c}`)));
  });
});
after(() => proc?.kill());

test('sw.js sai sem cache (aviso de versão nova chega na hora)', async () => {
  const r = await get('/sw.js');
  assert.equal(r.status, 200);
  assert.equal(r.headers['cache-control'], 'no-store');
});

test('arquivos de /assets ficam em cache longo; o resto revalida', async () => {
  assert.match((await get('/assets/a.js')).headers['cache-control'], /immutable/);
  assert.equal((await get('/')).headers['cache-control'], 'no-cache');
});

test('pasta vizinha com nome parecido (dist-segredo) não é entregue', async () => {
  const r = await get('/..%2Fdist-segredo%2Fsenha.txt');
  assert.doesNotMatch(r.corpo, /SEGREDO/);
});

test('rota que não existe recebe 404; painel fica fora do Google', async () => {
  assert.equal((await get('/nao-existe')).status, 404);
  const p = await get('/painel/alunos');
  assert.equal(p.status, 200);
  assert.match(p.headers['x-robots-tag'], /noindex/);
});

test('endereço com % quebrado responde 400 e o servidor continua de pé', async () => {
  assert.equal((await get('/%E0')).status, 400);
  assert.equal((await get('/health')).corpo, 'ok');
});

test('config.js publica a chave pública', async () => {
  assert.match((await get('/config.js')).corpo, /sb_publishable_teste/);
});
