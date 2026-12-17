# Waleska · Personal Trainer

Página de link na bio do Instagram da personal Waleska, com agenda e painel.
Projeto EFCsys (padrão: [efcsys-skills](https://github.com/epilifcire-debug/efcsys-skills)).

## Contexto
- **Produto:** página pública (bio, serviços, depoimentos, links) + agendamento + painel.
- **Cliente:** Waleska, personal trainer (atende na Smart Fit).
- **Serviços:** consultoria online (chamada de vídeo pelo WhatsApp) e treino individual presencial (aluno escolhe a academia). Os dois têm horário marcado, com dias e horas separados para online e presencial. A agenda é uma só: nunca dois alunos no mesmo horário.
- **Stack:** Vite + React, Supabase (banco, auth, storage), servidor Node simples, PWA. Deploy na Shard Cloud pelo Dockerfile.
- **Papéis:** `admin_master` (Eric, acesso total) e `admin` (Waleska). O público não faz login.
- **Status:** v1.0.0 — aguardando academias, horários, preços, fotos e textos da cliente.

## Telas
| Rota | O que tem |
|---|---|
| `/` | Página pública. Serviço → academia (presencial) → dia → horário livre → nome/WhatsApp → pedido. Depois abre o WhatsApp dela com a mensagem pronta. |
| `/login` | Entra com **usuário ou e-mail**. Versão embaixo do "by: efcsys". |
| `/painel` | Leads (status novo/contatado/fechado/perdido, apagar), resumo de 30 dias. |
| `/painel/agenda` | Horários do dia: confirmar, recusar, realizado, faltou, cancelar, apagar. |
| `/painel/horarios` | Janelas de atendimento online e presencial, academias (ocultar ou apagar), folgas. |
| outra rota | Tela "não encontrada" do app, com resposta HTTP 404. |
| `/painel/alunos` | Alunos com nome, CPF, celular e vencimento do pacote: vencidos, vencendo em 7 dias, lembrete no WhatsApp, "Pago · +1 mês". |
| `/painel/pagina` | Dados da página, foto e capa, serviços, links e depoimentos. |

## Banco (Supabase)
1. SQL Editor → rodar `supabase/schema.sql` (se já rodou alguma versão antes, rode primeiro `supabase/limpar.sql`).
2. Rodar `supabase/protecao-envios.sql` e **depois** `supabase/seguranca.sql` (limites contra spam por número e por aparelho, e login protegido). Pode repetir, mas sempre nessa ordem: o `protecao-envios.sql` sozinho volta o limite antigo, sem o limite por aparelho.
3. Rodar `supabase/alunos.sql` (tabela de alunos; já está no schema.sql para instalações novas; pode repetir).
4. Rodar `supabase/seed-inicial.sql` (perfil e os dois serviços).
5. Authentication → Users → criar Eric e Waleska (Auto Confirm) → rodar `supabase/admin-master.sql`.

## Testes
- Banco: `bash tests/db/run.sh` (Postgres 16 local, nunca o Supabase de produção): alunos automáticos, login protegido e limites contra spam.
- Funções e servidor: `node --test tests/*.test.mjs` (sem instalar nada).

## Variáveis de ambiente (painel da Shard Cloud)
| Nome | Para quê |
|---|---|
| `SUPABASE_URL` | URL do projeto Supabase |
| `SUPABASE_ANON_KEY` | chave pública (anon) |
| `PORT` | porta do servidor: **80** na Shard Cloud (já vem no Dockerfile; não use 8080) |

Para rodar local: crie `.env.local` com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` e use `npm run dev`.

## Deploy (Shard Cloud)
Funciona dos dois jeitos: como **app Node** (a Shard roda `node server.js`, e o servidor gera o build sozinho na primeira inicialização de cada versão) ou como **imagem Docker** pelo Dockerfile.
Aplicação a partir deste repositório (branch `main`), Dockerfile na raiz, health check em `/health`, app escutando na porta 80. Precisa de no mínimo 512 MB para ter site público.

## Cores
Lilás #BF98E9 sobre preto, da marca Waleska Melo, definidas em `src/styles.css` (`:root`). Para testar outra paleta sem mexer no código, preencha `perfil.tema` no banco, ex.: `{"acc":"#2340FF","cover":"#FFD23F"}`.

## Versão
A cada envio, subir `version` no `package.json`. Ela aparece embaixo do "by: efcsys" (que leva para https://www.efcsys.com) no login, na página pública, no painel e nas telas de erro.
