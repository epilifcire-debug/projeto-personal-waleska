// Assinatura EFCsys com link para o site e, quando pedido, a versão logo abaixo
// (serve para conferir se o deploy e o cache atualizaram).
export const SITE_EFCSYS = 'https://www.efcsys.com';

export function LinkEfcsys() {
  return <a href={SITE_EFCSYS} target="_blank" rel="noopener" className="sign-link">by: efcsys</a>;
}

export default function Assinatura({ versao = true, extra = null, style }) {
  return (
    <footer className="sign" style={style}>
      <div><LinkEfcsys />{extra}</div>
      {versao && <div className="sign-versao">v{__APP_VERSION__}</div>}
    </footer>
  );
}
