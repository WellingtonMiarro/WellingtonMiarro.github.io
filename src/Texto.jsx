/* Formatação simples do blog: ## título, **negrito**, *itálico*, [texto](link), ![descrição](imagem), listas com "- ". */
const RE = /!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\((https?:[^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g
function linha(t) {
  const out = []; let u = 0, m; RE.lastIndex = 0
  while ((m = RE.exec(t))) {
    if (m.index > u) out.push(t.slice(u, m.index))
    const k = m.index
    if (m[2]) out.push(/^(uploads\/|https:|data:image\/)/.test(m[2]) ? <img key={k} src={m[2]} alt={m[1]} /> : m[1])
    else if (m[4]) out.push(<a key={k} href={m[4]} target="_blank" rel="noopener">{m[3]}</a>)
    else out.push(m[5] ? <strong key={k}>{m[5]}</strong> : <em key={k}>{m[6]}</em>)
    u = RE.lastIndex
  }
  out.push(t.slice(u)); return out
}
export default function Texto({ t }) {
  return <div className="texto">{(t || '').replace(/\r/g, '').split(/\n{2,}/).map((b, k) => {
    if (b.startsWith('### ')) return <h3 key={k}>{linha(b.slice(4))}</h3>
    if (b.startsWith('## ')) return <h2 key={k}>{linha(b.slice(3))}</h2>
    if (/^- /.test(b)) return <ul key={k}>{b.split('\n').map((l, j) => <li key={j}>{linha(l.replace(/^- /, ''))}</li>)}</ul>
    if (b.startsWith('> ')) return <blockquote key={k}>{linha(b.replace(/^> ?/gm, ''))}</blockquote>
    return <p key={k}>{b.split('\n').flatMap((l, j) => j ? [<br key={'b' + j} />, <span key={j}>{linha(l)}</span>] : [<span key={j}>{linha(l)}</span>])}</p>
  })}</div>
}
