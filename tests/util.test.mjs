// node --test tests/   (sem dependências)
import './carregar-src.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const u = await import('../src/lib/util.js');
const al = await import('../src/lib/alunos.js');

test('CPF: máscara vai formando 000.000.000-00', () => {
  assert.equal(u.mascaraCpf('529'), '529');
  assert.equal(u.mascaraCpf('5299'), '529.9');
  assert.equal(u.mascaraCpf('5299822'), '529.982.2');
  assert.equal(u.mascaraCpf('52998224725'), '529.982.247-25');
  assert.equal(u.mascaraCpf('529.982.247-2599'), '529.982.247-25');
});

test('CPF: valida pelos dígitos verificadores', () => {
  assert.equal(u.cpfValido('529.982.247-25'), true);
  assert.equal(u.cpfValido('52998224725'), true);
  assert.equal(u.cpfValido('529.982.247-24'), false);
  assert.equal(u.cpfValido('111.111.111-11'), false);
  assert.equal(u.cpfValido('5299822472'), false);
  assert.equal(u.cpfValido(''), false);
});

test('somarMeses: +1 mês sem pular para o mês seguinte', () => {
  assert.equal(u.somarMeses('2027-01-31'), '2027-02-28');
  assert.equal(u.somarMeses('2028-01-31'), '2028-02-29');
  assert.equal(u.somarMeses('2027-03-31'), '2027-04-30');
  assert.equal(u.somarMeses('2026-12-17'), '2027-01-17');
  assert.equal(u.somarMeses('2026-12-17', 3), '2027-03-17');
});

test('diasAte e dataBr', () => {
  assert.equal(u.diasAte('2026-12-17', '2026-12-17'), 0);
  assert.equal(u.diasAte('2026-12-24', '2026-12-17'), 7);
  assert.equal(u.diasAte('2026-12-10', '2026-12-17'), -7);
  assert.equal(u.diasAte('2027-03-01', '2027-02-28'), 1);
  assert.equal(u.dataBr('2027-01-05'), '05/01/2027');
});

test('login bloqueado mostra a espera de 15 minutos', () => {
  assert.match(u.mensagemErro({ message: 'Muitas tentativas' }), /15 minutos/);
});

test('situação do aluno', () => {
  const hoje = '2026-12-17';
  const s = (a) => al.situacao({ ativo: true, ...a }, hoje);
  assert.equal(s({ vencimento: null }).chave, 'sem-pacote');
  assert.equal(s({ vencimento: '2026-12-10' }).chave, 'vencido');
  assert.equal(s({ vencimento: '2026-12-16' }).texto, 'Venceu há 1 dia (16/12/2026)');
  assert.equal(s({ vencimento: '2026-12-17' }).label, 'Vence hoje');
  assert.equal(s({ vencimento: '2026-12-18' }).label, '1 dia');
  assert.equal(s({ vencimento: '2026-12-24' }).chave, 'vencendo');
  assert.equal(s({ vencimento: '2026-12-25' }).chave, 'em-dia');
  assert.equal(s({ vencimento: '2026-12-10', ativo: false }).texto, 'Venceu em 10/12/2026');
  assert.equal(s({ vencimento: '2027-01-10', ativo: false }).texto, 'Pacote até 10/01/2027');
});

test('erro ao salvar aluno diz qual campo repetiu', () => {
  // mensagens iguais às do Postgres (conferidas em tests/db)
  const cel = { code: '23505', message: 'duplicate key value violates unique constraint "alunos_celular_uniq"', details: 'Key (celular)=(5579988887777) already exists.' };
  const cpf = { code: '23505', message: 'duplicate key value violates unique constraint "alunos_cpf_key"', details: 'Key (cpf)=(52998224725) already exists.' };
  assert.match(al.mensagemErroAluno(cel, 'x'), /celular/);
  assert.match(al.mensagemErroAluno(cpf, 'x'), /CPF/);
  assert.equal(al.mensagemErroAluno({ code: '42501' }, 'Não foi possível salvar.'), 'Não foi possível salvar.');
  assert.equal(al.faltaTabela({ code: 'PGRST205' }), true);
  assert.equal(al.faltaTabela({ code: '42P01' }), true);
  assert.equal(al.faltaTabela({ code: '23505' }), false);
});
