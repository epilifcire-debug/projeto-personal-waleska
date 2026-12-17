import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { dataHora, linkWhats, mascaraTelefone } from '../../lib/util';
import BotaoApagar, { apagarLinha } from '../../components/Apagar';

export const STATUS_LEAD = {
  novo: { label: 'Novo', bg: 'var(--warn-bg)', ink: 'var(--warn-ink)' },
  contatado: { label: 'Contatado', bg: 'var(--info-bg)', ink: 'var(--info-ink)' },
  fechado: { label: 'Fechado', bg: 'var(--ok-bg)', ink: 'var(--ok-ink)' },
  perdido: { label: 'Perdido', bg: 'var(--mute-bg)', ink: 'var(--mute-ink)' }
};

const POR_PAGINA = 50;

export default function Leads() {
  const [filtro, setFiltro] = useState('todos');
  const [leads, setLeads] = useState(null);
  const [resumo, setResumo] = useState(null);
  const [erro, setErro] = useState('');
  const [temMais, setTemMais] = useState(false);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    supabase.from('resumo_30d').select('*').maybeSingle().then(({ data }) => setResumo(data || {}));
  }, []);

  function buscar(antesDe) {
    let q = supabase.from('leads').select('*, servicos(titulo)').order('criado_em', { ascending: false }).limit(POR_PAGINA + 1);
    if (filtro !== 'todos') q = q.eq('status', filtro);
    if (antesDe) q = q.lt('criado_em', antesDe);
    return q;
  }

  useEffect(() => {
    let vivo = true;
    setLeads(null); setErro('');
    buscar().then(({ data, error }) => {
      if (!vivo) return;
      if (error) setErro('Não foi possível carregar os leads.');
      setTemMais((data || []).length > POR_PAGINA);
      setLeads((data || []).slice(0, POR_PAGINA));
    });
    return () => { vivo = false; };
  }, [filtro]);

  async function carregarMais() {
    setCarregando(true);
    const { data, error } = await buscar(leads[leads.length - 1].criado_em);
    setCarregando(false);
    if (error) { setErro('Não foi possível carregar mais leads.'); return; }
    setTemMais(data.length > POR_PAGINA);
    setLeads((atual) => [...atual, ...data.slice(0, POR_PAGINA).filter((n) => !atual.some((a) => a.id === n.id))]);
  }

  async function mudarStatus(id, status) {
    const antes = leads;
    setLeads(leads.map((l) => (l.id === id ? { ...l, status } : l)));
    const { error } = await supabase.from('leads').update({ status }).eq('id', id);
    if (error) { setLeads(antes); setErro('Não foi possível mudar o status.'); }
  }

  async function apagar(l) {
    setErro('');
    const falha = await apagarLinha('leads', l.id);
    if (falha) { setErro(falha === 'sem-permissao' ? 'O banco não deixou apagar esse lead. Confira se o seu usuário é admin.' : 'Não foi possível apagar o lead.'); return false; }
    setLeads((atual) => atual.filter((x) => x.id !== l.id));
    return true;
  }

  return (
    <div className="stack" style={{ gap: 18 }}>
      <h1 style={{ fontSize: 26 }}>Interessados</h1>

      <div className="stack" style={{ gap: 6 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          {[['Visitas', resumo?.visitas], ['WhatsApp', resumo?.cliques_whatsapp], ['Leads', resumo?.leads]].map(([r, v]) => (
            <div key={r} className="card stack" style={{ padding: 12, gap: 2 }}>
              <span className="tiny muted">{r}</span>
              <strong style={{ fontSize: 22 }}>{resumo ? (v ?? 0) : '…'}</strong>
            </div>
          ))}
        </div>
        <span className="tiny muted">Últimos 30 dias</span>
      </div>

      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {['todos', ...Object.keys(STATUS_LEAD)].map((k) => (
          <button key={k} type="button" className="chip" aria-pressed={filtro === k} onClick={() => setFiltro(k)}>
            {k === 'todos' ? 'Todos' : STATUS_LEAD[k].label}
          </button>
        ))}
      </div>

      {erro && <p className="error" role="alert">{erro}</p>}
      {leads === null && <p className="muted small" aria-live="polite">Carregando…</p>}
      {leads?.length === 0 && <div className="empty">{filtro === 'todos' ? 'Ainda não chegou nenhum interessado.' : 'Nenhum interessado com esse status.'}</div>}

      <div className="list-row">
        {leads?.map((l) => {
          const st = STATUS_LEAD[l.status];
          return (
            <article key={l.id} className="card stack" style={{ gap: 8, padding: 16 }}>
              <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                <strong>{l.nome}</strong>
                <span className="status" style={{ background: st.bg, color: st.ink }}>{st.label}</span>
              </div>
              <span className="small" style={{ color: 'var(--body)' }}>{l.servicos?.titulo || 'Sem serviço'}{l.objetivo ? ` · ${l.objetivo}` : ''}</span>
              {l.mensagem && <p className="small muted" style={{ whiteSpace: 'pre-line' }}>{l.mensagem}</p>}
              <span className="tiny muted">{dataHora(l.criado_em)} · {mascaraTelefone(l.whatsapp.replace(/^55/, ''))}</span>
              <div className="row" style={{ gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                <a className="btn btn-acc btn-sm" style={{ flex: 1 }} href={linkWhats(l.whatsapp, `Olá, ${l.nome.split(' ')[0]}! Recebi seu contato pela minha página.`)} target="_blank" rel="noopener">
                  Chamar no WhatsApp
                </a>
                <label className="sr" style={{ position: 'absolute', left: -9999 }} htmlFor={`st-${l.id}`}>Status</label>
                <select id={`st-${l.id}`} className="input" style={{ width: 'auto', minHeight: 40, fontSize: 14 }} value={l.status} onChange={(e) => mudarStatus(l.id, e.target.value)}>
                  {Object.entries(STATUS_LEAD).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
                <BotaoApagar titulo={`Apagar o lead de ${l.nome}?`}
                  detalhe="Sai da lista de interessados. Um horário marcado por essa pessoa continua na Agenda."
                  onConfirmar={() => apagar(l)} />
              </div>
            </article>
          );
        })}
      </div>
      {temMais && leads?.length > 0 && (
        <button type="button" className="btn btn-line" disabled={carregando} onClick={carregarMais}>
          {carregando ? 'Carregando…' : 'Carregar mais'}
        </button>
      )}
    </div>
  );
}
