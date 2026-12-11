import { useEffect, useRef, useState } from 'react';
import { LinkEfcsys } from './Assinatura';

// Registra o service worker e avisa quando sai versão nova do app.
// Nunca recarrega sozinho: só depois do "Atualizar agora".
export default function AvisoAtualizacao() {
  const [nova, setNova] = useState(null); // { sw, versao }
  const [atualizando, setAtualizando] = useState(false);
  const pediu = useRef(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
    const sw = navigator.serviceWorker;
    const recarregar = () => { if (pediu.current) { pediu.current = false; location.reload(); } };
    sw.addEventListener('controllerchange', recarregar);

    const oferecer = (w) => {
      const canal = new MessageChannel();
      canal.port1.onmessage = (e) => {
        // a página já está na versão nova (abriu depois do deploy): só troca o service worker, sem aviso
        if (e.data === __APP_VERSION__) w.postMessage('SKIP_WAITING');
        else setNova({ sw: w, versao: e.data });
      };
      w.postMessage('VERSAO', [canal.port2]);
    };

    let reg;
    const verificar = () => { if (document.visibilityState === 'visible') reg?.update().catch(() => {}); };
    sw.register('/sw.js').then((r) => {
      reg = r;
      if (r.waiting && sw.controller) oferecer(r.waiting);
      r.addEventListener('updatefound', () => {
        const w = r.installing;
        w?.addEventListener('statechange', () => { if (w.state === 'installed' && sw.controller) oferecer(w); });
      });
    }).catch(() => {});
    document.addEventListener('visibilitychange', verificar);
    const t = setInterval(verificar, 30 * 60 * 1000);
    return () => { sw.removeEventListener('controllerchange', recarregar); document.removeEventListener('visibilitychange', verificar); clearInterval(t); };
  }, []);

  if (!nova) return null;
  return (
    <aside className="aviso-atualizacao" role="status" aria-live="polite">
      <b>Versão nova disponível</b>
      <span className="muted small">v{__APP_VERSION__} → v{nova.versao}</span>
      <div className="aviso-acoes">
        <button type="button" className="btn btn-acc" disabled={atualizando}
          onClick={() => { setAtualizando(true); pediu.current = true; nova.sw.postMessage('SKIP_WAITING'); }}>
          {atualizando ? 'Atualizando…' : 'Atualizar agora'}
        </button>
        {!atualizando && <button type="button" className="btn btn-line" onClick={() => setNova(null)}>Depois</button>}
      </div>
      <span className="tiny muted" style={{ textAlign: 'center' }}><LinkEfcsys /></span>
    </aside>
  );
}
