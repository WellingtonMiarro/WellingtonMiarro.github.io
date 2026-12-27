import { hojeLocal } from './util.js'
export const DEMO = import.meta.env.MODE === 'demo'
// Versão do GitHub Pages: só leitura, sem painel nem recados, com o conteúdo de public/dados/inicial.json.
export const ESTATICO = import.meta.env.MODE === 'estatico'
let token = ''

async function chamar(r, corpo) {
  const op = corpo === undefined ? {} : corpo instanceof FormData
    ? { method: 'POST', body: corpo, headers: { 'X-Token': token } }
    : { method: 'POST', body: JSON.stringify(corpo), headers: { 'Content-Type': 'application/json', 'X-Token': token } }
  let resp, j
  try { resp = await fetch('api/index.php?r=' + r, { credentials: 'same-origin', ...op }); j = await resp.json() }
  catch { throw new Error('Não consegui falar com o servidor. Confira sua conexão e tente de novo.') }
  if (!resp.ok) throw Object.assign(new Error(j.erro || 'Algo deu errado.'), { codigo: resp.status })
  if (j.token) token = j.token
  return j
}

/* Demonstração: mesma interface, tudo guardado só na memória da página. */
let m
async function demo(r, c = {}) {
  if (!m) {
    const ini = (await import('../public/dados/inicial.json')).default
    let n = 0
    m = {
      perfil: ini.perfil, auto_publicar: true, logado: false, ultima_sinc: null, n: 1000,
      itens: ini.itens.map(i => ({ ...i, id: ++n, status: 'publicado', origem: 'inicial' })),
      posts: ini.posts.map((p, k) => ({ ...p, id: k + 1 })),
      comentarios: [{ id: 1, post_id: null, nome: 'Comentário de exemplo', vinculo: 'Teste do painel', mensagem: 'Use este recado para experimentar os botões Aprovar e Destacar.', status: 'pendente', destaque: 0, criado: Date.now() / 1000 | 0 }],
    }
  }
  const upsert = (l, x) => { const k = l.findIndex(i => i.id === x.id); k < 0 ? l.unshift({ ...x, id: ++m.n }) : l[k] = { ...l[k], ...x } }
  switch (r) {
    case 'tudo': return structuredClone({ perfil: m.perfil, itens: m.itens.filter(i => i.status === 'publicado'), posts: m.posts.filter(p => p.status === 'publicado'),
      comentarios: m.comentarios.filter(x => x.status === 'aprovado').sort((a, b) => b.destaque - a.destaque) })
    case 'painel': return structuredClone(m)
    case 'sessao': return { logado: m.logado }
    case 'entrar': m.logado = true; return { logado: true }
    case 'sair': m.logado = false; return {}
    case 'comentar': m.comentarios.unshift({ ...c, id: ++m.n, status: 'pendente', destaque: 0, criado: Date.now() / 1000 | 0 }); return {}
    case 'comentario': if (c.status === 'excluir') m.comentarios = m.comentarios.filter(x => x.id !== c.id); else upsert(m.comentarios, c); return {}
    case 'item': upsert(m.itens, c); return {}
    case 'post': upsert(m.posts, { slug: 'texto-' + (m.n + 1), ...c, data: c.data || hojeLocal() }); return {}
    case 'post-excluir': m.posts = m.posts.filter(x => x.id !== c.id); return {}
    case 'perfil': m.perfil = { ...m.perfil, ...c }; return {}
    case 'auto': m.auto_publicar = c.ligado; return {}
    case 'imagem': return { caminho: await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(c.get('arquivo')) }) }
    default: throw new Error('Na prévia, a busca automática e a importação ficam desligadas. Elas funcionam no site publicado.')
  }
}
export const api = DEMO || ESTATICO ? demo : chamar
export function enviar(r, arquivo) { const f = new FormData(); f.append('arquivo', arquivo); return api(r, f) }
