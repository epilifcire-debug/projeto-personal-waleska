-- Dados do perfil tirados do Instagram @treinadora_waleska (bio pública).
-- Rode uma vez; depois ela edita tudo pelo painel (Página > Sobre você).
update public.perfil set
  nome      = 'Waleska Melo',
  titulo    = 'Professora de LPO · Personal trainer',
  cref      = '004619-G/SE',
  bio       = 'Pós-graduada em ciências do LPO. Saúde • Força • Performance.',
  whatsapp  = '5579988476016',
  instagram = '@treinadora_waleska'
where id = 1;
