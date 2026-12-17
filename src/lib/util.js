import { supabase } from './supabase';

export const TZ = 'America/Sao_Paulo';
export const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const SEMANA_LONGA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

// Data local (YYYY-MM-DD) no fuso de Aracaju/São Paulo
export function isoDia(d) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
export function proximosDias(n, inicio = new Date()) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(inicio.getTime() + i * 86400000);
    const iso = isoDia(d);
    const [y, m, dd] = iso.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, dd)).getUTCDay();
    out.push({ iso, dia: dd, mes: m, dow });
  }
  return out;
}
export const hora = (ts) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
export const dataCurta = (ts) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit' }).format(new Date(ts));
export const dataHora = (ts) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(ts));

// Range do Postgres '["2026-12-07 10:00:00+00","2026-12-07 11:00:00+00")' → [inicio, fim]
export function lerPeriodo(p) {
  const m = /^[[(]"?([^",]+)"?,"?([^")]+)"?[\])]$/.exec(p || '');
  const iso = (s) => s.trim().replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00');
  return m ? [iso(m[1]), iso(m[2])] : [null, null];
}

export const soDigitos = (v) => (v || '').replace(/\D/g, '');
export function mascaraTelefone(v) {
  const d = soDigitos(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
// Guarda com DDI 55 (formato do banco: só dígitos, 10 a 13)
export const telefoneBanco = (v) => { const d = soDigitos(v); return d.length >= 12 ? d : `55${d}`; };
export const linkWhats = (numero, texto) => `https://wa.me/${soDigitos(numero)}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;

export const preco = (centavos) => centavos == null
  ? 'Sob consulta'
  : (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const PERIODO = { avulso: '', semanal: '/semana', mensal: '/mês', trimestral: '/trimestre', semestral: '/semestre', anual: '/ano' };
export const ehPresencial = (s) => s && (s.modalidade === 'presencial_individual' || s.modalidade === 'presencial_grupo');

// Cores do perfil.tema sobrescrevem as variáveis do CSS
export function aplicarTema(tema) {
  if (!tema || typeof tema !== 'object') return;
  for (const [k, v] of Object.entries(tema)) {
    if (/^[a-z-]+$/.test(k) && /^#[0-9a-fA-F]{6}$/.test(v)) document.documentElement.style.setProperty(`--${k}`, v);
  }
}

export function registrarEvento(tipo, ref_id = null) {
  if (!supabase) return;
  supabase.from('eventos').insert({ tipo, ref_id }).then(() => {}, () => {});
}

export function mensagemErro(e) {
  const msg = e?.message || '';
  if (msg.includes('Horário indisponível')) return 'Esse horário acabou de ser reservado. Escolha outro, por favor.';
  if (msg.includes('Muitos pedidos')) return 'Muitos pedidos agora. Tente de novo em alguns minutos ou chame a Waleska no WhatsApp.';
  if (msg.includes('Escolha a academia')) return 'Escolha a academia antes de pedir o horário.';
  if (msg.includes('Muitas tentativas')) return 'Muitas tentativas erradas. Espere 15 minutos e tente de novo.';
  if (msg.includes('Invalid login')) return 'Usuário ou senha não conferem.';
  if (msg.includes('Failed to fetch')) return 'Sem conexão. Confira a internet e tente de novo.';
  return 'Não deu certo agora. Tente de novo em instantes.';
}

// Aceita "@perfil", "perfil", "instagram.com/perfil", link completo com ?igsh=... e espaços.
export function usuarioInstagram(v) {
  let s = (v || '').trim();
  s = s.replace(/^https?:\/\//i, '').replace(/^(www\.|m\.)?instagram\.com\//i, '');
  s = s.replace(/^@+\s*/, '').split(/[/?#\s]/)[0];
  return /^[A-Za-z0-9._]{1,30}$/.test(s) ? s : '';
}

// CPF: máscara 000.000.000-00 e validação pelos dígitos verificadores
export function mascaraCpf(v) {
  const d = soDigitos(v).slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2');
}
export function cpfValido(v) {
  const d = soDigitos(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

// Datas sem hora (YYYY-MM-DD): dias até a data e "+1 mês" sem pular para o mês seguinte (31/01 → 28/02)
const utc = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const diasAte = (iso, hoje = isoDia(new Date())) => Math.round((utc(iso) - utc(hoje)) / 86400000);
export function somarMeses(iso, n = 1) {
  const [y, m, d] = iso.split('-').map(Number);
  const ultimo = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  const r = new Date(Date.UTC(y, m - 1 + n, Math.min(d, ultimo)));
  return r.toISOString().slice(0, 10);
}
export const dataBr = (iso) => iso.split('-').reverse().join('/');
