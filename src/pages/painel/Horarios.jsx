import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { SEMANA, SEMANA_LONGA, dataHora, lerPeriodo } from '../../lib/util';
import BotaoApagar, { apagarLinha } from '../../components/Apagar';

const corta = (t) => (t || '').slice(0, 5);

export default function Horarios() {
  const [academias, setAcademias] = useState([]);
  const [disp, setDisp] = useState([]);
  const [bloqueios, setBloqueios] = useState([]);
  const [erro, setErro] = useState('');

  async function carregar() {
    const [a, d, b] = await Promise.all([
      supabase.from('academias').select('*').order('ordem'),
      supabase.from('disponibilidade').select('*').order('dia_semana').order('hora_inicio'),
      supabase.from('bloqueios').select('*').order('periodo')
    ]);
    if (a.error || d.error || b.error) setErro('Não foi possível carregar os horários.');
    setAcademias(a.data || []); setDisp(d.data || []);
    setBloqueios((b.data || []).filter((x) => new Date(lerPeriodo(x.periodo)[1]) > new Date()));
  }
  useEffect(() => { carregar(); }, []);

  async function rodar(promessa, msg) {
    setErro('');
    const { error } = await promessa;
    if (error) setErro(msg); else carregar();
  }

  async function apagarAcademia(a) {
    setErro('');
    const falha = await apagarLinha('academias', a.id);
    if (falha === 'em-uso') { setErro(`A ${a.nome} tem treinos na agenda, então não dá para apagar. Apague esses horários na Agenda ou use Ocultar.`); return false; }
    if (falha) { setErro(falha === 'sem-permissao' ? 'O banco não deixou apagar a academia. Confira se o seu usuário é admin.' : 'Não foi possível apagar a academia.'); return false; }
    carregar();
    return true;
  }

  return (
    <div className="stack" style={{ gap: 28 }}>
      <h1 style={{ fontSize: 26 }}>Horários</h1>
      {erro && <p className="error" role="alert">{erro}</p>}

      {['online', 'presencial'].map((tipo) => (
        <section key={tipo} className="stack" style={{ gap: 10 }}>
          <h2 style={{ fontSize: 18 }}>{tipo === 'online' ? 'Consultoria online · vídeo no WhatsApp' : 'Treino individual presencial'}</h2>
          {disp.filter((d) => d.tipo === tipo).length === 0 && <div className="empty">Nenhum horário liberado ainda.</div>}
          {disp.filter((d) => d.tipo === tipo).map((d) => (
            <div key={d.id} className="card row" style={{ padding: '12px 16px', justifyContent: 'space-between', gap: 8 }}>
              <div className="stack">
                <strong className="small">{SEMANA_LONGA[d.dia_semana]} · {corta(d.hora_inicio)}–{corta(d.hora_fim)}</strong>
                {tipo === 'presencial' && <span className="tiny muted">{academias.find((a) => a.id === d.academia_id)?.nome || 'Qualquer academia'}</span>}
              </div>
              <button type="button" className="btn btn-line btn-sm" onClick={() => rodar(supabase.from('disponibilidade').delete().eq('id', d.id), 'Não foi possível remover.')}>Remover</button>
            </div>
          ))}
          <NovaJanela tipo={tipo} academias={academias} onSalvar={(linhas) => rodar(supabase.from('disponibilidade').insert(linhas), 'Não foi possível salvar. Confira os horários.')} />
        </section>
      ))}

      <section className="stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 18 }}>Academias</h2>
        {academias.length === 0 && <div className="empty">Cadastre as academias onde você atende presencialmente.</div>}
        {academias.map((a) => (
          <div key={a.id} className="card row" style={{ padding: '12px 16px', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div className="stack" style={{ minWidth: 0, flex: 1 }}>
              <strong className="small">{a.nome}</strong>
              {a.endereco && <span className="tiny muted">{a.endereco}</span>}
            </div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-line btn-sm" onClick={() => rodar(supabase.from('academias').update({ ativo: !a.ativo }).eq('id', a.id), 'Não foi possível atualizar.')}>
                {a.ativo ? 'Ocultar' : 'Mostrar'}
              </button>
              <BotaoApagar titulo={`Apagar a academia ${a.nome}?`}
                detalhe="Os horários presenciais liberados só para ela também saem. Isso não pode ser desfeito."
                onConfirmar={() => apagarAcademia(a)} />
            </div>
          </div>
        ))}
        <NovaAcademia onSalvar={(dados) => rodar(supabase.from('academias').insert({ ...dados, ordem: academias.length }), 'Não foi possível salvar a academia.')} />
      </section>

      <section className="stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 18 }}>Folgas e bloqueios</h2>
        <p className="small muted">Nesses períodos ninguém consegue marcar horário.</p>
        {bloqueios.map((b) => {
          const [i, f] = lerPeriodo(b.periodo);
          return (
            <div key={b.id} className="card row" style={{ padding: '12px 16px', justifyContent: 'space-between', gap: 8 }}>
              <div className="stack">
                <strong className="small">{dataHora(i)} até {dataHora(f)}</strong>
                {b.motivo && <span className="tiny muted">{b.motivo}</span>}
              </div>
              <button type="button" className="btn btn-line btn-sm" onClick={() => rodar(supabase.from('bloqueios').delete().eq('id', b.id), 'Não foi possível remover.')}>Remover</button>
            </div>
          );
        })}
        <NovoBloqueio onSalvar={(dados) => rodar(supabase.from('bloqueios').insert(dados), 'Não foi possível salvar a folga.')} />
      </section>
    </div>
  );
}

function NovaJanela({ tipo, academias, onSalvar }) {
  const [dias, setDias] = useState([]);
  const [ini, setIni] = useState('');
  const [fim, setFim] = useState('');
  const [academia, setAcademia] = useState('');
  const valido = dias.length > 0 && ini && fim && fim > ini;
  const alternar = (i) => setDias(dias.includes(i) ? dias.filter((x) => x !== i) : [...dias, i]);

  return (
    <form className="card stack" style={{ gap: 12 }} onSubmit={(e) => {
      e.preventDefault(); if (!valido) return;
      onSalvar(dias.map((d) => ({ tipo, dia_semana: d, hora_inicio: ini, hora_fim: fim, academia_id: tipo === 'presencial' && academia ? academia : null })));
      setDias([]); setIni(''); setFim('');
    }}>
      <strong className="small">Liberar horário</strong>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }} role="group" aria-label="Dias da semana">
        {[1, 2, 3, 4, 5, 6, 0].map((i) => (
          <button key={i} type="button" className="chip" aria-pressed={dias.includes(i)} onClick={() => alternar(i)}>{SEMANA[i]}</button>
        ))}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <label className="field" style={{ flex: 1 }}>Das<input className="input" type="time" step="900" value={ini} onChange={(e) => setIni(e.target.value)} /></label>
        <label className="field" style={{ flex: 1 }}>Até<input className="input" type="time" step="900" value={fim} onChange={(e) => setFim(e.target.value)} /></label>
      </div>
      {tipo === 'presencial' && (
        <label className="field">Academia
          <select className="input" value={academia} onChange={(e) => setAcademia(e.target.value)}>
            <option value="">Qualquer academia</option>
            {academias.filter((a) => a.ativo).map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </select>
        </label>
      )}
      {ini && fim && fim <= ini && <span className="error">O fim precisa ser depois do início.</span>}
      <button type="submit" className="btn btn-ink" disabled={!valido}>Salvar horário</button>
    </form>
  );
}

function NovaAcademia({ onSalvar }) {
  const [nome, setNome] = useState('');
  const [endereco, setEndereco] = useState('');
  return (
    <form className="card stack" style={{ gap: 12 }} onSubmit={(e) => {
      e.preventDefault(); if (!nome.trim()) return;
      onSalvar({ nome: nome.trim(), endereco: endereco.trim() || null }); setNome(''); setEndereco('');
    }}>
      <strong className="small">Nova academia</strong>
      <label className="field">Nome<input className="input" placeholder="Ex.: Smart Fit Jardins" value={nome} onChange={(e) => setNome(e.target.value)} /></label>
      <label className="field">Endereço <span className="hint">(opcional)</span><input className="input" value={endereco} onChange={(e) => setEndereco(e.target.value)} /></label>
      <button type="submit" className="btn btn-ink" disabled={!nome.trim()}>Adicionar academia</button>
    </form>
  );
}

function NovoBloqueio({ onSalvar }) {
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [motivo, setMotivo] = useState('');
  const valido = de && (!ate || ate >= de);
  return (
    <form className="card stack" style={{ gap: 12 }} onSubmit={(e) => {
      e.preventDefault(); if (!valido) return;
      const fimDia = ate || de;
      const fimExclusivo = new Date(new Date(`${fimDia}T00:00:00-03:00`).getTime() + 86400000).toISOString();
      onSalvar({ periodo: `[${de}T00:00:00-03:00,${fimExclusivo})`, motivo: motivo.trim() || null });
      setDe(''); setAte(''); setMotivo('');
    }}>
      <strong className="small">Nova folga</strong>
      <div className="row" style={{ gap: 8 }}>
        <label className="field" style={{ flex: 1 }}>De<input className="input" type="date" value={de} onChange={(e) => setDe(e.target.value)} /></label>
        <label className="field" style={{ flex: 1 }}>Até <span className="hint">(opcional)</span><input className="input" type="date" value={ate} onChange={(e) => setAte(e.target.value)} /></label>
      </div>
      <label className="field">Motivo <span className="hint">(opcional)</span><input className="input" value={motivo} onChange={(e) => setMotivo(e.target.value)} /></label>
      <button type="submit" className="btn btn-ink" disabled={!valido}>Bloquear dias</button>
    </form>
  );
}
