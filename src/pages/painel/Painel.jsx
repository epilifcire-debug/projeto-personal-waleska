import { useEffect, useRef, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useStretchIndicator } from '../../lib/stretch';
import { supabase } from '../../lib/supabase';
import { IconeSair } from '../../components/Icones';
import Assinatura from '../../components/Assinatura';
import Leads from './Leads';
import Agenda from './Agenda';
import MinhaPagina from './MinhaPagina';
import Horarios from './Horarios';
import Alunos from './Alunos';

export default function Painel() {
  const nav = useNavigate();
  const [usuario, setUsuario] = useState(undefined); // undefined = carregando, null = sem acesso
  const tabsRef = useRef(null);
  const { pathname } = useLocation();
  // depende de `usuario` também: o menu só existe depois que o acesso carrega
  useStretchIndicator(tabsRef, `${pathname}|${Boolean(usuario)}`);

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { if (ativo) setUsuario(null); return; }
      const { data } = await supabase.from('usuarios').select('id,nome,username,papel').eq('id', session.user.id).maybeSingle();
      if (ativo) setUsuario(data || null);
    }
    carregar();
    const { data: sub } = supabase.auth.onAuthStateChange((evento) => { if (evento === 'SIGNED_OUT') setUsuario(null); });
    return () => { ativo = false; sub.subscription.unsubscribe(); };
  }, []);

  if (usuario === undefined) return <p className="wrap muted" style={{ paddingTop: 80 }} aria-live="polite">Carregando…</p>;
  if (usuario === null) return <SemAcesso />;

  async function sair() {
    await supabase.auth.signOut();
    nav('/login', { replace: true });
  }

  return (
    <div className="panel">
      <header className="wrap row" style={{ justifyContent: 'space-between', paddingTop: 20 }}>
        <div className="stack">
          <span className="tiny muted">Olá, {usuario.nome}{usuario.papel === 'admin_master' ? ' · Admin Master' : ''}</span>
          <strong style={{ fontSize: 18 }}>Painel</strong>
        </div>
        <button type="button" className="btn btn-icon" aria-label="Sair" onClick={sair}><IconeSair /></button>
      </header>
      <main className="panel-main wrap">
        <Routes>
          <Route index element={<Leads />} />
          <Route path="agenda" element={<Agenda />} />
          <Route path="pagina" element={<MinhaPagina />} />
          <Route path="horarios" element={<Horarios />} />
          <Route path="alunos" element={<Alunos />} />
          <Route path="*" element={<Navigate to="/painel" replace />} />
        </Routes>
        <Assinatura />
      </main>
      <div className="tabbar">
        <nav ref={tabsRef} aria-label="Seções do painel">
          <span className="stretch-ind" aria-hidden="true" />
          <NavLink to="/painel" end>Leads</NavLink>
          <NavLink to="/painel/agenda">Agenda</NavLink>
          <NavLink to="/painel/horarios">Horários</NavLink>
          <NavLink to="/painel/alunos">Alunos</NavLink>
          <NavLink to="/painel/pagina">Página</NavLink>
        </nav>
      </div>
    </div>
  );
}

function SemAcesso() {
  const nav = useNavigate();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (!data.session) nav('/login', { replace: true }); });
  }, [nav]);
  return (
    <div className="wrap stack" style={{ paddingTop: 80, gap: 12 }}>
      <h1 style={{ fontSize: 22 }}>Sem acesso ao painel</h1>
      <p className="muted">Seu usuário ainda não foi liberado. Peça ao administrador para cadastrar você.</p>
      <button type="button" className="btn btn-line" onClick={async () => { await supabase.auth.signOut(); nav('/login'); }}>Sair</button>
    </div>
  );
}
