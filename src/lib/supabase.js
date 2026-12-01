import { createClient } from '@supabase/supabase-js';

// Em produção vem de /config.js (variáveis da Shard Cloud); no dev, de .env (VITE_*).
const env = window.__ENV || {};
const url = env.SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL;
const key = env.SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

export const configurado = Boolean(url && key);
export const supabase = configurado
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;
