// 마을 간판·이름표 그리기.
// 예전 간판이 어색했던 원인 (2026-11-21 점검):
//  1) 글자를 캔버스에 그리는 시점에 글꼴(Jua·Pretendard)이 아직 안 올라와 있어 대체 글꼴로 박제됐다 → 글꼴이 준비되면 다시 그린다.
//  2) 캔버스는 항상 512x192(2.67:1)인데 판은 7.1x1.45(4.9:1) 같은 다른 비율이라 글자가 가로로 늘어났다 → 판 비율대로 캔버스를 만든다.
//  3) 굵기 800 은 쓰는 글꼴에 없어 인위적으로 굵힌 글자가 뭉개졌다 → 제목 글꼴 Jua(굵기 하나)를 쓰고 외곽선으로 또렷하게.
//  4) 건물 정면 판만 있어 뒤나 옆에서 돌려 보면 안 보였고 작았다 → 어느 각도에서도, 늘 같은 화면 크기로 보이는 이름표(빌보드)를 따로 둔다.
import * as THREE from 'three'

export const SIGN_FONT = "'Jua', 'Pretendard', system-ui, -apple-system, sans-serif"

let fontP = null
export function fontsReady() {
  if (!fontP) {
    fontP = typeof document !== 'undefined' && document.fonts && document.fonts.load
      ? Promise.all([document.fonts.load('400 48px Jua'), document.fonts.load('700 32px Pretendard')]).then(() => {}, () => {})
      : Promise.resolve()
  }
  return fontP
}

const lum = (hex) => {
  const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16) || 0
  return (((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255
}
const shade = (hex, k) => {
  const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16) || 0
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)))
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`
}

// 판 한 장을 캔버스에 그린다. W x H 는 판의 가로세로 비율(aspect)대로.
export function paintSign(canvas, text, sub, { bg = '#fff6ea', fg = '#2b2140', icon = '' } = {}) {
  const W = canvas.width, H = canvas.height
  const x = canvas.getContext('2d')
  x.clearRect(0, 0, W, H)
  const pad = Math.round(H * 0.07), r = Math.round(H * 0.28)
  // 바닥 그림자 + 판(위는 밝게, 아래는 살짝 어둡게) + 흰 테 + 진한 안쪽 선
  x.fillStyle = 'rgba(43,30,74,0.35)'; x.beginPath(); x.roundRect(pad, pad + H * 0.04, W - pad * 2, H - pad * 2, r); x.fill()
  const gr = x.createLinearGradient(0, 0, 0, H)
  gr.addColorStop(0, bg); gr.addColorStop(1, shade(bg, 0.9))
  x.fillStyle = gr; x.beginPath(); x.roundRect(pad, pad, W - pad * 2, H - pad * 2 - H * 0.03, r); x.fill()
  x.lineWidth = Math.max(4, H * 0.045); x.strokeStyle = '#ffffff'; x.stroke()
  x.lineWidth = Math.max(2, H * 0.02); x.strokeStyle = 'rgba(43,30,74,0.55)'
  x.beginPath(); x.roundRect(pad + H * 0.045, pad + H * 0.045, W - pad * 2 - H * 0.09, H - pad * 2 - H * 0.09 - H * 0.03, r * 0.7); x.stroke()
  // 글자
  const dark = lum(fg) < 0.55
  const outline = dark ? 'rgba(255,255,255,0.95)' : 'rgba(43,30,74,0.95)'
  const hasSub = !!sub
  const maxW = (W - pad * 2) * 0.84
  const label = icon ? `${icon} ${text}` : text
  let size = H * (hasSub ? 0.46 : 0.6)
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'
  x.font = `400 ${size}px ${SIGN_FONT}`
  const wText = x.measureText(label).width
  if (wText > maxW) { size *= maxW / wText; x.font = `400 ${size}px ${SIGN_FONT}` }
  const cy = hasSub ? H * 0.4 : H * 0.48
  x.lineWidth = Math.max(3, size * 0.16); x.strokeStyle = outline; x.strokeText(label, W / 2, cy)
  x.fillStyle = fg; x.fillText(label, W / 2, cy)
  if (hasSub) {
    let s2 = size * 0.46
    x.font = `400 ${s2}px ${SIGN_FONT}`
    const w2 = x.measureText(sub).width
    if (w2 > maxW) { s2 *= maxW / w2; x.font = `400 ${s2}px ${SIGN_FONT}` }
    x.lineWidth = Math.max(2, s2 * 0.16); x.strokeStyle = outline; x.strokeText(sub, W / 2, H * 0.74)
    x.fillStyle = fg; x.globalAlpha = 0.92; x.fillText(sub, W / 2, H * 0.74); x.globalAlpha = 1
  }
}

// 판 비율(aspect = 가로/세로)에 맞는 텍스처. 글꼴이 늦게 올라오면 다시 그린다
export function makeSignTexture(text, sub, bg, fg, aspect = 2.67, icon = '', width = 1024) {
  const c = document.createElement('canvas')
  c.width = width; c.height = Math.max(64, Math.round(width / aspect))
  const opts = { bg, fg, icon }
  paintSign(c, text, sub, opts)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  fontsReady().then(() => { paintSign(c, text, sub, opts); t.needsUpdate = true })
  return t
}

// 어느 각도에서도 보이는, 늘 같은 화면 크기의 이름표. anchor: 아래 가운데가 기준점(머리 위에 얹는다)
// px: 화면에서의 높이(css px). 깊이 검사를 꺼서 벽·건물에 가려도 보인다.
export function makeLabelSprite(text, sub, { bg = '#fff6ea', fg = '#2b2140', icon = '', px = 46, aspect = 3.2, track = (o) => o } = {}) {
  const tex = track(makeSignTexture(text, sub, bg, fg, aspect, icon, 768))
  const mat = track(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }))
  const sp = new THREE.Sprite(mat)
  sp.center.set(0.5, 0)
  sp.renderOrder = 30
  sp.userData.label = { px, aspect }
  return sp
}

// 매 프레임: 이름표를 화면에서 늘 같은 크기로 (거리에 비례해 키운다)
const _p = new THREE.Vector3()
// 2026-11-23: 월드 이름표(옷장·집게 보관함·간판…)가 화면 가장자리 버튼·조이스틱·미니맵 뒤에 겹쳐 반쯤 가려져 보이던 문제 —
// avoid(화면 사각형 목록, 캔버스 기준 css px)가 있으면 이름표가 그 위에 겹칠 때 숨긴다(버튼이 우선). keep=true 인 이름표(내 이름표 등)는 그대로.
const _q = new THREE.Vector3()
function overlapsAny(s, camera, viewW, viewH, avoid) {
  s.getWorldPosition(_q); _q.project(camera)
  if (_q.z > 1) return false
  const L = s.userData.label
  const hh = L.px * Math.min(1, Math.max(0.62, viewH / 720)), ww = hh * L.aspect
  const cx = (_q.x * 0.5 + 0.5) * viewW, by = (-_q.y * 0.5 + 0.5) * viewH // 아래 가운데가 기준점
  const x0 = cx - ww / 2, x1 = cx + ww / 2, y0 = by - hh, y1 = by
  for (const r of avoid) if (x0 < r.r && x1 > r.l && y0 < r.b && y1 > r.t) return true
  return false
}
export function scaleLabels(labels, camera, viewH, avoid = null, viewW = 0) {
  if (!viewH) return
  const k = 2 * Math.tan((camera.fov * Math.PI) / 360) / viewH
  for (const s of labels) {
    const L = s.userData.label
    s.getWorldPosition(_p)
    const h = _p.distanceTo(camera.position) * k * L.px * Math.min(1, Math.max(0.62, viewH / 720)) // 짧은 화면에서는 이름표도 작게
    s.scale.set(h * L.aspect, h, 1)
    if (avoid && !L.keep && s.material) { const hide = avoid.length > 0 && overlapsAny(s, camera, viewW, viewH, avoid); s.material.opacity = hide ? 0 : 1 }
  }
}
