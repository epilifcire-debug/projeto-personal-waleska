import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  SEMANA, SEMANA_LONGA, dataCurta, ehPresencial, hora, isoDia, linkWhats, mascaraTelefone,
  mensagemErro, proximosDias, registrarEvento, soDigitos, telefoneBanco
} from '../lib/util';
import { IconeCheck, IconeVoltar } from '../components/Icones';

const diaSemana = (ts) => { const [y, m, d] = isoDia(new Date(ts)).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const OBJETIVOS = ['Emagrecimento', 'Ganho de massa', 'Condicionamento', 'Saúde e qualidade de vida', 'Outro'];

export default function Agendar({ servico, perfil, academias, disp, voltar }) {
  const presencial = ehPresencial(servico);
  const tipo = presencial ? 'presencial' : 'online';
  const [academia, setAcademia] = useState(presencial && academias.length === 1 ? academias[0].id : null);
  const [dia, setDia] = useState(null);
  const [slots, setSlots] = useState(null);
  const [inicio, setInicio] = useState(null);
  const [form, setForm] = useState({ nome: '', whatsapp: '', objetivo: OBJETIVOS[0], mensagem: '' });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [feito, setFeito] = useState(null);
  const [recarga, setRecarga] = useState(0);

  // Dias da semana em que ela atende esse tipo (e essa academia)
  const diasAtende = useMemo(() => new Set(disp
    .filter((d) => d.tipo === tipo && (!presencial || !d.academia_id || d.academia_id === academia))
    .map((d) => d.dia_semana)), [disp, tipo, presencial, academia]);

  const dias = useMemo(() => proximosDias(21).filter((d) => diasAtende.has(d.dow)), [diasAtende]);

  useEffect(() => { setDia(null); setSlots(null); setInicio(null); }, [academia]);

  // Dias sem nenhum horário livre ficam apagados, para a pessoa não tocar num dia vazio.
  const [semVaga, setSemVaga] = useState(() => new Set());
  useEffect(() => {
    setSemVaga(new Set());
    if (!servico.agendavel || (presencial && !academia) || !dias.length) return;
    let ativo = true;
    Promise.all(dias.map((d) => supabase.rpc('horarios_livres', { p_dia: d.iso, p_servico: servico.id, p_academia: presencial ? academia : null })
      .then(({ data, error }) => (!error && Array.isArray(data) && data.length === 0 ? d.iso : null), () => null)))
      .then((vazios) => { if (ativo) setSemVaga(new Set(vazios.filter(Boolean))); });
    return () => { ativo = false; };
  }, [dias, academia, servico, presencial, recarga]);

  useEffect(() => {
    if (!servico.agendavel || !dia || (presencial && !academia)) return;
    let ativo = true;
    setSlots(null); setInicio(null);
    supabase.rpc('horarios_livres', { p_dia: dia, p_servico: servico.id, p_academia: presencial ? academia : null })
      .then(({ data, error }) => { if (ativo) setSlots(error ? [] : data || []); });
    return () => { ativo = false; };
  }, [dia, academia, servico, presencial, recarga]);

  const acad = academias.find((a) => a.id === academia);
  const telOk = soDigitos(form.whatsapp).length >= 10;
  const combinarWhats = perfil.whatsapp && (
    <a className="btn btn-acc btn-sm" href={linkWhats(perfil.whatsapp, `Olá! Quero marcar ${servico.titulo.toLowerCase()}. Qual horário você tem?`)}
      target="_blank" rel="noopener" onClick={() => registrarEvento('clique_whatsapp')}>Combinar pelo WhatsApp</a>
  );
  // Todos os dias liberados estão sem horário livre: também oferece o WhatsApp.
  const tudoOcupado = dias.length > 0 && dias.every((d) => semVaga.has(d.iso));
  const pronto = form.nome.trim().length >= 2 && telOk && (!servico.agendavel || inicio) && (!presencial || academia);

  async function enviar(e) {
    e.preventDefault();
    if (!pronto || enviando) return;
    setEnviando(true); setErro('');
    const whatsapp = telefoneBanco(form.whatsapp);
    try {
      if (servico.agendavel) {
        const { error } = await supabase.rpc('pedir_agendamento', {
          p_servico: servico.id, p_inicio: inicio, p_nome: form.nome.trim(), p_whatsapp: whatsapp,
          p_academia: presencial ? academia : null, p_objetivo: form.objetivo, p_mensagem: form.mensagem.trim() || null
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.from('leads').insert({
          servico_id: servico.id, nome: form.nome.trim(), whatsapp, objetivo: form.objetivo, mensagem: form.mensagem.trim() || null
        });
        if (error) throw error;
      }
      registrarEvento('envio_lead', servico.id);
      setFeito({ inicio });
      window.scrollTo(0, 0);
    } catch (err) {
      setErro(mensagemErro(err));
      if (String(err?.message).includes('indisponível')) setRecarga((n) => n + 1);
    } finally {
      setEnviando(false);
    }
  }

  if (feito) {
    const quando = feito.inicio ? `${SEMANA_LONGA[diaSemana(feito.inicio)]}, ${dataCurta(feito.inicio)} às ${hora(feito.inicio)}` : '';
    const onde = presencial ? ` na ${acad?.nome}` : ' por chamada de vídeo';
    const texto = servico.agendavel
      ? `Olá! Sou ${form.nome.trim()} e pedi um horário de ${servico.titulo}: ${quando}${onde}.`
      : `Olá! Sou ${form.nome.trim()} e tenho interesse em ${servico.titulo}.`;
    return (
      <main className="wrap stack" style={{ paddingTop: 96, gap: 14, alignItems: 'center', textAlign: 'center' }}>
        <div style={{ width: 72, height: 72, borderRadius: 36, background: 'var(--acc-soft)', color: 'var(--acc)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <IconeCheck width="32" height="32" />
        </div>
        <h1 style={{ fontSize: 26 }}>{servico.agendavel ? 'Horário pedido!' : 'Recebi seu contato!'}</h1>
        <p style={{ color: 'var(--body)' }}>
          {servico.agendavel
            ? `${quando}${presencial ? `, na ${acad?.nome}` : ', por chamada de vídeo no WhatsApp'}. Vou confirmar com você pelo WhatsApp; o horário fica reservado até eu responder.`
            : 'Vou te chamar no WhatsApp em breve.'}
        </p>
        {perfil.whatsapp && (
          <a className="btn btn-acc" href={linkWhats(perfil.whatsapp, texto)} target="_blank" rel="noopener" onClick={() => registrarEvento('clique_whatsapp')}>
            Avisar no WhatsApp
          </a>
        )}
        <button type="button" className="btn btn-line" onClick={voltar}>Voltar ao início</button>
      </main>
    );
  }

  return (
    <main className="wrap stack" style={{ padding: '16px 20px 40px', gap: 20 }}>
      <button type="button" className="btn btn-plain" style={{ alignSelf: 'flex-start', padding: '0 4px' }} onClick={voltar}>
        <IconeVoltar /> Voltar
      </button>
      <div className="stack" style={{ gap: 6 }}>
        <span className="small" style={{ fontWeight: 600, color: 'var(--acc)' }}>{servico.titulo}</span>
        <h1 style={{ fontSize: 28 }}>{servico.agendavel ? 'Escolha seu horário' : 'Me conta um pouco sobre você'}</h1>
        <p className="muted">
          {presencial ? `Treino presencial de ${servico.duracao_min} min na academia que você escolher.`
            : servico.agendavel ? `Chamada de vídeo de ${servico.duracao_min} min pelo WhatsApp.` : 'Eu te chamo no WhatsApp para combinar os detalhes.'}
        </p>
      </div>

      <form className="stack" style={{ gap: 20 }} onSubmit={enviar}>
        {presencial && (
          <fieldset className="stack" style={{ gap: 8, border: 0, padding: 0, margin: 0 }}>
            <legend className="small" style={{ fontWeight: 600, marginBottom: 8 }}>Em qual academia?</legend>
            {academias.length === 0 && <div className="empty stack" style={{ gap: 10 }}><span>Nenhuma academia cadastrada ainda.</span>{combinarWhats}</div>}
            {academias.map((a) => (
              <button key={a.id} type="button" className="option" aria-pressed={academia === a.id} onClick={() => setAcademia(a.id)}>
                <strong className="small">{a.nome}</strong>
                {a.endereco && <span className="tiny muted">{a.endereco}</span>}
              </button>
            ))}
          </fieldset>
        )}

        {servico.agendavel && (!presencial || academia) && (
          <fieldset className="stack" style={{ gap: 10, border: 0, padding: 0, margin: 0 }}>
            <legend className="small" style={{ fontWeight: 600, marginBottom: 8 }}>Escolha o dia</legend>
            {dias.length === 0
              ? (
                <div className="empty stack" style={{ gap: 10 }}>
                  <span>Ainda não há dias liberados{presencial ? ' nessa academia' : ''}.</span>
                  {combinarWhats}
                </div>
              )
              : (
                <div className="scroll-x">
                  {dias.map((d) => (
                    <button key={d.iso} type="button" className="day" aria-pressed={dia === d.iso} onClick={() => setDia(d.iso)}
                      disabled={semVaga.has(d.iso)}
                      aria-label={`${SEMANA_LONGA[d.dow]}, ${d.dia}/${d.mes}${semVaga.has(d.iso) ? ', sem horários livres' : ''}`}>
                      <span>{d.iso === isoDia(new Date()) ? 'Hoje' : SEMANA[d.dow]}</span>
                      <strong>{String(d.dia).padStart(2, '0')}</strong>
                      <span>{String(d.mes).padStart(2, '0')}</span>
                    </button>
                  ))}
                </div>
              )}
            {tudoOcupado && (
              <div className="empty stack" style={{ gap: 10 }}>
                <span>Os próximos dias estão com a agenda cheia.</span>
                {combinarWhats}
              </div>
            )}

            {dia && (
              <div className="stack" style={{ gap: 8, paddingTop: 6 }}>
                <span className="small" style={{ fontWeight: 600 }}>Horários livres</span>
                {slots === null && <p className="small muted" aria-live="polite">Buscando horários…</p>}
                {slots?.length === 0 && <div className="empty">Sem horários livres neste dia. Tente outro.</div>}
                {slots?.length > 0 && (
                  <div className="grid-4">
                    {slots.map((s) => (
                      <button key={s.inicio} type="button" className="slot" aria-pressed={inicio === s.inicio} onClick={() => setInicio(s.inicio)}>
                        {hora(s.inicio)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </fieldset>
        )}

        <label className="field">Seu nome
          <input className="input" required autoComplete="name" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
        </label>
        <label className="field">WhatsApp
          <input className="input" required type="tel" inputMode="tel" autoComplete="tel" placeholder="(79) 99999-9999"
            value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: mascaraTelefone(e.target.value) })} />
          {form.whatsapp && !telOk && <span className="hint">Coloque o DDD e o número.</span>}
        </label>
        <label className="field">Seu objetivo
          <select className="input" value={form.objetivo} onChange={(e) => setForm({ ...form, objetivo: e.target.value })}>
            {OBJETIVOS.map((o) => <option key={o}>{o}</option>)}
          </select>
        </label>
        <label className="field">Mensagem <span className="hint">(opcional)</span>
          <textarea className="input" maxLength={1000} value={form.mensagem} onChange={(e) => setForm({ ...form, mensagem: e.target.value })} />
        </label>

        {erro && <p className="error" role="alert">{erro}</p>}
        <button type="submit" className="btn btn-acc" disabled={!pronto || enviando} style={{ minHeight: 52 }}>
          {enviando ? 'Enviando…' : servico.agendavel ? (inicio ? `Pedir horário: ${dataCurta(inicio)} às ${hora(inicio)}` : 'Escolha um horário') : 'Enviar'}
        </button>
      </form>
    </main>
  );
}
