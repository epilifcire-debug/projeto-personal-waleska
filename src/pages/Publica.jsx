import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Assinatura from '../components/Assinatura';
import { supabase } from '../lib/supabase';
import { aplicarTema, ehPresencial, linkWhats, preco, PERIODO, registrarEvento, usuarioInstagram } from '../lib/util';
import { IconeCheck, IconeInsta, IconeWhats } from '../components/Icones';
import Agendar from './Agendar';

export default function Publica() {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(false);
  const [servico, setServico] = useState(null);
  const [capaInteira, setCapaInteira] = useState(false);

  useEffect(() => {
    (async () => {
      const [perfil, servicos, academias, links, depoimentos, disp] = await Promise.all([
        supabase.from('perfil').select('*').eq('id', 1).maybeSingle(),
        supabase.from('servicos').select('*').eq('ativo', true).order('ordem'),
        supabase.from('academias').select('*').eq('ativo', true).order('ordem'),
        supabase.from('links').select('*').eq('ativo', true).order('ordem'),
        supabase.from('depoimentos').select('*').eq('ativo', true).eq('autorizado', true).order('ordem'),
        supabase.from('disponibilidade').select('tipo,dia_semana,academia_id').eq('ativo', true)
      ]);
      if (perfil.error || servicos.error) { setErro(true); return; }
      aplicarTema(perfil.data?.tema);
      if (perfil.data?.nome) document.title = `${perfil.data.nome} · Personal Trainer`;
      setDados({
        perfil: perfil.data || {}, servicos: servicos.data || [], academias: academias.data || [],
        links: links.data || [], depoimentos: depoimentos.data || [], disp: disp.data || []
      });
      registrarEvento('visita');
    })().catch(() => setErro(true));
  }, []);

  if (erro) return <div className="wrap" style={{ paddingTop: 80 }}><div className="empty">Não foi possível carregar a página agora. Tente de novo em instantes.</div></div>;
  if (!dados) return <Carregando />;

  const { perfil } = dados;
  const foto = perfil.foto_url || '/fotos/waleska-perfil.jpg';
  const capa = perfil.capa_url || '/fotos/capa.jpg';

  if (servico) {
    return <Agendar servico={servico} perfil={perfil} academias={dados.academias} disp={dados.disp} voltar={() => { setServico(null); window.scrollTo(0, 0); }} />;
  }

  const whats = perfil.whatsapp ? linkWhats(perfil.whatsapp, perfil.mensagem_whatsapp) : null;
  const instaUser = usuarioInstagram(perfil.instagram);
  const insta = instaUser ? `https://www.instagram.com/${instaUser}/` : null;

  return (
    <main>
      <div className="capa">
        {/* Capa larga preenche a área; imagem mais quadrada (ex.: logo) aparece inteira, sem cortar */}
        <img src={capa} alt="" onLoad={(e) => { const i = e.currentTarget; setCapaInteira(i.naturalWidth / i.naturalHeight < 1.6); }}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: capaInteira ? 'contain' : 'cover', padding: capaInteira ? '20px 20px 64px' : 0 }} />
        <div className="wrap" style={{ position: 'relative', height: '100%' }}>
          <div style={{ position: 'absolute', left: 20, bottom: -52, width: 108, height: 108, borderRadius: 54, border: '4px solid var(--bg)', background: 'var(--tag)', overflow: 'hidden' }}>
            <img src={foto} alt={`Foto de ${perfil.nome}`} width="108" height="108" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
        </div>
      </div>

      <div className="wrap stack" style={{ paddingTop: 64, gap: 10 }}>
        <h1 style={{ fontSize: 32, letterSpacing: '-0.5px' }}>{perfil.nome}</h1>
        <p style={{ fontWeight: 600, color: 'var(--acc)' }}>
          {perfil.titulo || 'Personal Trainer'}{perfil.cref ? ` · CREF ${perfil.cref}` : ''}
        </p>
        {perfil.bio && <p style={{ color: 'var(--body)', whiteSpace: 'pre-line' }}>{perfil.bio}</p>}
        {perfil.cidade && <p className="small muted">{perfil.cidade}</p>}
        <div className="row" style={{ gap: 8, paddingTop: 6 }}>
          <a href="#servicos" className="btn btn-acc" style={{ flex: 1 }}>Marcar horário</a>
          {whats && <a href={whats} target="_blank" rel="noopener" className="btn btn-icon" aria-label="Chamar no WhatsApp" onClick={() => registrarEvento('clique_whatsapp')}><IconeWhats /></a>}
          {insta && <a href={insta} target="_blank" rel="noopener" className="btn btn-icon" aria-label="Abrir Instagram"><IconeInsta /></a>}
        </div>
      </div>

      <section id="servicos" className="wrap stack" style={{ paddingTop: 40, gap: 14 }}>
        <h2 style={{ fontSize: 22 }}>Como posso te ajudar</h2>
        {dados.servicos.length === 0 && <div className="empty">Os serviços aparecem aqui assim que forem cadastrados.</div>}
        {dados.servicos.map((s) => (
          <article key={s.id} className="card stack" style={{ gap: 10, borderColor: s.destaque ? 'var(--acc)' : undefined }}>
            <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
              <span className="status" style={{ background: 'var(--tag)', color: 'var(--cover-ink)' }}>
                {ehPresencial(s) ? 'Presencial' : 'Online · vídeo no WhatsApp'}
              </span>
              <span style={{ fontWeight: 600 }}>{preco(s.preco_centavos)}{s.preco_centavos != null ? PERIODO[s.periodicidade] : ''}</span>
            </div>
            <h3 style={{ fontSize: 20 }}>{s.titulo}</h3>
            {s.descricao && <p className="small" style={{ color: 'var(--body)' }}>{s.descricao}</p>}
            {s.beneficios?.length > 0 && (
              <ul className="stack small" style={{ gap: 4, margin: 0, padding: 0, listStyle: 'none' }}>
                {s.beneficios.map((b) => (
                  <li key={b} className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                    <IconeCheck style={{ color: 'var(--acc)', marginTop: 4, flex: 'none' }} /><span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="btn btn-ink" onClick={() => { registrarEvento('clique_servico', s.id); setServico(s); window.scrollTo(0, 0); }}>
              {s.agendavel ? 'Escolher horário' : 'Tenho interesse'}
            </button>
          </article>
        ))}
      </section>

      {dados.depoimentos.length > 0 && (
        <section className="wrap stack" style={{ paddingTop: 40, gap: 12 }}>
          <h2 style={{ fontSize: 22 }}>Quem já treina comigo</h2>
          {dados.depoimentos.map((d) => (
            <figure key={d.id} className="card row" style={{ margin: 0, gap: 12, alignItems: 'flex-start' }}>
              <div style={{ width: 44, height: 44, borderRadius: 22, background: 'var(--tag)', flex: 'none', overflow: 'hidden' }}>
                {d.foto_url && <img src={d.foto_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
              </div>
              <div className="stack" style={{ gap: 2 }}>
                <blockquote className="small" style={{ margin: 0, color: 'var(--body)' }}>{d.texto}</blockquote>
                <figcaption className="small" style={{ fontWeight: 600 }}>{d.nome_aluno}</figcaption>
              </div>
            </figure>
          ))}
        </section>
      )}

      {dados.links.length > 0 && (
        <section className="wrap stack" style={{ paddingTop: 40, gap: 10 }}>
          <h2 style={{ fontSize: 22 }}>Mais links</h2>
          {dados.links.map((l) => (
            <a key={l.id} href={l.url} target="_blank" rel="noopener" className="btn btn-line" style={{ justifyContent: 'flex-start' }} onClick={() => registrarEvento('clique_link', l.id)}>
              {l.rotulo}
            </a>
          ))}
        </section>
      )}

      <Assinatura extra={<> · <Link to="/login" className="sign-link">Área da personal</Link></>} />
    </main>
  );
}

function Carregando() {
  return (
    <div aria-busy="true" aria-label="Carregando">
      <div style={{ height: 300, background: 'var(--cover)' }} />
      <div className="wrap stack" style={{ paddingTop: 64, gap: 12 }}>
        <div style={{ height: 30, width: '60%', borderRadius: 8, background: 'var(--off)' }} />
        <div style={{ height: 18, width: '40%', borderRadius: 8, background: 'var(--off)' }} />
        <div style={{ height: 64, borderRadius: 8, background: 'var(--off)' }} />
      </div>
    </div>
  );
}
