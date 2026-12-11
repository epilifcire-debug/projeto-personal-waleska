import { useState } from 'react';
import { supabase } from '../lib/supabase';

// Apaga uma linha e confirma que o banco apagou mesmo
// (com RLS, um delete sem permissão volta sem erro e sem linha).
export async function apagarLinha(tabela, id) {
  const { data, error } = await supabase.from(tabela).delete().eq('id', id).select('id');
  if (error) return error.code === '23503' ? 'em-uso' : 'erro';
  return data?.length ? null : 'sem-permissao';
}

// Botão "Apagar" que pede confirmação no próprio card, nomeando o item.
export default function BotaoApagar({ titulo, detalhe, onConfirmar }) {
  const [aberto, setAberto] = useState(false);
  const [apagando, setApagando] = useState(false);

  if (!aberto) {
    return <button type="button" className="btn btn-line btn-sm" onClick={() => setAberto(true)}>Apagar</button>;
  }
  return (
    <div className="confirmar" role="alertdialog" aria-label={titulo} style={{ flexBasis: '100%' }}>
      <strong className="small">{titulo}</strong>
      <span className="tiny muted">{detalhe || 'Isso não pode ser desfeito.'}</span>
      <div className="row">
        <button type="button" className="btn btn-perigo btn-sm" disabled={apagando} autoFocus
          onClick={async () => { setApagando(true); const ok = await onConfirmar(); setApagando(false); if (!ok) setAberto(false); }}>
          {apagando ? 'Apagando…' : 'Apagar'}
        </button>
        <button type="button" className="btn btn-line btn-sm" disabled={apagando} onClick={() => setAberto(false)}>Cancelar</button>
      </div>
    </div>
  );
}
