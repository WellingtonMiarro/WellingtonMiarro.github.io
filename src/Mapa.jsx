import { useEffect, useRef } from 'react'
import { temasDe, TEMAS } from './util.js'

const COR = { publicacao: '#ffffff', projeto: '#ffc61a', site: '#8fb4ff' }

/* Mapa da obra: cada ponto é um trabalho, cada nome é um tema, cada linha liga um ao outro. */
export default function Mapa({ itens, acesos, tema, aoAbrir, aoTema }) {
  const ref = useRef(null), est = useRef({ acesos, tema, aoAbrir, aoTema })
  est.current = { acesos, tema, aoAbrir, aoTema }

  useEffect(() => {
    const cv = ref.current, cx = cv.getContext('2d')
    const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches
    let L = 0, A = 0, quadro = 0, alfa = 1, sobre = null, preso = null, inicio = null, ativo = true
    const nos = [], fios = [], porTema = {}
    TEMAS.forEach(([n], k) => {
      const a = k / TEMAS.length * Math.PI * 2
      porTema[n] = { tema: n, x: Math.cos(a) * .3, y: Math.sin(a) * .3, vx: 0, vy: 0, grau: 0 }
    })
    itens.forEach((i, k) => {
      const ts = temasDe(i), p = porTema[ts[0]]
      const no = { item: i, x: (p?.x || 0) + Math.cos(k * 2.4) * .1, y: (p?.y || 0) + Math.sin(k * 2.4) * .1, vx: 0, vy: 0, r: i.destaque || i.tipo === 'artigo' ? 8 : 5.5 }
      nos.push(no); ts.forEach(t => { fios.push([no, porTema[t]]); porTema[t].grau++ })
    })
    const usados = Object.values(porTema).filter(t => t.grau)
    nos.push(...usados)

    function medir() {
      const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2)
      if (!r.width) return
      const nl = r.width, na = r.height
      if (!L) nos.forEach(n => { n.x = nl / 2 + n.x * nl; n.y = na / 2 + n.y * na })
      else nos.forEach(n => { n.x *= nl / L; n.y *= na / A })
      L = nl; A = na; cv.width = nl * d; cv.height = na * d; cx.setTransform(d, 0, 0, d, 0, 0)
      alfa = Math.max(alfa, .5); if (calmo) { for (let k = 0; k < 380; k++) passo(); alfa = 0 } pedir()
    }
    function passo() {
      const esc = Math.sqrt(L * A) / 640, larg = L / Math.sqrt(L * A), alt = A / Math.sqrt(L * A)
      for (let a = 0; a < nos.length; a++) for (let b = a + 1; b < nos.length; b++) {
        const p = nos[a], q = nos[b], hub = (p.tema ? 1 : 0) + (q.tema ? 1 : 0)
        const dx = (p.x - q.x) / larg, dy = (p.y - q.y) / alt, d2 = Math.max(dx * dx + dy * dy, 60)
        const f = (hub === 2 ? 250 : hub ? 52 : 34) * esc * esc * alfa / d2
        p.vx += dx * larg * f; p.vy += dy * alt * f; q.vx -= dx * larg * f; q.vy -= dy * alt * f
      }
      for (const [a, b] of fios) {
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - 58 * esc) / d * .035 * alfa
        a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f * .3; b.vy -= dy * f * .3
      }
      for (const n of nos) {
        n.vx += (L / 2 - n.x) * .02 * alfa; n.vy += (A / 2 - n.y) * .02 * alfa
        if (n !== preso) { n.x += n.vx *= .72; n.y += n.vy *= .72 } else n.vx = n.vy = 0
      }
      // Os nomes dos temas não encobrem uns aos outros nem os pontos.
      for (const t of nos) if (t.tema) for (const n of nos) {
        if (n === t) continue
        const w = (t.meia || 70) + (n.tema ? n.meia || 70 : 9) + 4, h = n.tema ? 34 : 24, dx = n.x - t.x, dy = n.y - t.y
        if (Math.abs(dx) < w && Math.abs(dy) < h) { const s = (h - Math.abs(dy)) * (dy < 0 ? -1 : 1) * .3; n.y += s; if (n.tema) t.y -= s }
      }
      for (const n of nos) {
        const m = n.tema ? Math.min((n.meia || 70) + 4, L / 2) : 14
        n.x = Math.max(m, Math.min(L - m, n.x)); n.y = Math.max(22, Math.min(A - 22, n.y))
      }
      alfa *= .988
    }
    function pintar() {
      const { acesos: ac, tema: tm } = est.current, filtrando = !!ac
      cx.clearRect(0, 0, L, A)
      const foco = sobre?.tema || tm
      for (const [a, b] of fios) {
        const on = filtrando ? ac.has(a.item.id) : foco ? b.tema === foco : sobre === a
        cx.strokeStyle = on ? 'rgba(255,255,255,.75)' : filtrando || foco || sobre ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.2)'
        cx.lineWidth = on ? 1.6 : 1; cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.stroke()
      }
      const doFoco = foco ? new Set(fios.filter(f => f[1].tema === foco).map(f => f[0])) : null
      for (const n of nos) if (n.item) {
        const on = filtrando ? ac.has(n.item.id) : doFoco ? doFoco.has(n) : true
        cx.globalAlpha = on ? 1 : .18; cx.fillStyle = COR[n.item.grupo]
        const r = n.r * (n === sobre ? 1.6 : filtrando && on ? 1.35 : 1)
        cx.beginPath()
        if (n.item.grupo === 'projeto') cx.arc(n.x, n.y, r, 0, 7)
        else if (n.item.grupo === 'site') { cx.moveTo(n.x, n.y - r * 1.2); cx.lineTo(n.x + r * 1.2, n.y); cx.lineTo(n.x, n.y + r * 1.2); cx.lineTo(n.x - r * 1.2, n.y); cx.closePath() }
        else cx.rect(n.x - r * .88, n.y - r * .88, r * 1.76, r * 1.76)
        cx.fill()
      }
      cx.textAlign = 'center'; cx.textBaseline = 'middle'
      const corpo = L < 520 ? 13 : 15
      cx.font = `650 ${corpo}px "Anybody Variable", sans-serif`
      for (const n of nos) if (n.tema) {
        const w = cx.measureText(n.tema).width; n.meia = w / 2 + 10
        cx.globalAlpha = filtrando && !fios.some(f => f[1] === n && ac.has(f[0].item.id)) ? .3 : 1
        cx.fillStyle = n.tema === foco ? '#ffc61a' : '#0b1244'
        cx.beginPath(); cx.roundRect(n.x - w / 2 - 9, n.y - corpo * .85, w + 18, corpo * 1.7, corpo); cx.fill()
        cx.fillStyle = n.tema === foco ? '#0b1244' : '#fff'; cx.fillText(n.tema, n.x, n.y + 1)
      }
      cx.globalAlpha = 1
      if (sobre?.item) {
        cx.font = '600 14px "Hanken Grotesk Variable", sans-serif'
        let t = sobre.item.titulo; const max = Math.min(L - 40, 380)
        while (cx.measureText(t).width > max) t = t.replace(/…$/, '').slice(0, -3) + '…'
        const w = cx.measureText(t).width, x = Math.max(w / 2 + 14, Math.min(L - w / 2 - 14, sobre.x)), y = sobre.y > 44 ? sobre.y - 28 : sobre.y + 30
        cx.fillStyle = '#fff'; cx.beginPath(); cx.roundRect(x - w / 2 - 11, y - 15, w + 22, 30, 6); cx.fill()
        cx.fillStyle = '#0b1244'; cx.fillText(t, x, y + 1)
      }
    }
    function pedir() { if (!quadro && ativo) quadro = requestAnimationFrame(rodar) }
    function rodar() { quadro = 0; if (!L) return; if (alfa > .02) { passo(); passo(); pintar(); pedir() } else pintar() }
    const achar = e => {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, alcance = e.pointerType === 'touch' ? 24 : 14
      let m = null, md = alcance
      for (const n of nos) if (n.item) { const d = Math.hypot(n.x - x, n.y - y); if (d < md) { md = d; m = n } }
      if (!m || md > 9) for (const n of nos) if (n.tema && Math.abs(n.x - x) < n.meia && Math.abs(n.y - y) < 15) return { n, x, y }
      return { n: m, x, y }
    }
    const mover = e => {
      const { n, x, y } = achar(e)
      if (inicio && preso && e.pointerType !== 'touch') { if (Math.hypot(x - inicio.x, y - inicio.y) > 5) inicio.arrastou = true; if (inicio.arrastou) { preso.x = x; preso.y = y; alfa = Math.max(alfa, .25) } pedir(); return }
      if (n !== sobre) { sobre = n; cv.style.cursor = n ? 'pointer' : ''; pedir() }
    }
    const apertar = e => { const { n, x, y } = achar(e); preso = n; inicio = { x, y }; if (n && e.pointerType !== 'touch') cv.setPointerCapture(e.pointerId) }
    const soltar = e => {
      const { n } = achar(e)
      if (inicio && !inicio.arrastou && n) n.item ? est.current.aoAbrir(n.item) : est.current.aoTema(n.tema)
      preso = inicio = null; if (e.pointerType === 'touch') sobre = null; pedir()
    }
    const sair = () => { sobre = preso = inicio = null; cv.style.cursor = ''; pedir() }
    cv.addEventListener('pointermove', mover); cv.addEventListener('pointerdown', apertar); cv.addEventListener('pointerup', soltar)
    cv.addEventListener('pointerleave', sair); cv.addEventListener('pointercancel', sair)
    const ro = new ResizeObserver(medir); ro.observe(cv)
    document.fonts?.ready.then(pedir)
    cv.redesenhar = pedir
    return () => { ativo = false; ro.disconnect(); cancelAnimationFrame(quadro)
      cv.removeEventListener('pointermove', mover); cv.removeEventListener('pointerdown', apertar); cv.removeEventListener('pointerup', soltar)
      cv.removeEventListener('pointerleave', sair); cv.removeEventListener('pointercancel', sair) }
  }, [itens])
  useEffect(() => { ref.current.redesenhar?.() }, [acesos, tema])
  return <canvas ref={ref} className="mapa" role="img" aria-label="Mapa que liga cada trabalho aos seus temas. Os mesmos trabalhos aparecem na busca e nas listas da página." />
}
