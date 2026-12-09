import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, writeFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));

export default defineConfig({
  plugins: [
    react(),
    { // grava a versão no sw.js do build: muda o arquivo a cada versão e o aviso de atualização aparece
      name: 'versao-sw', apply: 'build',
      closeBundle() { const f = 'dist/sw.js'; writeFileSync(f, readFileSync(f, 'utf8').replace('__VERSAO__', pkg.version)); }
    }
  ],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) }
});
