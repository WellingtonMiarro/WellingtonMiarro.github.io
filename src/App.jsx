import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, DEMO, ESTATICO } from './api.js'
import Mapa from './Mapa.jsx'
import Admin from './Admin.jsx'
import Texto from './Texto.jsx'
import { abnt, combina, dataLonga, linkDe, norm, rotulo, temasDe, TIPOS, TIPO_UM } from './util.js'

const SECOES = [['trajetoria', 'Trajetória'], ['mestrado', 'Mestrado'], ['estudantes', 'Estudantes'], ['publicacoes', 'Publicações'], ['sites', 'Sites'], ['blog', 'Blog'], ['mural', 'Mural']].filter(([id]) => !ESTATICO || id !== 'mural')
const LINKS = [['lattes', 'Currículo Lattes'], ['scholar', 'Google Acadêmico'], ['orcid', 'ORCID'], ['linkedin', 'LinkedIn'], ['github', 'GitHub'], ['instagram', 'Instagram @prof_miarro']]

const TRAJETORIA = [
  ['2026', 'reconhecimento', 'Projetos orientados premiados na FETECMS e na FECINTEC', 'Dois primeiros lugares na XVI FETECMS e melhor projeto de nível médio na FECINTEC.'],
  ['2026', 'formacao', 'Mestrado em Educação, em andamento', 'PPGEdu/FAED, UFMS. Orientação da Profª Drª Célia Regina de Carvalho.'],
  ['2026', 'formacao', 'Especialização em Práticas Pedagógicas, em andamento', 'Instituto Federal do Norte de Minas Gerais (IFNMG).'],
  ['2025', 'reconhecimento', 'Mapa de Experiências Inspiradoras do MEC', 'Reconhecimento em gestão e projetos pedagógicos de educação integral em tempo integral, com a SED/MS.'],
  ['2024', 'atuacao', 'Supervisor da Educação Profissional', 'EE Waldemir Barros da Silva, Campo Grande. Acompanha professores e coordena o Clube de Ciências.'],
  ['2023 a 2025', 'formacao', 'Formação pedagógica em Filosofia', 'FAVENI.'],
  ['2023 a 2024', 'atuacao', 'Coordenador', 'CEEP Hércules Maymone, Campo Grande.'],
  ['2022 a 2023', 'formacao', 'Três especializações', 'Docência para a Educação Profissional, Científica e Tecnológica (IFMS); Metodologias Ativas e Tecnologias Educacionais (Faculdade Focus); Desenvolvimento Web (Faculdade Focus).'],
  ['2022', 'atuacao', 'Professor na rede estadual', 'EE Waldemir Barros da Silva, Campo Grande.'],
  ['2021 a 2022', 'atuacao', 'Professor de Tecnologia', 'Sociedade Missionária Ebenézer, Anastácio.'],
  ['2018 a 2021', 'formacao', 'Tecnologia em Sistemas para Internet', 'IFMS, Campus Aquidauana.'],
  ['2016 a 2017', 'formacao', 'Técnico em Informática', 'IFMS, Campus Aquidauana.'],
]
const CONCEITOS = [
  ['Gamificação', 'Usar elementos de jogos, como desafios, regras claras, narrativa e retorno imediato, em situações que não são um jogo.', 'Kapp, Alves e Fardo'],
  ['Aprendizagem significativa', 'O conhecimento novo ganha sentido quando se liga ao que o estudante já sabe.', 'Ausubel e Moreira'],
  ['Educação profissional', 'Formar para o trabalho sem separar técnica, ciência e cultura: a formação humana integral.', 'Frigotto, Ciavatta e Ramos'],
  ['Saberes docentes', 'O que o professor sabe vem da formação, do currículo e da experiência em sala de aula.', 'Tardif, Nóvoa e Shulman'],
]

function useRota() {
  const ler = () => location.hash.slice(1)
  const [r, set] = useState(ler)
  useEffect(() => { const f = () => set(ler()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r
}

export default function App() {
  const rota = useRota()
  const [d, setD] = useState(null), [erro, setErro] = useState(''), [aberto, setAberto] = useState(null)
  const carregar = useCallback(() => api('tudo').then(x => {
    setD(x); setErro('')
    if (x.buscar_novidades) api('pulso', {}).then(p => p.novos && api('tudo').then(setD)).catch(() => {})
  }).catch(e => setErro(e.message)), [])
  useEffect(() => { carregar() }, [carregar])
  const tela = rota === 'admin' && !ESTATICO ? 'admin' : rota.startsWith('blog-') ? rota : 'inicio'
  const antes = useRef('')
  useEffect(() => {
    if (!d) return
    const behavior = antes.current === tela ? 'auto' : 'instant'; antes.current = tela
    if (tela !== 'inicio' || !rota) scrollTo({ top: 0, behavior })
    else document.getElementById(rota)?.scrollIntoView({ behavior })
  }, [rota, tela, !d])
  if (rota === 'admin' && !ESTATICO) return <Admin aoMudar={carregar} />
  if (erro) return <main className="aviso"><h1>O site não carregou</h1><p>{erro}</p><button className="bt" onClick={carregar}>Tentar de novo</button></main>
  if (!d) return <main className="aviso" aria-busy="true"><p>Carregando…</p></main>
  const post = rota.startsWith('blog-') && d.posts.find(p => 'blog-' + p.slug === rota)
  return <>
    <a className="pular" href="#conteudo">Pular para o conteúdo</a>
    <Topo />
    {rota.startsWith('blog-') ? <Leitura post={post} d={d} /> : <main id="conteudo">
      <Abertura d={d} abrir={setAberto} />
      <Trajetoria perfil={d.perfil} />
      <Mestrado />
      <Estudantes itens={d.itens} abrir={setAberto} />
      <Publicacoes itens={d.itens} perfil={d.perfil} abrir={setAberto} />
      <Sites itens={d.itens} perfil={d.perfil} abrir={setAberto} />
      <Blog posts={d.posts} />
      {!ESTATICO && <Mural comentarios={d.comentarios.filter(c => !c.post_id)} />}
    </main>}
    <Rodape perfil={d.perfil} />
    <Ficha item={aberto} fechar={() => setAberto(null)} />
  </>
}

function Topo() {
  const [menu, setMenu] = useState(false)
  return <header className="topo">
    <a className="marca" href="#conteudo" onClick={() => setMenu(false)}>Wellington Miarro</a>
    <button className="abre-menu" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}>{menu ? 'Fechar' : 'Menu'}</button>
    <nav id="menu" className={menu ? 'aberto' : ''}>{SECOES.map(([id, n]) => <a key={id} href={'#' + id} onClick={() => setMenu(false)}>{n}</a>)}<a href="#contato" onClick={() => setMenu(false)}>Contato</a></nav>
  </header>
}

function Abertura({ d, abrir }) {
  const [q, setQ] = useState(''), [tema, setTema] = useState(''), [grupo, setGrupo] = useState('')
  const campo = useRef(null)
  useEffect(() => {
    const f = e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); campo.current.focus() } }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])
  const ativo = q.trim() || tema || grupo
  const achados = useMemo(() => ativo ? d.itens.filter(i => (!q.trim() || combina(i, q)) && (!tema || temasDe(i).includes(tema)) && (!grupo || i.grupo === grupo)) : [], [d.itens, q, tema, grupo])
  const textos = q.trim() ? d.posts.filter(p => norm(p.titulo + ' ' + p.resumo + ' ' + p.conteudo).includes(norm(q.trim()))) : []
  const acesos = useMemo(() => ativo ? new Set(achados.map(i => i.id)) : null, [achados, ativo])
  const limpar = () => { setQ(''); setTema(''); setGrupo('') }
  const total = g => d.itens.filter(i => i.grupo === g).length
  return <section className="abertura">
    <div className="fala">
      <div className="nome"><h1>Wellington Miarro</h1></div>
      <p className="frase">{d.perfil.frase}</p>
      <div className="busca">
        <label htmlFor="busca">Buscar em tudo o que já publiquei e construí</label>
        <div className="busca-linha">
          <input id="busca" ref={campo} type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Tema, revista, ano ou coautor" autoComplete="off" enterKeyHint="search" />
          {ativo && <button onClick={limpar}>Limpar</button>}
        </div>
        <div className="legenda">
          {[['publicacao', 'publicações'], ['projeto', 'projetos'], ['site', 'sites']].map(([g, n]) =>
            <button key={g} className={'l-' + g} aria-pressed={grupo === g} onClick={() => setGrupo(grupo === g ? '' : g)}><i aria-hidden="true" />{total(g)} {n}</button>)}
        </div>
      </div>
      {ativo && <div className="achados">
        <p role="status">{achados.length + textos.length === 0 ? 'Nada encontrado. Tente uma palavra mais curta.' : `${achados.length + textos.length} ${achados.length + textos.length === 1 ? 'resultado' : 'resultados'}${tema ? ' em ' + tema : ''}`}</p>
        <ul>
          {textos.map(p => <li key={'p' + p.id}><a href={'#blog-' + p.slug}><b>{p.titulo}</b><span>Blog, {p.data.slice(0, 4)}</span></a></li>)}
          {achados.map(i => <li key={i.id}><button onClick={() => abrir(i)}><b>{i.titulo}</b><span>{rotulo(i)}, {i.ano}</span></button></li>)}
        </ul>
      </div>}
    </div>
    <div className="palco">
      <Mapa itens={d.itens} acesos={acesos} tema={tema} aoAbrir={abrir} aoTema={t => setTema(x => x === t ? '' : t)} />
      <p>Toque em um tema ou em um ponto do mapa.</p>
    </div>
  </section>
}

function Trajetoria({ perfil }) {
  const [f, setF] = useState('')
  return <section id="trajetoria" className="faixa">
    <div className="cabeca"><h2>Trajetória</h2>
      <div className="filtros">{[['', 'Tudo'], ['formacao', 'Formação'], ['atuacao', 'Atuação'], ['reconhecimento', 'Reconhecimento']].map(([v, n]) => <button key={v} aria-pressed={f === v} onClick={() => setF(v)}>{n}</button>)}</div>
    </div>
    <div className={'caminho' + (perfil.foto ? ' com-foto' : '')}>
      {perfil.foto && <img src={perfil.foto} alt="Wellington Miarro Ferreira" />}
      <ol>{TRAJETORIA.filter(t => !f || t[1] === f).map(([ano, tipo, t, p]) => <li key={t} className={tipo}><span className="quando">{ano}</span><div><h3>{t}</h3><p>{p}</p></div></li>)}</ol>
    </div>
  </section>
}

function Mestrado() {
  const [k, setK] = useState(0), [nome, desc, base] = CONCEITOS[k]
  return <section id="mestrado" className="faixa amarela">
    <h2>Pesquisa de mestrado</h2>
    <p className="tese">Gamificação e aprendizagem significativa na educação profissional: uma análise dos processos formativos em cursos técnicos</p>
    <div className="pesquisa">
      <div>
        <p>A pesquisa analisa as potencialidades e os limites da gamificação como estratégia que promove aprendizagem significativa em cursos técnicos de nível médio.</p>
        <dl>
          <dt>Programa</dt><dd>Pós-Graduação em Educação (PPGEdu/FAED), UFMS</dd>
          <dt>Orientadora</dt><dd>Profª Drª Célia Regina de Carvalho</dd>
          <dt>Grupo</dt><dd>GEPPETE, Prática Educativa e Tecnologia Educacional</dd>
          <dt>Situação</dt><dd>Em andamento desde março de 2026</dd>
        </dl>
      </div>
      <div className="conceitos">
        <p>As quatro ideias que sustentam o estudo</p>
        <div className="abas" role="tablist">{CONCEITOS.map(([n], i) => <button key={n} role="tab" id={'aba' + i} aria-controls="conceito" aria-selected={k === i} onClick={() => setK(i)}>{n}</button>)}</div>
        <div id="conceito" role="tabpanel" aria-labelledby={'aba' + k}><p>{desc}</p><p className="base">Base teórica: {base}</p></div>
      </div>
    </div>
  </section>
}

function Estudantes({ itens, abrir }) {
  const [so, setSo] = useState(false), [tudo, setTudo] = useState(false)
  const lista = itens.filter(i => i.grupo === 'projeto'), prem = lista.filter(i => i.premios.length)
  const lugar = i => Math.min(...i.premios.map(p => +(p.match(/^(\d+)º/)?.[1] || 99)))
  const vis = (so ? prem : lista).toSorted((a, b) => lugar(a) - lugar(b) || b.destaque - a.destaque)
  return <section id="estudantes" className="faixa">
    <div className="cabeca"><h2>Projetos com estudantes</h2>
      <div className="filtros"><button aria-pressed={!so} onClick={() => setSo(false)}>Todos ({lista.length})</button><button aria-pressed={so} onClick={() => setSo(true)}>Premiados ({prem.length})</button></div>
    </div>
    <p className="intro">Pesquisas e aplicativos de estudantes do ensino médio, feitos com a minha orientação. Em 2026, o Clube de Ciências da escola reuniu 28 estudantes em 15 projetos.</p>
    <ul className="projetos">{(tudo || so ? vis : vis.slice(0, 10)).map(i => { const l = lugar(i); return <li key={i.id} className={l < 99 ? 'l' + l : ''}>
      <button onClick={() => abrir(i)}>
        <span className="lugar">{l < 99 ? `${l}º` : ''}</span>
        <span><b>{i.titulo}</b><span className="resumo">{i.resumo}</span>{i.premios[0] && <span className="premio">{i.premios[0]}{i.premios.length > 1 && ` e mais ${i.premios.length - 1} ${i.premios.length > 2 ? 'reconhecimentos' : 'reconhecimento'}`}</span>}</span>
      </button></li> })}</ul>
    {!tudo && !so && vis.length > 10 && <div className="acoes"><button className="bt" onClick={() => setTudo(true)}>Mostrar todos os {vis.length}</button></div>}
  </section>
}

function Publicacoes({ itens, perfil, abrir }) {
  const [tipo, setTipo] = useState(''), [q, setQ] = useState(''), [tudo, setTudo] = useState(false)
  const pubs = itens.filter(i => i.grupo === 'publicacao')
  const vis = pubs.filter(i => (!tipo || i.tipo === tipo) && (!q || combina(i, q)))
  const ordem = Object.keys(TIPOS), corte = tudo || tipo || q ? vis : vis.toSorted((a, b) => ordem.indexOf(a.tipo) - ordem.indexOf(b.tipo)).slice(0, 9)
  const anos = [...new Set(corte.map(i => i.ano))].sort((a, b) => b - a)
  return <section id="publicacoes" className="faixa nevoa">
    <div className="cabeca"><h2>Publicações</h2><input type="search" aria-label="Filtrar publicações" placeholder="Filtrar publicações" value={q} onChange={e => setQ(e.target.value)} /></div>
    <div className="filtros"><button aria-pressed={!tipo} onClick={() => setTipo('')}>Todas ({pubs.length})</button>
      {ordem.map(t => [t, pubs.filter(i => i.tipo === t).length]).filter(x => x[1]).map(([t, n]) => <button key={t} aria-pressed={tipo === t} onClick={() => setTipo(t)}>{TIPOS[t]} ({n})</button>)}</div>
    {!vis.length && <p>Nenhuma publicação com esse filtro. <button className="link" onClick={() => { setQ(''); setTipo('') }}>Ver todas</button></p>}
    {anos.map(a => <div className="ano" key={a}><h3>{a}</h3><ul>{corte.filter(i => i.ano === a).map(i => <li key={i.id}><button onClick={() => abrir(i)}><b>{i.titulo}</b><span>{TIPO_UM[i.tipo] || 'Publicação'}{i.veiculo && `, ${i.veiculo}`}</span></button></li>)}</ul></div>)}
    <div className="acoes">{corte.length < vis.length && <button className="bt" onClick={() => setTudo(true)}>Mostrar todas as {vis.length}</button>}
      {perfil.scholar && <a className="bt vazado" href={perfil.scholar} target="_blank" rel="noopener">Perfil no Google Acadêmico</a>}
      {perfil.lattes && <a className="bt vazado" href={perfil.lattes} target="_blank" rel="noopener">Currículo Lattes</a>}</div>
  </section>
}

function Sites({ itens, perfil, abrir }) {
  const l = itens.filter(i => i.grupo === 'site')
  return <section id="sites" className="faixa tinta">
    <div className="cabeca"><h2>Sites e aplicativos</h2>{perfil.github && <a className="bt amarelo" href={perfil.github} target="_blank" rel="noopener">Ver o GitHub</a>}</div>
    <ul className="sites">{l.map(i => <li key={i.id} className={i.destaque ? 'maior' : ''}><button onClick={() => abrir(i)}><b>{i.titulo}</b><span>{i.resumo}</span><small>{i.tipo}, {i.ano}</small></button></li>)}</ul>
  </section>
}

function Blog({ posts }) {
  const [n, setN] = useState(5), [p, ...resto] = posts.slice(0, n)
  return <section id="blog" className="faixa">
    <h2>Blog sobre educação</h2>
    {!p ? <p>O primeiro texto ainda será publicado.</p> : <div className="blog">
      <a className="principal" href={'#blog-' + p.slug}>{p.capa && <img src={p.capa} alt="" />}<time dateTime={p.data}>{dataLonga(p.data)}</time><h3>{p.titulo}</h3><p>{p.resumo}</p></a>
      {!!resto.length && <ul>{resto.map(x => <li key={x.id}><a href={'#blog-' + x.slug}><time dateTime={x.data}>{dataLonga(x.data)}</time><b>{x.titulo}</b><span>{x.resumo}</span></a></li>)}</ul>}
    </div>}
    {posts.length > n && <div className="acoes"><button className="bt" onClick={() => setN(n + 6)}>Mostrar mais textos</button></div>}
  </section>
}

function Leitura({ post, d }) {
  if (!post) return <main id="conteudo" className="leitura"><h1>Texto não encontrado</h1><p>Ele pode ter sido retirado do ar.</p><a className="bt" href="#blog">Ver todos os textos</a></main>
  return <main id="conteudo" className="leitura">
    <a href="#blog">Voltar ao blog</a>
    <article><h1>{post.titulo}</h1><time dateTime={post.data}>{dataLonga(post.data)}</time>{post.capa && <img className="capa" src={post.capa} alt="" />}<Texto t={post.conteudo} /></article>
    {!ESTATICO && <><h2>Comentários</h2>
    <Recados lista={d.comentarios.filter(c => +c.post_id === +post.id)} vazio="Nenhum comentário publicado ainda." />
    <Formulario key={post.id} post={post.id} titulo="Comente este texto" /></>}
  </main>
}

const Recados = ({ lista, vazio }) => lista.length ? <ul className="recados">{lista.map(c => <li key={c.id} className={+c.destaque ? 'destaque' : ''}><blockquote>{c.mensagem}</blockquote><p><b>{c.nome}</b>{c.vinculo && <span>{c.vinculo}</span>}</p></li>)}</ul> : <p className="vazio">{vazio}</p>

function Mural({ comentarios }) {
  return <section id="mural" className="faixa azul">
    <h2>Mural de recados</h2>
    <div className="mural">
      <Recados lista={comentarios} vazio="Este espaço é seu. Se foi meu aluno, colega de trabalho ou leitor de um artigo, deixe o primeiro recado." />
      <Formulario titulo="Deixe seu recado" />
    </div>
  </section>
}

function Formulario({ post, titulo }) {
  const [e, setE] = useState({ fase: '' }), id = 'f' + (post || 0)
  async function enviar(ev) {
    ev.preventDefault(); const f = ev.currentTarget, v = Object.fromEntries(new FormData(f))
    setE({ fase: 'enviando' })
    try { await api('comentar', { ...v, autorizo: !!v.autorizo, post_id: post || null }); f.reset(); setE({ fase: 'ok' }) }
    catch (x) { setE({ fase: 'erro', msg: x.message }) }
  }
  return <form className="form" onSubmit={enviar}>
    <h3>{titulo}</h3>
    <label htmlFor={id + 'n'}>Seu nome</label><input id={id + 'n'} name="nome" required minLength="2" maxLength="80" autoComplete="name" />
    <label htmlFor={id + 'v'}>De onde me conhece (opcional)</label><input id={id + 'v'} name="vinculo" maxLength="80" placeholder="Ex-aluna, colega, leitor" />
    <label htmlFor={id + 'm'}>Mensagem</label><textarea id={id + 'm'} name="mensagem" required minLength="5" maxLength="1200" rows="5" />
    <input className="isca" name="site" tabIndex="-1" autoComplete="off" aria-hidden="true" />
    <label className="marca-ok"><input type="checkbox" name="autorizo" required />Autorizo publicar meu nome e minha mensagem neste site.</label>
    <button className="bt" disabled={e.fase === 'enviando'}>{e.fase === 'enviando' ? 'Enviando…' : 'Enviar para aprovação'}</button>
    <p role="status" className={e.fase}>{e.fase === 'ok' ? 'Recebido. A mensagem aparece aqui depois de aprovada.' : e.fase === 'erro' ? e.msg : ''}</p>
  </form>
}

function Rodape({ perfil }) {
  return <footer id="contato">
    <h2>Contato</h2>
    <ul>{LINKS.filter(([k]) => perfil[k]).map(([k, n]) => <li key={k}><a href={perfil[k]} target="_blank" rel="noopener">{n}</a></li>)}
      {perfil.email && <li><a href={'mailto:' + perfil.email}>{perfil.email}</a></li>}</ul>
    <p>Wellington Miarro Ferreira. Campo Grande, Mato Grosso do Sul.{!ESTATICO && <> <a href="#admin">Painel</a></>}</p>
    {DEMO && <p>Prévia: o que você escrever aqui não fica gravado.</p>}
  </footer>
}

function Ficha({ item: i, fechar }) {
  const ref = useRef(null), [ok, setOk] = useState('')
  useEffect(() => { setOk(''); if (i && !ref.current.open) ref.current.showModal(); if (!i && ref.current.open) ref.current.close() }, [i])
  const copiar = () => navigator.clipboard.writeText(abnt(i)).then(() => setOk('Citação copiada')).catch(() => setOk('Selecione o texto acima para copiar'))
  return <dialog ref={ref} className="ficha" aria-labelledby="ficha-t" onClose={fechar} onClick={e => e.target === ref.current && fechar()}>{i && <div>
    <button className="fechar" onClick={fechar}>Fechar</button>
    <p className="tipo">{rotulo(i)}, {i.ano}</p>
    <h2 id="ficha-t">{i.titulo}</h2>
    {i.resumo && <p>{i.resumo}</p>}
    {!!i.premios.length && <ul className="lista-premios">{i.premios.map(p => <li key={p}>{p}</li>)}</ul>}
    {i.grupo === 'publicacao' && <p className="citacao">{abnt(i)}</p>}
    <div className="acoes">
      {i.grupo === 'publicacao' ? <>{linkDe(i) && <a className="bt" href={linkDe(i)} target="_blank" rel="noopener">Abrir publicação</a>}<button className="bt vazado" onClick={copiar}>Copiar citação ABNT</button></>
        : <>{i.url && <a className="bt" href={i.url} target="_blank" rel="noopener">Abrir projeto</a>}{i.repo && <a className="bt vazado" href={i.repo} target="_blank" rel="noopener">Ver código no GitHub</a>}</>}
    </div><p role="status">{ok}</p>
  </div>}</dialog>
}
