export const norm = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export const TIPOS = {
  artigo: 'Artigos', aceito: 'Aceitos para publicação', capitulo: 'Capítulos de livro', anais: 'Trabalhos em anais',
  apresentacao: 'Apresentações', material: 'Materiais didáticos',
}
export const TIPO_UM = { artigo: 'Artigo', aceito: 'Artigo aceito', capitulo: 'Capítulo de livro', anais: 'Trabalho em anais', apresentacao: 'Apresentação', material: 'Material didático' }
export const GRUPOS = { publicacao: 'Publicação', projeto: 'Projeto com estudantes', site: 'Site ou aplicativo' }
export const rotulo = i => i.grupo === 'publicacao' ? TIPO_UM[i.tipo] || 'Publicação' : i.grupo === 'site' ? i.tipo : GRUPOS[i.grupo]

// Os temas são descobertos pelo texto: um item novo já entra no mapa ligado aos assuntos certos.
export const TEMAS = [
  ['Gamificação', /gamific|jogo|quiz|labirinto/],
  ['Inteligência artificial', /inteligencia artificial|inteligente|\bia\b|enemia|verificabr/],
  ['Educação profissional', /profissional|profissionaliz|\bept\b|itinerario/],
  ['Tempo integral', /integral/],
  ['Formação docente', /docente|professor|metodologias ativas/],
  ['Ciências e matemática', /quimic|algebra|matematic|computacional|numeros|sio2|clube de ciencias|feiras/],
  ['Saúde e bem-estar', /saude|bem-estar|emoc|sedentar|dopamina/],
  ['Mídia e linguagem', /jornal|fake|midia|quadrinho|prosodia|redac|letras musicais|manchete|port\+/],
  ['Respeito e inclusão', /bullying|mulher|\btea\b|inclusiv|acessibilidade|cidad/],
  ['Desenvolvimento web', /\bweb\b|site|aplicativo|javascript|java\b|digital/],
]
export const temasDe = i => {
  const t = norm([i.titulo, i.resumo, i.premios?.join(' ')].join(' '))
  return TEMAS.filter(([, re]) => re.test(t)).map(([n]) => n)
}
export const combina = (i, q) => {
  const t = norm([i.titulo, i.resumo, i.autores, i.veiculo, i.ano, rotulo(i), temasDe(i).join(' '), i.premios?.join(' ')].join(' '))
  return norm(q).split(/\s+/).filter(Boolean).every(p => p.length <= 2 ? new RegExp(`\\b${p.replace(/\W/g, '')}\\b`).test(t) : t.includes(p))
}
export const linkDe = i => i.doi ? `https://doi.org/${i.doi}` : i.url || i.repo || ''

export function abnt(i) {
  const autores = (i.autores || '').split(';').map(a => a.trim()).filter(Boolean).map(a => {
    const [s, ...n] = a.split(','); return n.length ? `${s.toUpperCase()},${n.join(',')}` : a
  }).join('; ')
  const ponto = s => s && (/[.?!]$/.test(s) ? s : s + '.')
  return [ponto(autores), ponto(i.titulo), ponto([i.veiculo, i.detalhe, i.ano].filter(Boolean).join(', ')),
    i.doi ? `DOI: https://doi.org/${i.doi}.` : i.url ? `Disponível em: ${i.url}.` : ''].filter(Boolean).join(' ')
}
export const dataLonga = d => {
  const x = typeof d === 'number' || /^\d{9,}$/.test(d) ? new Date(d * 1000) : new Date(d + 'T12:00:00')
  return isNaN(x) ? '' : x.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
}
export const hojeLocal = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }
