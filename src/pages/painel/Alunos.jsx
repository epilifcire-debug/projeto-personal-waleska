import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import {
  cpfValido, dataBr, diasAte, isoDia, linkWhats, mascaraCpf, mascaraTelefone, soDigitos, somarMeses, telefoneBanco
} from '../../lib/util';
import BotaoApagar, { apagarLinha } from '../../components/Apagar';

function situacao(a) {
  if (!a.vencimento) return { chave: 'sem-pacote', label: 'Sem pacote', bg: 'var(--tag)', ink: 'var(--cover-ink)', texto: 'Ainda não fechou um pacote' };
  if (!a.ativo) return { chave: 'inativo', label: 'Inativo', bg: 'var(--mute-bg)', ink: 'var(--mute-ink)', texto: `Venceu em ${dataBr(a.vencimento)}` };
  const d = diasAte(a.vencimento);
  if (d < 0) return { chave: 'vencido', label: 'Vencido', bg: 'var(--warn-bg)', ink: 'var(--erro)', texto: `Venceu há ${-d} dia${d === -1 ? '' : 's'} (${dataBr(a.vencimento)})` };
  if (d === 0) return { chave: 'vencendo', label: 'Vence hoje', bg: 'var(--warn-bg)', ink: 'var(--warn-ink)', texto: `Vence hoje (${dataBr(a.vencimento)})` };
  if (d <= 7) return { chave: 'vencendo', label: `${d} dia${d === 1 ? '' : 's'}`, bg: 'var(--info-bg)', ink: 'var(--info-ink)', texto: `Vence em ${d} dia${d === 1 ? '' : 's'} (${dataBr(a.vencimento)})` };
  return { chave: 'em-dia', label: 'Em dia', bg: 'var(--ok-bg)', ink: 'var(--ok-ink)', texto: `Vence em ${dataBr(a.vencimento)}` };
}

const FILTROS = [['todos', 'Todos'], ['sem-pacote', 'Sem pacote'], ['vencido', 'Vencidos'], ['vencendo', 'Vencendo'], ['em-dia', 'Em dia'], ['inativo', 'Inativos']];
const OBJETIVOS = ['Emagrecimento', 'Ganho de massa', 'Condicionamento', 'Saúde e qualidade de vida', 'Outro'];

export default function Alunos() {
  const [alunos, setAlunos] = useState(null);
  const [filtro, setFiltro] = useState('todos');
  const [busca, setBusca] = useState('');
  const [editando, setEditando] = useState(null); // null = fechado, {} = novo, aluno = editar
  const [erro, setErro] = useState('');

  async function carregar() {
    const { data, error } = await supabase.from('alunos').select('*').order('vencimento', { nullsFirst: false });
    if (error) setErro(error.code === '42P01' ? 'Falta criar a tabela de alunos: rode o supabase/alunos.sql no Supabase.' : 'Não foi possível carregar os alunos.');
    setAlunos(data || []);
  }
  useEffect(() => { carregar(); }, []);

  async function rodar(promessa, msg) {
    setErro('');
    const { error } = await promessa;
    if (error) { setErro(error.code === '23505' ? 'Já existe um aluno com esse CPF.' : msg); return false; }
    carregar();
    return true;
  }

  const lista = (alunos || []).map((a) => ({ ...a, sit: situacao(a) }));
  const q = busca.trim().toLowerCase();
  const visiveis = lista
    .filter((a) => filtro === 'todos' ? a.ativo : a.sit.chave === filtro)
    .filter((a) => !q || a.nome.toLowerCase().includes(q) || (a.cpf || '').includes(soDigitos(q) || '#'));
  const conta = (k) => lista.filter((a) => a.sit.chave === k).length;

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
        <h1 style={{ fontSize: 26 }}>Alunos</h1>
        {!editando && <button type="button" className="btn btn-acc btn-sm" onClick={() => setEditando({})}>Novo aluno</button>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        {[['Vencidos', conta('vencido')], ['Vencem em 7 dias', conta('vencendo')], ['Sem pacote', conta('sem-pacote')], ['Ativos com pacote', lista.filter((a) => a.ativo && a.vencimento).length]].map(([r, v]) => (
          <div key={r} className="card stack" style={{ padding: 12, gap: 2 }}>
            <span className="tiny muted">{r}</span>
            <strong style={{ fontSize: 22 }}>{alunos ? v : '…'}</strong>
          </div>
        ))}
      </div>

      {erro && <p className="error" role="alert">{erro}</p>}

      {editando && (
        <FormAluno inicial={editando} onCancelar={() => setEditando(null)}
          onSalvar={async (dados) => {
            const ok = editando.id
              ? await rodar(supabase.from('alunos').update(dados).eq('id', editando.id), 'Não foi possível salvar o aluno.')
              : await rodar(supabase.from('alunos').insert(dados), 'Não foi possível cadastrar o aluno.');
            if (ok) setEditando(null);
          }} />
      )}

      <label className="field">Buscar
        <input className="input" type="search" placeholder="Nome ou CPF" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>

      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {FILTROS.map(([k, r]) => (
          <button key={k} type="button" className="chip" aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{r}</button>
        ))}
      </div>

      {alunos === null && <p className="muted small" aria-live="polite">Carregando…</p>}
      {alunos && visiveis.length === 0 && (
        <div className="empty">{lista.length === 0 ? 'Nenhum aluno cadastrado ainda. Toque em "Novo aluno".' : 'Nenhum aluno nesse filtro.'}</div>
      )}

      <div className="list-row">
        {visiveis.map((a) => (
          <article key={a.id} className="card stack" style={{ gap: 8, padding: 16 }}>
            <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
              <strong>{a.nome}</strong>
              <span className="status" style={{ background: a.sit.bg, color: a.sit.ink }}>{a.sit.label}</span>
            </div>
            <span className="small" style={{ color: 'var(--body)' }}>{a.sit.texto}</span>
            {a.objetivo && <span className="tiny" style={{ color: 'var(--cover-ink)' }}>Objetivo: {a.objetivo}</span>}
            <span className="tiny muted">
              {a.celular ? mascaraTelefone(a.celular.replace(/^55/, '')) : 'Sem celular'}{a.cpf ? ` · CPF ${mascaraCpf(a.cpf)}` : ''}
            </span>
            {a.observacao && <p className="tiny muted" style={{ whiteSpace: 'pre-line' }}>{a.observacao}</p>}
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
              {a.celular && (
                <a className="btn btn-acc btn-sm" target="_blank" rel="noopener"
                  href={linkWhats(a.celular, a.vencimento
                    ? `Olá, ${a.nome.split(' ')[0]}! Passando para lembrar que o seu pacote de treinos ${diasAte(a.vencimento) < 0 ? 'venceu' : 'vence'} em ${dataBr(a.vencimento)}. Qualquer dúvida, me chama!`
                    : `Olá, ${a.nome.split(' ')[0]}! Vi que você marcou um horário comigo. Quer conversar sobre os pacotes de treino?`)}>
                  {a.vencimento ? 'Lembrar no WhatsApp' : 'Chamar no WhatsApp'}
                </a>
              )}
              {!a.vencimento && (
                <button type="button" className="btn btn-line btn-sm" onClick={() => { setEditando({ ...a, vencimento: somarMeses(isoDia(new Date())) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                  Fechou pacote
                </button>
              )}
              {a.ativo && a.vencimento && (
                <button type="button" className="btn btn-line btn-sm"
                  onClick={() => rodar(supabase.from('alunos').update({ vencimento: somarMeses(a.vencimento < isoDia(new Date()) ? isoDia(new Date()) : a.vencimento) }).eq('id', a.id), 'Não foi possível renovar.')}>
                  Pago · +1 mês
                </button>
              )}
              <button type="button" className="btn btn-line btn-sm" onClick={() => { setEditando(a); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Editar</button>
              <BotaoApagar titulo={`Apagar ${a.nome}?`} detalhe="Os dados do aluno somem do painel. Isso não pode ser desfeito."
                onConfirmar={async () => {
                  const falha = await apagarLinha('alunos', a.id);
                  if (falha) { setErro(falha === 'sem-permissao' ? 'O banco não deixou apagar. Confira se o seu usuário é admin.' : 'Não foi possível apagar o aluno.'); return false; }
                  carregar(); return true;
                }} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function FormAluno({ inicial, onSalvar, onCancelar }) {
  const [f, setF] = useState({
    nome: inicial.nome || '',
    cpf: inicial.cpf ? mascaraCpf(inicial.cpf) : '',
    celular: inicial.celular ? mascaraTelefone(inicial.celular.replace(/^55/, '')) : '',
    vencimento: inicial.id ? (inicial.vencimento || '') : somarMeses(isoDia(new Date())),
    objetivo: inicial.objetivo || '',
    observacao: inicial.observacao || '',
    ativo: inicial.ativo ?? true
  });
  const [salvando, setSalvando] = useState(false);
  const cpfOk = !f.cpf || cpfValido(f.cpf);
  const celOk = !f.celular || soDigitos(f.celular).length >= 10;
  const valido = f.nome.trim().length >= 2 && cpfOk && celOk;

  return (
    <form className="card stack" style={{ gap: 12 }} onSubmit={async (e) => {
      e.preventDefault(); if (!valido || salvando) return;
      setSalvando(true);
      await onSalvar({
        nome: f.nome.trim(), cpf: soDigitos(f.cpf) || null,
        celular: f.celular ? telefoneBanco(f.celular) : null,
        vencimento: f.vencimento || null, objetivo: f.objetivo || null, observacao: f.observacao.trim() || null, ativo: f.ativo
      });
      setSalvando(false);
    }}>
      <strong className="small">{inicial.id ? 'Editar aluno' : 'Novo aluno'}</strong>
      <label className="field">Nome<input className="input" required autoComplete="off" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></label>
      <label className="field">CPF
        <input className="input" inputMode="numeric" placeholder="000.000.000-00" value={f.cpf} onChange={(e) => setF({ ...f, cpf: mascaraCpf(e.target.value) })} />
        {!cpfOk && soDigitos(f.cpf).length === 11 && <span className="error">CPF inválido. Confira os números.</span>}
      </label>
      <label className="field">Celular (WhatsApp)
        <input className="input" type="tel" inputMode="tel" placeholder="(79) 99999-9999" value={f.celular} onChange={(e) => setF({ ...f, celular: mascaraTelefone(e.target.value) })} />
      </label>
      <label className="field">Objetivo
        <select className="input" value={f.objetivo} onChange={(e) => setF({ ...f, objetivo: e.target.value })}>
          <option value="">Não informado</option>
          {[...new Set([...OBJETIVOS, f.objetivo].filter(Boolean))].map((o) => <option key={o}>{o}</option>)}
        </select>
      </label>
      <label className="field">Vencimento do pacote <span className="hint">(vazio = ainda não fechou pacote)</span>
        <input className="input" type="date" value={f.vencimento} onChange={(e) => setF({ ...f, vencimento: e.target.value })} />
      </label>
      <label className="field">Observação <span className="hint">(opcional: pacote, valor, horário…)</span>
        <textarea className="input" maxLength={500} value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} />
      </label>
      {inicial.id && (
        <label className="row small" style={{ gap: 8 }}>
          <input type="checkbox" checked={f.ativo} onChange={(e) => setF({ ...f, ativo: e.target.checked })} /> Aluno ativo
        </label>
      )}
      <div className="row" style={{ gap: 8 }}>
        <button type="submit" className="btn btn-ink" style={{ flex: 1 }} disabled={!valido || salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        <button type="button" className="btn btn-line" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  );
}
