// Deixa o Node importar o src/ do Vite sem instalar nada: completa o ".js" que o Vite
// dispensa e troca o cliente do Supabase por um vazio (os testes não acessam a rede).
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if (/(^\\.\\/|\\/lib\\/)supabase(\\.js)?$/.test(spec)) return { url: 'data:text/javascript,export const supabase = null; export const configurado = false;', shortCircuit: true };
  if (spec.startsWith('.') && !/\\.[a-z]+$/.test(spec)) spec += '.js';
  return next(spec, ctx);
}`));
