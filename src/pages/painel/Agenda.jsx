import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { SEMANA, SEMANA_LONGA, dataCurta, ehPresencial, hora, isoDia, lerPeriodo, linkWhats, proximosDias } from '../../lib/util';
import BotaoApagar, { apagarLinha } from '../../components/Apagar';

const STATUS = {
  pendente: { label: 'Pendente', bg: 'var(--warn-bg)', ink: 'var(--warn-ink)' },
  confirmado: { label: 'Confirmado', bg: 'var(--ok-bg)', ink: 'var(--ok-ink)' },
  realizado: { label: 'Realizado', bg: 'var(--info-bg)', ink: 'var(--info-ink)' },
  faltou: { label: 'Faltou', bg: 'var(--mute-bg)', ink: 'var(--mute-ink)' },
  recusado: { label: 'Recusado', bg: 'var(--mute-bg)', ink: 'var(--mute-ink)' },
  cancelado: { label: 'Cancelado', bg: 'var(--mute-bg)', ink: 'var(--mute-ink)' }
};
const ACOES = {
  pendente: [['confirmado', 'Confirmar', 'btn-ink'], ['recusado', 'Recusar', 'btn-line']],
  confirmado: [['realizado', 'Realizado', 'btn-line'], ['faltou', 'Faltou', 'btn-line'], ['cancelado', 'Cancelar', 'btn-line']]
};

export default function Agenda() {
  const dias = useMemo(() => proximosDias(21, new Date(Date.now() - 2 * 86400000)), []);
  const [dia, setDia] = useState(isoDia(new Date()));
  const [itens, setItens] = useState(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    const ini = `${dias[0].iso}T00:00:00-03:00`;
    const fim = `${dias[dias.length - 1].iso}T23:59:59-03:00`;
    supabase.from('agendamentos')
      .select('*, servicos(titulo,modalidade), academias(nome)')
      .filter('periodo', 'ov', `[${ini},${fim}]`)
      .then(({ data, error }) => {
        if (error) setErro('Não foi possível carregar a agenda.');
        setItens((data || []).map((a) => { const [i, f] = lerPeriodo(a.periodo); return { ...a, inicio: i, fim: f, dia: isoDia(new Date(i)) }; }));
      });
  }, [dias]);

  async function mudar(id, status) {
    const antes = itens;
    setItens(itens.map((a) => (a.id === id ? { ...a, status } : a)));
    const { error } = await supabase.from('agendamentos').update({ status }).eq('id', id);
    if (error) { setItens(antes); setErro('Não foi possível atualizar o horário.'); }
  }

  async function apagar(a) {
    setErro('');
    const falha = await apagarLinha('agendamentos', a.id);
    if (falha) { setErro(falha === 'sem-permissao' ? 'O banco não deixou apagar esse horário. Confira se o seu usuário é admin.' : 'Não foi possível apagar o horário.'); return false; }
    setItens((atual) => atual.filter((x) => x.id !== a.id));
    return true;
  }

  const ativos = (a) => a.status === 'pendente' || a.status === 'confirmado';
  const doDia = (itens || []).filter((a) => a.dia === dia).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const d = dias.find((x) => x.iso === dia);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="stack">
        <span className="tiny muted">Online e presencial</span>
        <h1 style={{ fontSize: 26 }}>Agenda</h1>
      </div>

      <div className="scroll-x">
        {dias.map((x) => {
          const n = (itens || []).filter((a) => a.dia === x.iso && ativos(a)).length;
          return (
            <button key={x.iso} type="button" className="day" aria-pressed={dia === x.iso} onClick={() => setDia(x.iso)}
              aria-label={`${SEMANA_LONGA[x.dow]}, ${x.dia}/${x.mes}, ${n} horários`}>
              <span>{x.iso === isoDia(new Date()) ? 'Hoje' : SEMANA[x.dow]}</span>
              <strong>{String(x.dia).padStart(2, '0')}</strong>
              <span>{n ? `${n} ${n > 1 ? 'horários' : 'horário'}` : '–'}</span>
            </button>
          );
        })}
      </div>

      {d && <h2 style={{ fontSize: 18 }}>{SEMANA_LONGA[d.dow]}, {String(d.dia).padStart(2, '0')}/{String(d.mes).padStart(2, '0')}</h2>}
      {erro && <p className="error" role="alert">{erro}</p>}
      {itens === null && <p className="muted small" aria-live="polite">Carregando…</p>}
      {itens && doDia.length === 0 && <div className="empty">Nenhum horário marcado neste dia.</div>}

      <div className="list-row">
        {doDia.map((a) => {
          const st = STATUS[a.status];
          const presencial = ehPresencial(a.servicos);
          return (
            <article key={a.id} className="card row" style={{ gap: 14, padding: '14px 16px', alignItems: 'flex-start' }}>
              <div className="stack" style={{ alignItems: 'center', minWidth: 56, paddingRight: 12, borderRight: '1px solid var(--line)' }}>
                <strong style={{ fontSize: 18 }}>{hora(a.inicio)}</strong>
                <span className="tiny muted">até {hora(a.fim)}</span>
              </div>
              <div className="stack" style={{ flex: 1, gap: 6, minWidth: 0 }}>
                <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                  <strong>{a.nome}</strong>
                  <span className="status" style={{ background: st.bg, color: st.ink }}>{st.label}</span>
                </div>
                <span className="small" style={{ color: 'var(--body)' }}>
                  {presencial ? `Presencial · ${a.academias?.nome || 'academia'}` : 'Online · vídeo no WhatsApp'}
                </span>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <a className="btn btn-acc btn-sm" href={linkWhats(a.whatsapp, `Olá, ${a.nome.split(' ')[0]}! Sobre o seu horário das ${hora(a.inicio)}:`)} target="_blank" rel="noopener">WhatsApp</a>
                  {(ACOES[a.status] || []).map(([s, rot, cls]) => (
                    <button key={s} type="button" className={`btn btn-sm ${cls}`} onClick={() => mudar(a.id, s)}>{rot}</button>
                  ))}
                  <BotaoApagar titulo={`Apagar o horário de ${a.nome}, ${dataCurta(a.inicio)} às ${hora(a.inicio)}?`}
                    detalhe="O horário volta a ficar livre na página. O lead dessa pessoa continua em Leads."
                    onConfirmar={() => apagar(a)} />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
