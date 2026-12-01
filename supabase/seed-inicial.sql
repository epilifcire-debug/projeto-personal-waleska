-- Dados iniciais reais do projeto (rodar uma vez, depois do schema.sql).
-- Preços ficam "sob consulta" até a Waleska passar os valores; edite pelo painel.

insert into public.servicos (titulo, modalidade, descricao, beneficios, preco_centavos, periodicidade, agendavel, duracao_min, ordem)
values
  ('Consultoria online', 'online',
   'Você marca um horário e a gente conversa por chamada de vídeo no WhatsApp, de onde você estiver.',
   array['Horário marcado na agenda', 'Chamada de vídeo pelo WhatsApp', 'Treino montado para a sua rotina'],
   null, 'avulso', true, 60, 0),
  ('Treino individual presencial', 'presencial_individual',
   'Você escolhe a academia, o dia e o horário livre, e eu te encontro lá.',
   array['Escolha da academia', 'Horário marcado na agenda', 'Correção de postura e técnica'],
   null, 'avulso', true, 60, 1);

-- Academias e horários: cadastrar pelo painel (aba Horários) quando ela confirmar.
