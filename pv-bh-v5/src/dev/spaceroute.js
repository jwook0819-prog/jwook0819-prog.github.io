// 우주맵 항로 편집 도구 (개발 전용, spaceroute.html). 게임과 같은 계산(spaceRouteMath.js)·같은 행성 위치를 쓴다.
import { SPACE_PLANETS, SPACE_PLANET_IDS } from '../stages/space.js?v=21'
import { SPACE_ROUTES } from '../spaceRoutes.js?v=21'
import { routePoints, segCtrl, routeCtrls, bez3, bez3Tan, pathD, curveLen, easeInOut, routesToCode } from '../spaceRouteMath.js?v=21'

const NS = 'http://www.w3.org/2000/svg'
const $ = (id) => document.getElementById(id)
const svg = $('svg')
const C = 450 // 맵 SVG 중심
const KEY = 'spaceRouteTool.v1'

const planetPos = (m) => { const a = ((m.angleDeg ?? -90) * Math.PI) / 180; return { dx: Math.cos(a) * m.orbitPx, dy: Math.sin(a) * m.orbitPx } }
const EARTH = { dx: 0, dy: 0 }
// 구간: 앞 지점 → 이 행성 (게임의 originOf 와 같은 순서)
const SEGS = SPACE_PLANET_IDS.map((id, i) => ({ id, name: SPACE_PLANETS[id].name.ko, a: i ? planetPos(SPACE_PLANETS[SPACE_PLANET_IDS[i - 1]]) : EARTH, b: planetPos(SPACE_PLANETS[id]), from: i ? SPACE_PLANETS[SPACE_PLANET_IDS[i - 1]].name.ko : '지구' }))

// 상태: { [id]: { line: {c1:[x,y],c2:[x,y]}|null, flight: …|null, linked: bool } }
const clone = (o) => JSON.parse(JSON.stringify(o))
function loadState() {
  let base = {}
  try { const s = localStorage.getItem(KEY); if (s) base = JSON.parse(s) } catch {}
  if (!Object.keys(base).length) for (const id of Object.keys(SPACE_ROUTES)) base[id] = { line: SPACE_ROUTES[id].line || null, flight: SPACE_ROUTES[id].flight || null }
  for (const s of SEGS) { const o = base[s.id] = base[s.id] || {}; o.line = o.line || null; o.flight = o.flight || null; o.linked = o.flight ? false : true }
  return base
}
let state = loadState()
let seg = 0, mode = 'line', anim = null

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch {} }
const exportable = () => {
  const out = {}
  for (const s of SEGS) { const o = state[s.id]; const e = {}; if (o.line) e.line = o.line; if (o.flight && !o.linked) e.flight = o.flight; if (e.line || e.flight) out[s.id] = e }
  return out
}
const PTS = routePoints(SPACE_PLANETS, SPACE_PLANET_IDS)
const eff = (s, kind) => routeCtrls(exportable(), s.id, kind, segCtrl(PTS, SEGS.indexOf(s))) // 기본값 = 게임과 같은 캣멀롬 곡선
const arr = (p) => [p.dx, p.dy]

function el(tag, attrs = {}, parent = svg) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e }

function draw() {
  svg.replaceChildren()
  el('rect', { x: 0, y: 0, width: 900, height: 900, fill: '#0d0720' })
  for (let i = 0; i < 90; i++) { const x = (i * 211) % 900, y = (i * 389) % 900; el('circle', { cx: x, cy: y, r: (i % 3) * 0.5 + 0.6, fill: '#fff', opacity: 0.35 }) }
  for (const r of [110, 190, 245, 330, 420]) el('circle', { cx: C, cy: C, r, fill: 'none', stroke: '#3a2d60', 'stroke-dasharray': '3 6', opacity: 0.6 })
  // 격자 십자
  el('path', { d: `M${C} 0V900M0 ${C}H900`, stroke: '#2a1f4d', 'stroke-width': 1 })
  const showGhost = $('ghost').checked
  SEGS.forEach((s, i) => {
    const active = i === seg
    if (!active && !showGhost) return
    const lc = eff(s, 'line'), fc = eff(s, 'flight')
    el('path', { d: pathD(s.a, lc.c1, lc.c2, s.b), fill: 'none', stroke: '#ffd166', 'stroke-width': active ? 3 : 2, 'stroke-dasharray': active ? '' : '6 6', opacity: active ? 1 : 0.35 })
    if (!state[s.id].linked || active) el('path', { d: pathD(s.a, fc.c1, fc.c2, s.b), fill: 'none', stroke: '#5be7ff', 'stroke-width': active ? 3 : 2, 'stroke-dasharray': '2 6', 'stroke-linecap': 'round', opacity: active ? (state[s.id].linked ? 0.25 : 1) : 0.3 })
  })
  // 행성
  el('circle', { cx: C, cy: C, r: 26, fill: '#3b8bff', stroke: '#fff', 'stroke-width': 2 }); txt('지구', C, C + 4, 12)
  SEGS.forEach((s) => { const x = C + s.b.dx, y = C + s.b.dy; el('circle', { cx: x, cy: y, r: 22, fill: '#8a70e8', stroke: '#fff', 'stroke-width': 2 }); txt(s.name, x, y + 4, 12) })
  // 활성 구간 핸들
  const s = SEGS[seg], kind = mode
  const editKind = kind === 'flight' && state[s.id].linked ? 'line' : kind
  const cc = eff(s, editKind), col = kind === 'flight' && !state[s.id].linked ? '#5be7ff' : '#ffd166'
  for (const [name, c, anchor] of [['c1', cc.c1, s.a], ['c2', cc.c2, s.b]]) {
    el('line', { x1: C + anchor.dx, y1: C + anchor.dy, x2: C + c.dx, y2: C + c.dy, stroke: col, 'stroke-width': 1.5, opacity: 0.6 })
    const h = el('circle', { cx: C + c.dx, cy: C + c.dy, r: 11, fill: col, stroke: '#fff', 'stroke-width': 2.5, style: 'cursor:grab' })
    h.dataset.h = name
    h.addEventListener('pointerdown', (e) => startDrag(e, name))
  }
  renderPanel()
}
function txt(t, x, y, size) { const e = el('text', { x, y, 'text-anchor': 'middle', 'font-size': size, fill: '#fff', 'font-weight': 700 }); e.textContent = t }

// ---- 드래그 ----
let drag = null
function svgPt(e) { const r = svg.getBoundingClientRect(); const k = Math.min(r.width, r.height) / 900; const ox = r.left + (r.width - 900 * k) / 2, oy = r.top + (r.height - 900 * k) / 2; return { x: (e.clientX - ox) / k, y: (e.clientY - oy) / k } }
function startDrag(e, name) {
  const s = SEGS[seg]; const o = state[s.id]
  const kind = mode
  if (kind === 'flight' && o.linked) { o.linked = false; $('linked').checked = false; o.flight = clone(eff(s, 'line')) && { c1: arr(eff(s, 'line').c1), c2: arr(eff(s, 'line').c2) } }
  const k = kind === 'flight' && !o.linked ? 'flight' : kind === 'flight' ? 'line' : 'line'
  if (!o[k]) { const d = eff(s, k); o[k] = { c1: arr(d.c1), c2: arr(d.c2) } }
  drag = { name, k, id: e.pointerId }
  svg.setPointerCapture(e.pointerId)
  e.preventDefault()
}
svg.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return
  const p = svgPt(e); let x = p.x - C, y = p.y - C
  if ($('snap').checked) { x = Math.round(x / 5) * 5; y = Math.round(y / 5) * 5 }
  x = Math.max(-440, Math.min(440, x)); y = Math.max(-440, Math.min(440, y))
  state[SEGS[seg].id][drag.k][drag.name] = [Math.round(x * 10) / 10, Math.round(y * 10) / 10]
  save(); draw()
})
const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null }
svg.addEventListener('pointerup', endDrag); svg.addEventListener('pointercancel', endDrag)

// ---- 패널 ----
function renderPanel() {
  const tabs = $('tabs'); tabs.replaceChildren()
  SEGS.forEach((s, i) => { const b = document.createElement('button'); b.className = 'tab' + (i === seg ? ' on' : ''); b.textContent = `${s.from} → ${s.name}`; b.onclick = () => { seg = i; stop(); syncChecks(); draw() }; tabs.appendChild(b) })
  $('mLine').classList.toggle('on', mode === 'line'); $('mFlight').classList.toggle('on', mode === 'flight')
  const s = SEGS[seg]
  const r = (v) => Math.round(v * 10) / 10
  const f = (k) => { const c = eff(s, k); return `${k === 'line' ? '선' : '비행'}  c1 [${r(c.c1.dx)}, ${r(c.c1.dy)}]  c2 [${r(c.c2.dx)}, ${r(c.c2.dy)}]` }
  $('vals').textContent = `${f('line')}\n${f('flight')}${state[s.id].linked ? '  (선을 따라감)' : ''}`
  $('out').value = routesToCode(exportable())
}
function syncChecks() { $('linked').checked = state[SEGS[seg].id].linked }
$('mLine').onclick = () => { mode = 'line'; draw() }
$('mFlight').onclick = () => { mode = 'flight'; draw() }
$('linked').onchange = (e) => {
  const o = state[SEGS[seg].id]; o.linked = e.target.checked
  if (!o.linked && !o.flight) { const c = eff(SEGS[seg], 'line'); o.flight = { c1: arr(c.c1), c2: arr(c.c2) } }
  if (o.linked) o.flight = null
  save(); draw()
}
$('ghost').onchange = draw
$('resetSeg').onclick = () => { const o = state[SEGS[seg].id]; o.line = null; o.flight = null; o.linked = true; syncChecks(); save(); draw() }
$('resetAll').onclick = () => { if (!confirm('모든 구간을 기본값으로 되돌릴까요?')) return; for (const s of SEGS) state[s.id] = { line: null, flight: null, linked: true }; syncChecks(); save(); draw() }
const msg = (t) => { $('msg').textContent = t; setTimeout(() => { if ($('msg').textContent === t) $('msg').textContent = '' }, 2500) }
$('copy').onclick = async () => { const t = routesToCode(exportable()); try { await navigator.clipboard.writeText(t); msg('복사했어요! 채팅에 붙여넣어 주세요.') } catch { $('out').select(); document.execCommand('copy'); msg('복사했어요(아래 칸에서).') } }
$('import').onclick = () => {
  try {
    const src = $('out').value.replace(/^[\s\S]*?=\s*/, '')
    const obj = new Function(`return (${src})`)()
    for (const s of SEGS) state[s.id] = { line: obj[s.id]?.line || null, flight: obj[s.id]?.flight || null, linked: !obj[s.id]?.flight }
    syncChecks(); save(); draw(); msg('불러왔어요.')
  } catch (e) { msg('코드를 읽지 못했어요: ' + e.message) }
}

// ---- 날려보기 (게임과 같은 속도·회전) ----
const ROCKET = '<svg viewBox="0 0 32 48" width="30" height="45"><path d="M16 2c5 6 7 13 7 21v9H9v-9c0-8 2-15 7-21z" fill="#f4f6ff" stroke="#2B1E4A" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="18" r="3.6" fill="#7fd6ff" stroke="#2B1E4A" stroke-width="2"/><path d="M9 24L2.5 35l6.5-2.5zM23 24l6.5 11-6.5-2.5z" fill="#ff5d7a" stroke="#2B1E4A" stroke-width="2" stroke-linejoin="round"/><path d="M12 32h8l-1.5 5h-5z" fill="#ffc93c" stroke="#2B1E4A" stroke-width="2" stroke-linejoin="round"/></svg>'
function stop() { if (anim) { cancelAnimationFrame(anim.raf); anim.g.remove(); anim = null } }
function fly(indices) {
  stop()
  let idx = 0
  const g = el('g', {}); const body = el('g', {}, g); body.innerHTML = `<foreignObject x="-15" y="-22" width="30" height="45">${ROCKET}</foreignObject>`
  const run = () => {
    const s = SEGS[indices[idx]]; const fc = eff(s, 'flight')
    const R = curveLen(s.a, fc.c1, fc.c2, s.b)
    const dur = (2.4 + ((Math.min(330, Math.max(110, R)) - 110) / 220) * 1.4) * 1000
    const t0 = performance.now()
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = easeInOut(k)
      const p = bez3(s.a, fc.c1, fc.c2, s.b, e), tg = bez3Tan(s.a, fc.c1, fc.c2, s.b, e)
      const ang = (Math.atan2(tg.y, tg.x) * 180) / Math.PI + 90
      const sc = k < 0.12 ? 0.5 + (k / 0.12) * 0.5 : k > 0.9 ? 1 - ((k - 0.9) / 0.1) * 0.35 : 1
      g.setAttribute('transform', `translate(${C + p.x} ${C + p.y}) rotate(${ang}) scale(${sc * 1.1})`)
      if (k < 1) anim.raf = requestAnimationFrame(tick)
      else if (++idx < indices.length) setTimeout(run, 250)
      else setTimeout(stop, 400)
    }
    anim.raf = requestAnimationFrame(tick)
  }
  anim = { raf: 0, g }
  run()
}
$('play').onclick = () => fly([seg])
$('playAll').onclick = () => fly(SEGS.map((_, i) => i))

syncChecks(); draw()
