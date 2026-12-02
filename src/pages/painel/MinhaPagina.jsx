import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { mascaraTelefone, preco, soDigitos, telefoneBanco, usuarioInstagram } from '../../lib/util';

const MODALIDADES = { online: 'Online (vídeo no WhatsApp)', presencial_individual: 'Presencial individual', presencial_grupo: 'Presencial em grupo', consultoria: 'Consultoria', outro: 'Outro' };
const PERIODOS = { avulso: 'Avulso', semanal: 'Semanal', mensal: 'Mensal', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' };

export default function MinhaPagina() {
  const [perfil, setPerfil] = useState(null);
  const [servicos, setServicos] = useState([]);
  const [links, setLinks] = useState([]);
  const [depoimentos, setDepoimentos] = useState([]);
  const [aviso, setAviso] = useState({ tipo: '', texto: '' });

  async function carregar() {
    const [p, s, l, d] = await Promise.all([
      supabase.from('perfil').select('*').eq('id', 1).maybeSingle(),
      supabase.from('servicos').select('*').order('ordem'),
      supabase.from('links').select('*').order('ordem'),
      supabase.from('depoimentos').select('*').order('ordem')
    ]);
    setPerfil(p.data ? { ...p.data, whatsapp: p.data.whatsapp ? mascaraTelefone(p.data.whatsapp.replace(/^55/, '')) : '' } : {});
    setServicos(s.data || []); setLinks(l.data || []); setDepoimentos(d.data || []);
  }
  useEffect(() => { carregar(); }, []);

  async function rodar(promessa, ok) {
    setAviso({ tipo: '', texto: '' });
    const { error } = await promessa;
    if (error) setAviso({ tipo: 'erro', texto: 'Não foi possível salvar. Confira os campos e tente de novo.' });
    else { if (ok) setAviso({ tipo: 'ok', texto: ok }); carregar(); }
  }

  async function enviarFoto(arquivo, campo) {
    if (!arquivo) return;
    if (arquivo.size > 5 * 1024 * 1024) { setAviso({ tipo: 'erro', texto: 'A imagem precisa ter até 5 MB.' }); return; }
    const ext = (arquivo.name.split('.').pop() || 'jpg').toLowerCase();
    const caminho = `${campo}-${Date.now()}.${ext}`;
    setAviso({ tipo: 'ok', texto: 'Enviando imagem…' });
    const { error } = await supabase.storage.from('fotos').upload(caminho, arquivo, { contentType: arquivo.type || 'image/jpeg', cacheControl: '31536000' });
    if (error) { console.error(error); setAviso({ tipo: 'erro', texto: `Não foi possível enviar a imagem (${error.message}).` }); return; }
    const url = supabase.storage.from('fotos').getPublicUrl(caminho).data.publicUrl;
    setPerfil((p) => ({ ...p, [campo]: url }));
    rodar(supabase.from('perfil').update({ [campo]: url }).eq('id', 1), 'Imagem atualizada.');
  }

  if (!perfil) return <p className="muted small" aria-live="polite">Carregando…</p>;
  const campo = (k) => ({ value: perfil[k] || '', onChange: (e) => setPerfil({ ...perfil, [k]: e.target.value }) });

  return (
    <div className="stack" style={{ gap: 28 }}>
      <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
        <h1 style={{ fontSize: 26 }}>Minha página</h1>
        <a className="btn btn-line btn-sm" href="/" target="_blank" rel="noopener">Ver página</a>
      </div>
      {aviso.texto && <p className={aviso.tipo === 'erro' ? 'error' : 'small'} role="status" style={aviso.tipo === 'ok' ? { color: 'var(--ok-ink)', fontWeight: 600 } : undefined}>{aviso.texto}</p>}

      <form className="card stack" style={{ gap: 14 }} onSubmit={(e) => {
        e.preventDefault();
        const w = soDigitos(perfil.whatsapp);
        rodar(supabase.from('perfil').update({
          nome: perfil.nome?.trim() || 'Personal Trainer', titulo: perfil.titulo || null, cref: perfil.cref || null, bio: perfil.bio || null,
          whatsapp: w ? telefoneBanco(w) : null, instagram: usuarioInstagram(perfil.instagram) ? '@' + usuarioInstagram(perfil.instagram) : null, cidade: perfil.cidade || null,
          mensagem_whatsapp: perfil.mensagem_whatsapp || null
        }).eq('id', 1), 'Dados salvos.');
      }}>
        <h2 style={{ fontSize: 18 }}>Sobre você</h2>
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          <Foto rotulo="Foto" url={perfil.foto_url} redonda onArquivo={(f) => enviarFoto(f, 'foto_url')} />
          <div className="stack" style={{ gap: 6 }}>
            <Foto rotulo="Capa" url={perfil.capa_url} onArquivo={(f) => enviarFoto(f, 'capa_url')} />
            {perfil.capa_url && (
              <button type="button" className="btn btn-line btn-sm" onClick={() => { setPerfil({ ...perfil, capa_url: null }); rodar(supabase.from('perfil').update({ capa_url: null }).eq('id', 1), 'Capa padrão (padrão WM) de volta.'); }}>
                Usar capa padrão
              </button>
            )}
            <span className="tiny muted">Ideal: imagem larga, 1600×600.</span>
          </div>
        </div>
        <label className="field">Nome<input className="input" required {...campo('nome')} /></label>
        <label className="field">Título<input className="input" placeholder="Personal Trainer · Emagrecimento e força" {...campo('titulo')} /></label>
        <label className="field">CREF<input className="input" placeholder="000000-G/SE" {...campo('cref')} /></label>
        <label className="field">Bio<textarea className="input" maxLength={500} {...campo('bio')} /></label>
        <label className="field">WhatsApp
          <input className="input" type="tel" inputMode="tel" value={perfil.whatsapp || ''} onChange={(e) => setPerfil({ ...perfil, whatsapp: mascaraTelefone(e.target.value) })} />
        </label>
        <label className="field">Mensagem pronta do WhatsApp<input className="input" {...campo('mensagem_whatsapp')} /></label>
        <label className="field">Instagram<input className="input" placeholder="@seuperfil" autoCapitalize="none" {...campo('instagram')} /><span className="hint">Pode colar o @ ou o link do perfil.</span></label>
        <label className="field">Cidade<input className="input" {...campo('cidade')} /></label>
        <button type="submit" className="btn btn-ink">Salvar dados</button>
      </form>

      <section className="stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 18 }}>Serviços</h2>
        {servicos.map((s) => (
          <EditorServico key={s.id} inicial={s}
            onSalvar={(d) => rodar(supabase.from('servicos').update(d).eq('id', s.id), 'Serviço salvo.')}
            onApagar={() => rodar(supabase.from('servicos').update({ ativo: !s.ativo }).eq('id', s.id))} />
        ))}
        <EditorServico novo inicial={{ titulo: '', modalidade: 'online', descricao: '', beneficios: [], preco_centavos: null, periodicidade: 'avulso', duracao_min: 60, agendavel: true, destaque: false }}
          onSalvar={(d) => rodar(supabase.from('servicos').insert({ ...d, ordem: servicos.length }), 'Serviço criado.')} />
      </section>

      <section className="stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 18 }}>Links extras</h2>
        {links.map((l) => (
          <div key={l.id} className="card row" style={{ padding: '12px 16px', justifyContent: 'space-between', gap: 8 }}>
            <div className="stack" style={{ minWidth: 0 }}>
              <strong className="small">{l.rotulo}</strong>
              <span className="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.url}</span>
            </div>
            <button type="button" className="btn btn-line btn-sm" onClick={() => rodar(supabase.from('links').delete().eq('id', l.id))}>Remover</button>
          </div>
        ))}
        <NovoLink onSalvar={(d) => rodar(supabase.from('links').insert({ ...d, ordem: links.length }), 'Link adicionado.')} />
      </section>

      <section className="stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 18 }}>Depoimentos</h2>
        <p className="small muted">Só aparecem na página os marcados como autorizados pelo aluno.</p>
        {depoimentos.map((d) => (
          <div key={d.id} className="card stack" style={{ padding: '12px 16px', gap: 8 }}>
            <strong className="small">{d.nome_aluno}</strong>
            <p className="small" style={{ color: 'var(--body)' }}>{d.texto}</p>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-line btn-sm" onClick={() => rodar(supabase.from('depoimentos').update({ autorizado: !d.autorizado }).eq('id', d.id))}>
                {d.autorizado ? 'Autorizado · tirar' : 'Marcar como autorizado'}
              </button>
              <button type="button" className="btn btn-line btn-sm" onClick={() => rodar(supabase.from('depoimentos').delete().eq('id', d.id))}>Remover</button>
            </div>
          </div>
        ))}
        <NovoDepoimento onSalvar={(d) => rodar(supabase.from('depoimentos').insert({ ...d, ordem: depoimentos.length }), 'Depoimento adicionado.')} />
      </section>
    </div>
  );
}

function Foto({ rotulo, url, redonda, onArquivo }) {
  return (
    <label className="stack small" style={{ gap: 6, fontWeight: 600, cursor: 'pointer', position: 'relative' }}>
      {rotulo}
      <span style={{ width: redonda ? 88 : 160, height: 88, borderRadius: redonda ? 44 : 12, background: 'var(--tag)', overflow: 'hidden', border: '1px solid var(--line)' }}>
        {url && <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
      </span>
      <span className="tiny" style={{ color: 'var(--acc)' }}>Trocar imagem</span>
      <input type="file" accept="image/*" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} onChange={(e) => { onArquivo(e.target.files?.[0]); e.target.value = ''; }} />
    </label>
  );
}

function EditorServico({ inicial, novo, onSalvar, onApagar }) {
  const [aberto, setAberto] = useState(false);
  const [s, setS] = useState({ ...inicial, beneficiosTxt: (inicial.beneficios || []).join('\n'), precoTxt: inicial.preco_centavos != null ? String(inicial.preco_centavos / 100).replace('.', ',') : '' });
  const set = (k) => (e) => setS({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  if (!aberto) {
    return novo
      ? <button type="button" className="btn btn-line" onClick={() => setAberto(true)}>Adicionar serviço</button>
      : (
        <div className="card row" style={{ padding: '12px 16px', justifyContent: 'space-between', gap: 8, opacity: inicial.ativo ? 1 : 0.6 }}>
          <div className="stack" style={{ minWidth: 0 }}>
            <strong className="small">{inicial.titulo}{inicial.ativo ? '' : ' (oculto)'}</strong>
            <span className="tiny muted">{MODALIDADES[inicial.modalidade]} · {preco(inicial.preco_centavos)}</span>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn btn-line btn-sm" onClick={() => setAberto(true)}>Editar</button>
            <button type="button" className="btn btn-line btn-sm" onClick={onApagar}>{inicial.ativo ? 'Ocultar' : 'Mostrar'}</button>
          </div>
        </div>
      );
  }

  return (
    <form className="card stack" style={{ gap: 12 }} onSubmit={(e) => {
      e.preventDefault();
      const p = s.precoTxt.trim() ? Math.round(parseFloat(s.precoTxt.replace(/\./g, '').replace(',', '.')) * 100) : null;
      onSalvar({
        titulo: s.titulo.trim(), modalidade: s.modalidade, descricao: s.descricao || null,
        beneficios: s.beneficiosTxt.split('\n').map((x) => x.trim()).filter(Boolean),
        preco_centavos: Number.isFinite(p) ? p : null, periodicidade: s.periodicidade,
        duracao_min: Number(s.duracao_min) || 60, agendavel: s.agendavel, destaque: s.destaque
      });
      setAberto(false);
    }}>
      <strong className="small">{novo ? 'Novo serviço' : 'Editar serviço'}</strong>
      <label className="field">Nome<input className="input" required value={s.titulo} onChange={set('titulo')} /></label>
      <label className="field">Tipo
        <select className="input" value={s.modalidade} onChange={set('modalidade')}>
          {Object.entries(MODALIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="field">Descrição<textarea className="input" value={s.descricao || ''} onChange={set('descricao')} /></label>
      <label className="field">Benefícios <span className="hint">(um por linha)</span><textarea className="input" value={s.beneficiosTxt} onChange={set('beneficiosTxt')} /></label>
      <div className="row" style={{ gap: 8 }}>
        <label className="field" style={{ flex: 1 }}>Preço (R$) <span className="hint">vazio = sob consulta</span><input className="input" inputMode="decimal" value={s.precoTxt} onChange={set('precoTxt')} /></label>
        <label className="field" style={{ flex: 1 }}>Cobrança
          <select className="input" value={s.periodicidade} onChange={set('periodicidade')}>
            {Object.entries(PERIODOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      <label className="field">Duração do horário (min)<input className="input" type="number" min="15" max="240" step="5" value={s.duracao_min} onChange={set('duracao_min')} /></label>
      <label className="row small" style={{ gap: 8 }}><input type="checkbox" checked={s.agendavel} onChange={set('agendavel')} /> Aluno marca horário na agenda</label>
      <label className="row small" style={{ gap: 8 }}><input type="checkbox" checked={s.destaque} onChange={set('destaque')} /> Destacar na página</label>
      <div className="row" style={{ gap: 8 }}>
        <button type="submit" className="btn btn-ink" style={{ flex: 1 }}>Salvar</button>
        <button type="button" className="btn btn-line" onClick={() => setAberto(false)}>Cancelar</button>
      </div>
    </form>
  );
}

function NovoLink({ onSalvar }) {
  const [rotulo, setRotulo] = useState('');
  const [url, setUrl] = useState('');
  const valido = rotulo.trim() && /^https?:\/\//i.test(url.trim());
  return (
    <form className="card stack" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); if (!valido) return; onSalvar({ rotulo: rotulo.trim(), url: url.trim() }); setRotulo(''); setUrl(''); }}>
      <strong className="small">Novo link</strong>
      <label className="field">Texto do botão<input className="input" value={rotulo} onChange={(e) => setRotulo(e.target.value)} /></label>
      <label className="field">Endereço<input className="input" type="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} /></label>
      <button type="submit" className="btn btn-ink" disabled={!valido}>Adicionar link</button>
    </form>
  );
}

function NovoDepoimento({ onSalvar }) {
  const [nome, setNome] = useState('');
  const [texto, setTexto] = useState('');
  const [autorizado, setAutorizado] = useState(false);
  return (
    <form className="card stack" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); if (!nome.trim() || !texto.trim()) return; onSalvar({ nome_aluno: nome.trim(), texto: texto.trim(), autorizado }); setNome(''); setTexto(''); setAutorizado(false); }}>
      <strong className="small">Novo depoimento</strong>
      <label className="field">Nome do aluno<input className="input" value={nome} onChange={(e) => setNome(e.target.value)} /></label>
      <label className="field">Depoimento<textarea className="input" value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
      <label className="row small" style={{ gap: 8 }}><input type="checkbox" checked={autorizado} onChange={(e) => setAutorizado(e.target.checked)} /> O aluno autorizou publicar</label>
      <button type="submit" className="btn btn-ink" disabled={!nome.trim() || !texto.trim()}>Adicionar depoimento</button>
    </form>
  );
}
