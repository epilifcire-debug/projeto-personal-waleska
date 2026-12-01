import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { mensagemErro } from '../lib/util';

export default function Login() {
  const nav = useNavigate();
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);

  async function entrar(e) {
    e.preventDefault();
    if (entrando) return;
    setEntrando(true); setErro('');
    try {
      // Aceita nome de usuário OU e-mail
      let email = login.trim();
      if (!email.includes('@')) {
        const { data, error } = await supabase.rpc('email_para_login', { p_login: email });
        if (error) throw error;
        if (!data) throw new Error('Invalid login');
        email = data;
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
      if (error) throw error;
      nav('/painel', { replace: true });
    } catch (err) {
      setErro(mensagemErro(err));
    } finally {
      setEntrando(false);
    }
  }

  return (
    <main className="wrap stack" style={{ minHeight: '100dvh', paddingTop: 88, paddingBottom: 24 }}>
      <div className="stack" style={{ gap: 8 }}>
        <img src="/fotos/logo-waleska.png" alt="Waleska Melo · Personal Trainer" width="140" height="124" style={{ width: 140, height: 'auto' }} />
        <h1 style={{ fontSize: 30, marginTop: 8 }}>Painel</h1>
        <p className="muted">Entre para editar a página, ver a agenda e os interessados.</p>
      </div>

      <form className="stack" style={{ gap: 16, marginTop: 32 }} onSubmit={entrar}>
        <label className="field">Usuário ou e-mail
          <input className="input" autoComplete="username" autoCapitalize="none" required value={login} onChange={(e) => setLogin(e.target.value)} />
        </label>
        <label className="field">Senha
          <input className="input" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        {erro && <p className="error" role="alert">{erro}</p>}
        <button className="btn btn-ink" type="submit" disabled={entrando} style={{ minHeight: 52, marginTop: 4 }}>
          {entrando ? 'Entrando…' : 'Entrar'}
        </button>
        <Link to="/" className="small" style={{ alignSelf: 'center', minHeight: 44, display: 'flex', alignItems: 'center' }}>Ver página pública</Link>
      </form>

      <div className="row tiny muted" style={{ marginTop: 'auto', justifyContent: 'space-between', paddingTop: 32 }}>
        <span>by: efcsys</span>
        <span>v{__APP_VERSION__}</span>
      </div>
    </main>
  );
}
