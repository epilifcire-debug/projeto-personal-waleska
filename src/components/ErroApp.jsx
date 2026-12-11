import { Component } from 'react';
import Assinatura from './Assinatura';

// Se algum erro de tela acontecer, mostra a página de erro do app em vez de tela branca.
export default class ErroApp extends Component {
  constructor(props) { super(props); this.state = { erro: false }; }
  static getDerivedStateFromError() { return { erro: true }; }
  componentDidCatch(e) { console.error(e); }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <TelaSistema titulo="Pausa rápida entre as séries" texto="Algo não carregou direito. Nenhum horário marcado foi perdido."
        acao="Tentar de novo" onAcao={() => { window.location.href = '/'; }} />
    );
  }
}

// Layout das telas de sistema (erro, 404): faixa, selo lilás, título, frase e uma ação.
export function TelaSistema({ titulo, texto, acao, onAcao }) {
  return (
      <div className="stack" style={{ minHeight: '100dvh' }}>
        <div style={{ height: 140, background: 'var(--cover)' }} aria-hidden="true" />
        <main className="wrap stack" style={{ gap: 12 }}>
          <div style={{ width: 96, height: 96, marginTop: -48, borderRadius: 48, background: 'var(--acc)', color: 'var(--acc-ink)', border: '4px solid var(--bg)', display: 'grid', placeItems: 'center' }} aria-hidden="true">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" /></svg>
          </div>
          <h1 style={{ fontSize: 28, marginTop: 12 }}>{titulo}</h1>
          <p style={{ color: 'var(--body)' }}>{texto}</p>
          <button type="button" className="btn btn-acc" style={{ marginTop: 12 }} onClick={onAcao}>{acao}</button>
        </main>
        <Assinatura style={{ marginTop: 'auto' }} />
      </div>
  );
}
