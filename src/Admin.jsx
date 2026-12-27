import { useCallback, useEffect, useState } from 'react'
import { api, DEMO, enviar } from './api.js'
import Texto from './Texto.jsx'
import { dataLonga, GRUPOS, hojeLocal, norm, TIPO_UM } from './util.js'

const STATUS = { publicado: 'Publicado', rascunho: 'Rascunho', oculto: 'Oculto' }

export default function Admin({ aoMudar }) {
  const [s, setS] = useState(null), [d, setD] = useState(null), [aba, setAba] = useState('comentarios'), [msg, setMsg] = useState(null)
  const falha = useCallback(e => { if (e.codigo === 401) setS(x => ({ ...x, logado: false })); setMsg({ ruim: true, t: e.message }) }, [])
  const ler = useCallback(() => api('painel').then(setD).catch(falha), [falha])
  useEffect(() => { api('sessao').then(setS).catch(e => setS({ erro: e.message })) }, [])
  useEffect(() => { if (s?.logado) { setMsg(null); ler() } }, [s?.logado, ler])
  const agir = (r, corpo, texto) => api(r, corpo).then(async x => { await ler(); aoMudar(); setMsg({ t: typeof texto === 'function' ? texto(x) : texto }); return true }).catch(e => { falha(e); return false })
  if (!s) return <main className="aviso"><p>Carregando…</p></main>
  if (s.erro) return <main className="aviso"><h1>O painel não abriu</h1><p>{s.erro}</p></main>
  if (!s.logado) return <Entrada criar={s.criar_senha} pronto={setS} aviso={msg} />
  if (!d) return <main className="aviso"><p>{msg?.t || 'Carregando…'}</p></main>
  const pend = d.comentarios.filter(c => c.status === 'pendente').length, rasc = d.itens.filter(i => i.status === 'rascunho').length
  const abas = [['comentarios', 'Comentários', pend], ['blog', 'Blog', 0], ['itens', 'Publicações e projetos', rasc], ['novidades', 'Atualização automática', 0], ['perfil', 'Perfil e links', 0]]
  const p = { d, agir, falha }
  return <div className="painel">
    <header><h1>Painel</h1><a href="#conteudo">Ver o site</a><button className="link" onClick={() => api('sair', {}).then(() => { setD(null); setS({ logado: false }) })}>Sair</button></header>
    {DEMO && <p className="nota">Prévia do painel. Pode mexer à vontade: ao recarregar a página, tudo volta ao início.</p>}
    <nav>{abas.map(([k, n, c]) => <button key={k} aria-current={aba === k ? 'page' : undefined} onClick={() => { setAba(k); setMsg(null) }}>{n}{c > 0 && <i>{c}</i>}</button>)}</nav>
    {msg && <p role="status" className={'msg' + (msg.ruim ? ' ruim' : '')}>{msg.t}</p>}
    <main>{aba === 'comentarios' ? <Comentarios {...p} /> : aba === 'blog' ? <Blog {...p} /> : aba === 'itens' ? <Itens {...p} /> : aba === 'novidades' ? <Novidades {...p} /> : <Perfil {...p} />}</main>
  </div>
}

function Entrada({ criar, pronto, aviso }) {
  const [e, setE] = useState(aviso?.t || '')
  const ir = ev => { ev.preventDefault(); const v = Object.fromEntries(new FormData(ev.currentTarget)); if (criar && v.senha !== v.repete) return setE('As duas senhas estão diferentes.'); api(criar ? 'criar-senha' : 'entrar', v).then(pronto).catch(x => setE(x.message)) }
  return <main className="aviso"><form className="form" onSubmit={ir}>
    <h1>{criar ? 'Crie a senha do painel' : 'Entrar no painel'}</h1>
    {DEMO ? <p>Esta é a prévia, sem senha.</p> : <>
      {criar && <><label htmlFor="chave">Chave que está no arquivo config.php</label><input id="chave" name="chave" required autoComplete="off" /></>}
      <label htmlFor="senha">{criar ? 'Nova senha (8 caracteres ou mais)' : 'Senha'}</label><input id="senha" name="senha" type="password" required autoComplete={criar ? 'new-password' : 'current-password'} />
      {criar && <><label htmlFor="repete">Repita a senha</label><input id="repete" name="repete" type="password" required autoComplete="new-password" /></>}</>}
    <button className="bt">{criar ? 'Criar senha' : 'Entrar'}</button><p role="status" className="erro">{e}</p><a href="#conteudo">Voltar ao site</a>
  </form></main>
}

/* Exclusão em dois toques, sem janelas do navegador. */
function Excluir({ fazer, texto = 'Excluir' }) {
  const [c, setC] = useState(false)
  return c ? <><button className="bt perigo" onClick={fazer}>Confirmar exclusão</button><button className="link" onClick={() => setC(false)}>Cancelar</button></> : <button className="link" onClick={() => setC(true)}>{texto}</button>
}

function Comentarios({ d, agir }) {
  const [f, setF] = useState('pendente'), l = d.comentarios.filter(c => c.status === f)
  return <>
    <div className="filtros"><button aria-pressed={f === 'pendente'} onClick={() => setF('pendente')}>Aguardando aprovação</button><button aria-pressed={f === 'aprovado'} onClick={() => setF('aprovado')}>Publicados</button></div>
    {!l.length && <p>{f === 'pendente' ? 'Nenhum comentário esperando por você.' : 'Nenhum comentário publicado ainda.'}</p>}
    <ul className="lista">{l.map(c => { const post = c.post_id && d.posts.find(p => +p.id === +c.post_id); return <li key={c.id}>
      <p className="quem"><b>{c.nome}</b> {c.vinculo && `(${c.vinculo})`} em {post ? `“${post.titulo}”` : 'Mural'}, {dataLonga(+c.criado)}{+c.destaque ? <span className="selo">Em destaque</span> : ''}</p>
      <p>{c.mensagem}</p>
      <div className="acoes">{f === 'pendente' ? <><button className="bt" onClick={() => agir('comentario', { id: c.id, status: 'aprovado', destaque: 0 }, 'Comentário aprovado.')}>Aprovar</button><button className="bt vazado" onClick={() => agir('comentario', { id: c.id, status: 'aprovado', destaque: 1 }, 'Comentário aprovado e destacado.')}>Aprovar e destacar</button></>
        : <><button className="bt vazado" onClick={() => agir('comentario', { id: c.id, status: 'aprovado', destaque: +c.destaque ? 0 : 1 }, +c.destaque ? 'Destaque retirado.' : 'Comentário destacado.')}>{+c.destaque ? 'Tirar destaque' : 'Destacar'}</button><button className="link" onClick={() => agir('comentario', { id: c.id, status: 'pendente' }, 'Comentário retirado do site.')}>Tirar do site</button></>}
        <Excluir fazer={() => agir('comentario', { id: c.id, status: 'excluir' }, 'Comentário excluído.')} /></div>
    </li> })}</ul>
  </>
}

const Campo = ({ r, k, v, set, area, ...x }) => <><label htmlFor={'c-' + k}>{r}</label>{area ? <textarea id={'c-' + k} rows={area} value={v[k] ?? ''} onChange={e => set({ ...v, [k]: e.target.value })} {...x} /> : <input id={'c-' + k} value={v[k] ?? ''} onChange={e => set({ ...v, [k]: e.target.value })} {...x} />}</>

function Imagem({ r, v, k, set, falha }) {
  const [c, setC] = useState(false)
  const pegar = e => { const a = e.target.files[0]; if (!a) return; setC(true); enviar('imagem', a).then(x => set(o => ({ ...o, [k]: x.caminho }))).catch(falha).finally(() => setC(false)); e.target.value = '' }
  return <div className="imagem"><label htmlFor={'i-' + k}>{r}</label>{v[k] && <img src={v[k]} alt="" />}<input id={'i-' + k} type="file" accept="image/jpeg,image/png,image/webp" onChange={pegar} />{c && <span>Enviando…</span>}{v[k] && <button type="button" className="link" onClick={() => set(o => ({ ...o, [k]: '' }))}>Remover imagem</button>}</div>
}

function Blog({ d, agir, falha }) {
  const [v, set] = useState(null), [ver, setVer] = useState(false)
  const salvar = status => agir('post', { ...v, status }, status === 'publicado' ? 'Texto publicado.' : 'Rascunho salvo.').then(ok => ok && set(null))
  if (v) return <form className="form largo" onSubmit={e => { e.preventDefault(); salvar('publicado') }}>
    <h2>{v.id ? 'Editar texto' : 'Novo texto'}</h2>
    <Campo r="Título" k="titulo" v={v} set={set} required maxLength="200" /><Campo r="Resumo que aparece na lista" k="resumo" v={v} set={set} maxLength="300" /><Campo r="Data" k="data" v={v} set={set} type="date" />
    <Imagem r="Imagem de capa (opcional)" k="capa" v={v} set={set} falha={falha} />
    {ver ? <Texto t={v.conteudo} /> : <><Campo r="Texto" k="conteudo" v={v} set={set} area="16" required /><p className="dica">Deixe uma linha em branco entre os parágrafos. Use ## para subtítulo, **negrito**, *itálico*, - para lista e [texto](https://link) para link.</p></>}
    <div className="acoes"><button className="bt">Publicar</button><button type="button" className="bt vazado" onClick={() => salvar('rascunho')}>Salvar rascunho</button><button type="button" className="link" onClick={() => setVer(!ver)}>{ver ? 'Voltar a escrever' : 'Ver como fica'}</button><button type="button" className="link" onClick={() => set(null)}>Cancelar</button></div>
  </form>
  return <><button className="bt" onClick={() => { setVer(false); set({ titulo: '', resumo: '', conteudo: '', capa: '', data: hojeLocal() }) }}>Escrever novo texto</button>
    <ul className="lista">{d.posts.map(p => <li key={p.id}><p><b>{p.titulo}</b><span className="selo">{STATUS[p.status]}</span></p><p className="quem">{dataLonga(p.data)}</p><div className="acoes"><button className="bt vazado" onClick={() => { setVer(false); set(p) }}>Editar</button><Excluir fazer={() => agir('post-excluir', { id: p.id }, 'Texto excluído.')} /></div></li>)}</ul></>
}

function Itens({ d, agir }) {
  const [v, set] = useState(null), [q, setQ] = useState(''), [g, setG] = useState(d.itens.some(i => i.status === 'rascunho') ? 'rascunho' : '')
  const l = d.itens.filter(i => (!g || (STATUS[g] ? i.status === g : i.grupo === g)) && norm(i.titulo).includes(norm(q)))
  const mudar = (i, status, t) => agir('item', { ...i, status }, t)
  if (v) return <form className="form largo" onSubmit={e => { e.preventDefault(); agir('item', { ...v, premios: v.pr.split('\n') }, 'Salvo.').then(ok => ok && set(null)) }}>
    <h2>{v.id ? 'Editar' : 'Adicionar'}</h2>
    <label htmlFor="c-grupo">O que é</label><select id="c-grupo" value={v.grupo} onChange={e => set({ ...v, grupo: e.target.value, tipo: { publicacao: 'artigo', projeto: 'estudantil', site: 'Site' }[e.target.value] })}>{Object.entries(GRUPOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
    {v.grupo === 'publicacao' && <><label htmlFor="c-tipo">Tipo</label><select id="c-tipo" value={v.tipo} onChange={e => set({ ...v, tipo: e.target.value })}>{Object.entries(TIPO_UM).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></>}
    {v.grupo === 'site' && <Campo r="Tipo (Site, Aplicativo…)" k="tipo" v={v} set={set} />}
    <Campo r="Título" k="titulo" v={v} set={set} required /><Campo r="Ano" k="ano" v={v} set={set} type="number" min="1990" max="2100" required />
    {v.grupo === 'publicacao' ? <><Campo r="Autores, separados por ponto e vírgula" k="autores" v={v} set={set} placeholder="Ferreira, Wellington Miarro; Sobrenome, Nome" /><Campo r="Revista, livro ou evento" k="veiculo" v={v} set={set} /><Campo r="Volume e páginas" k="detalhe" v={v} set={set} placeholder="v. 16, p. 10-25" /><Campo r="DOI" k="doi" v={v} set={set} placeholder="10.0000/exemplo" /></>
      : <><Campo r="Descrição" k="resumo" v={v} set={set} area="4" /><Campo r="Prêmios, um por linha" k="pr" v={v} set={set} area="3" placeholder="1º lugar na FECINTEC 2027" /><Campo r="Link do GitHub" k="repo" v={v} set={set} type="url" /></>}
    <Campo r="Link para abrir" k="url" v={v} set={set} type="url" />
    <label className="marca-ok"><input type="checkbox" checked={!!+v.destaque} onChange={e => set({ ...v, destaque: e.target.checked ? 1 : 0 })} />Dar destaque</label>
    <label htmlFor="c-status">Situação</label><select id="c-status" value={v.status} onChange={e => set({ ...v, status: e.target.value })}>{Object.entries(STATUS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
    <div className="acoes"><button className="bt">Salvar</button><button type="button" className="link" onClick={() => set(null)}>Cancelar</button></div>
  </form>
  return <>
    <button className="bt" onClick={() => set({ grupo: 'publicacao', tipo: 'artigo', titulo: '', ano: new Date().getFullYear(), pr: '', status: 'publicado', destaque: 0 })}>Adicionar publicação ou projeto</button>
    <div className="filtros">{[['', 'Tudo'], ['rascunho', 'Rascunhos para aprovar'], ...Object.entries(GRUPOS), ['oculto', 'Ocultos']].map(([k, n]) => <button key={k} aria-pressed={g === k} onClick={() => setG(k)}>{n}</button>)}</div>
    <input type="search" aria-label="Buscar pelo título" placeholder="Buscar pelo título" value={q} onChange={e => setQ(e.target.value)} />
    {!l.length && <p>Nada nesta lista.</p>}
    <ul className="lista">{l.map(i => <li key={i.id}><p><b>{i.titulo}</b><span className="selo">{STATUS[i.status]}</span></p><p className="quem">{GRUPOS[i.grupo]}, {i.ano}{{ orcid: ', veio do ORCID', github: ', veio do GitHub', lattes: ', veio do Lattes', robo: ', veio do robô' }[i.origem]}</p>
      <div className="acoes">{i.status !== 'publicado' && <button className="bt" onClick={() => mudar(i, 'publicado', 'Publicado no site.')}>Publicar</button>}<button className="bt vazado" onClick={() => set({ ...i, pr: i.premios.join('\n') })}>Editar</button>{i.status !== 'oculto' && <button className="link" onClick={() => mudar(i, 'oculto', 'Retirado do site.')}>Ocultar</button>}</div></li>)}</ul>
  </>
}

function Novidades({ d, agir, falha }) {
  const [c, setC] = useState(''), u = d.ultima_sinc
  const conta = x => x.novos.length ? `Entraram ${x.novos.length}: ${x.novos.join('; ')}` : x.erros?.length ? `Nada novo. ${x.erros.join('. ')}.` : 'Tudo em dia. Nenhuma novidade.'
  const lattes = async e => { const a = e.target.files[0]; e.target.value = ''; if (!a) return; setC('l'); try { const x = await enviar('lattes', a); await agir('auto', { ligado: d.auto_publicar }, conta(x)) } catch (z) { falha(z) } setC('') }
  return <div className="blocos">
    <section><h2>ORCID e GitHub</h2><p>Uma vez por dia o site procura trabalhos novos no seu ORCID e repositórios novos no seu GitHub. Repositórios chegam como rascunho.</p>
      {u && <p className="quem">Última busca: {new Date(u.quando).toLocaleString('pt-BR')}. {conta(u)}</p>}
      <label className="marca-ok"><input type="checkbox" checked={d.auto_publicar} onChange={e => agir('auto', { ligado: e.target.checked }, e.target.checked ? 'Novas publicações entram direto no site.' : 'Novas publicações vão esperar sua aprovação.')} />Publicar trabalhos do ORCID e do Lattes sem esperar minha aprovação</label>
      <button className="bt" disabled={!!c} onClick={async () => { setC('s'); await agir('sincronizar', {}, conta); setC('') }}>{c === 's' ? 'Buscando…' : 'Buscar agora'}</button></section>
    <section><h2>Currículo Lattes</h2><p>O Lattes não permite leitura automática. No Lattes, exporte o currículo em XML e envie o arquivo aqui. O site inclui só o que ainda não tem.</p>
      <label htmlFor="xml">Arquivo do Lattes (XML ou ZIP)</label><input id="xml" type="file" accept=".xml,.zip" onChange={lattes} disabled={!!c} />{c === 'l' && <p>Lendo o currículo…</p>}</section>
  </div>
}

function Perfil({ d, agir, falha }) {
  const [v, set] = useState(d.perfil)
  return <form className="form largo" onSubmit={e => { e.preventDefault(); agir('perfil', v, 'Perfil salvo.') }}>
    <Imagem r="Sua foto (aparece em Trajetória)" k="foto" v={v} set={set} falha={falha} />
    <Campo r="Frase de abertura" k="frase" v={v} set={set} area="3" maxLength="300" /><Campo r="E-mail de contato (fica visível no site)" k="email" v={v} set={set} type="email" />
    {[['lattes', 'Lattes'], ['scholar', 'Google Acadêmico'], ['orcid', 'ORCID'], ['linkedin', 'LinkedIn'], ['github', 'GitHub'], ['instagram', 'Instagram']].map(([k, n]) => <Campo key={k} r={n} k={k} v={v} set={set} type="url" />)}
    <div className="acoes"><button className="bt">Salvar perfil</button></div>
  </form>
}
