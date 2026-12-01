import { Component } from 'react';

// Se algum erro de tela acontecer, mostra a página de erro do app em vez de tela branca.
export default class ErroApp extends Component {
  constructor(props) { super(props); this.state = { erro: false }; }
  static getDerivedStateFromError() { return { erro: true }; }
  componentDidCatch(e) { console.error(e); }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div className="stack" style={{ minHeight: '100dvh' }}>
        <div style={{ height: 140, background: 'var(--cover)' }} aria-hidden="true" />
        <main className="wrap stack" style={{ gap: 12 }}>
          <div style={{ width: 96, height: 96, marginTop: -48, borderRadius: 48, background: 'var(--acc)', border: '4px solid var(--bg)' }} aria-hidden="true" />
          <h1 style={{ fontSize: 28, marginTop: 12 }}>Pausa rápida entre as séries</h1>
          <p style={{ color: 'var(--body)' }}>Algo não carregou direito. Nenhum horário marcado foi perdido.</p>
          <button type="button" className="btn btn-acc" style={{ marginTop: 12 }} onClick={() => { window.location.href = '/'; }}>Tentar de novo</button>
        </main>
        <footer className="sign" style={{ marginTop: 'auto' }}>by: efcsys</footer>
      </div>
    );
  }
}
