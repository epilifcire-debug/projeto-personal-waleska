import { Routes, Route, Navigate } from 'react-router-dom';
import { configurado } from './lib/supabase';
import Publica from './pages/Publica';
import Login from './pages/Login';
import Painel from './pages/painel/Painel';

export default function App() {
  if (!configurado) {
    return (
      <div className="wrap stack" style={{ padding: '80px 20px', gap: 8 }}>
        <h1 style={{ fontSize: 24 }}>Falta configurar o Supabase</h1>
        <p className="muted">Cadastre SUPABASE_URL e SUPABASE_ANON_KEY nas variáveis de ambiente e reinicie o app.</p>
      </div>
    );
  }
  return (
    <Routes>
      <Route path="/" element={<Publica />} />
      <Route path="/login" element={<Login />} />
      <Route path="/painel/*" element={<Painel />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
