import { dataBr, diasAte, isoDia } from './util';

// Situação do pacote do aluno (etiqueta, cores e frase do cartão)
export function situacao(a, hoje = isoDia(new Date())) {
  if (!a.vencimento) return { chave: 'sem-pacote', label: 'Sem pacote', bg: 'var(--tag)', ink: 'var(--cover-ink)', texto: 'Ainda não fechou um pacote' };
  const d = diasAte(a.vencimento, hoje);
  if (!a.ativo) return { chave: 'inativo', label: 'Inativo', bg: 'var(--mute-bg)', ink: 'var(--mute-ink)', texto: d < 0 ? `Venceu em ${dataBr(a.vencimento)}` : `Pacote até ${dataBr(a.vencimento)}` };
  if (d < 0) return { chave: 'vencido', label: 'Vencido', bg: 'var(--warn-bg)', ink: 'var(--erro)', texto: `Venceu há ${-d} dia${d === -1 ? '' : 's'} (${dataBr(a.vencimento)})` };
  if (d === 0) return { chave: 'vencendo', label: 'Vence hoje', bg: 'var(--warn-bg)', ink: 'var(--warn-ink)', texto: `Vence hoje (${dataBr(a.vencimento)})` };
  if (d <= 7) return { chave: 'vencendo', label: `${d} dia${d === 1 ? '' : 's'}`, bg: 'var(--info-bg)', ink: 'var(--info-ink)', texto: `Vence em ${d} dia${d === 1 ? '' : 's'} (${dataBr(a.vencimento)})` };
  return { chave: 'em-dia', label: 'Em dia', bg: 'var(--ok-bg)', ink: 'var(--ok-ink)', texto: `Vence em ${dataBr(a.vencimento)}` };
}

// Erro do banco ao salvar aluno → frase para a tela. O banco tem dois campos únicos: CPF e celular.
export function mensagemErroAluno(error, padrao) {
  if (error?.code === '23505') {
    const t = `${error.message || ''} ${error.details || ''}`;
    if (t.includes('celular')) return 'Já existe um aluno com esse celular. Procure o nome na lista e toque em Editar.';
    if (t.includes('cpf')) return 'Já existe um aluno com esse CPF.';
    return 'Já existe um aluno com esses dados.';
  }
  return padrao;
}

// Tabela ainda não criada: o Postgres diz 42P01, a API do Supabase (PostgREST) diz PGRST205.
export const faltaTabela = (error) => error?.code === '42P01' || error?.code === 'PGRST205';
