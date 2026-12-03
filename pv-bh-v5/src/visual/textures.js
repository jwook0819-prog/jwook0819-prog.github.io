// 코드로 그리는 텍스처 모음 (캔버스 → Three.js 텍스처). 외부 이미지 파일 없음.
// 모두 작게(최대 1024×512) 만들어 모바일 메모리를 아낀다.
import * as THREE from 'three'
import { PALETTE } from './palette.js?v=32'

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

function toTexture(c, { srgb = true, repeat = null } = {}) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(repeat[0], repeat[1])
  }
  return t
}

// 결정적 의사 난수 (매번 같은 무늬)
function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
}

function heart(g, x, y, s) {
  g.beginPath()
  g.moveTo(x, y + s * 0.35)
  g.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.35)
  g.bezierCurveTo(x - s * 0.5, y + s * 0.65, x, y + s * 0.8, x, y + s)
  g.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.65, x + s * 0.5, y + s * 0.35)
  g.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.35)
  g.fill()
}

function star(g, x, y, r) {
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.45 : r
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  g.closePath()
  g.fill()
}

// 단청 색 띠 (한국 테마 모티프 — 국기는 쓰지 않는다). 녹청 바탕에 주홍·군청·황색 무늬를 반복
const DANCHEONG = { green: '#2f9e8f', red: '#e2463c', blue: '#2b4fa8', yellow: '#f5c542', white: '#fff6e5', dark: '#1d3b4a' }
function dancheongBand(g, x, y, w, h) {
  g.save()
  roundRectPath(g, x, y, w, h, h / 2)
  g.clip()
  g.fillStyle = DANCHEONG.green
  g.fillRect(x, y, w, h)
  const step = h * 1.6
  for (let i = 0, cx = x + step / 2; cx < x + w + step; i++, cx += step) {
    const cy = y + h / 2
    // 마름모 + 가운데 원 (머리초 무늬를 단순화)
    g.fillStyle = i % 2 ? DANCHEONG.red : DANCHEONG.blue
    g.beginPath()
    g.moveTo(cx, y + h * 0.1)
    g.lineTo(cx + h * 0.55, cy)
    g.lineTo(cx, y + h * 0.9)
    g.lineTo(cx - h * 0.55, cy)
    g.closePath()
    g.fill()
    g.fillStyle = DANCHEONG.yellow
    g.beginPath()
    g.arc(cx, cy, h * 0.18, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = DANCHEONG.white
    g.fillRect(cx + step / 2 - h * 0.06, y, h * 0.12, h)
  }
  g.restore()
  g.lineWidth = 4
  g.strokeStyle = DANCHEONG.dark
  roundRectPath(g, x, y, w, h, h / 2)
  g.stroke()
}

// 청사초롱 (위 파랑 · 아래 빨강 등롱, 노란 테·술)
function lantern(g, cx, cy, s) {
  g.save()
  g.lineWidth = s * 0.06
  g.strokeStyle = '#3a2418'
  g.beginPath()
  g.moveTo(cx, cy - s * 0.95)
  g.lineTo(cx, cy - s * 0.6)
  g.stroke()
  g.beginPath()
  g.ellipse(cx, cy, s * 0.42, s * 0.6, 0, 0, Math.PI * 2)
  g.clip()
  g.fillStyle = '#2b4fa8'
  g.fillRect(cx - s, cy - s, s * 2, s * 0.85)
  g.fillStyle = '#d8343f'
  g.fillRect(cx - s, cy - s * 0.15, s * 2, s * 1.2)
  const rg = g.createRadialGradient(cx, cy, 0, cx, cy, s * 0.55)
  rg.addColorStop(0, 'rgba(255,240,190,0.55)')
  rg.addColorStop(1, 'rgba(255,240,190,0)')
  g.fillStyle = rg
  g.fillRect(cx - s, cy - s, s * 2, s * 2)
  g.restore()
  g.save()
  g.lineWidth = s * 0.07
  g.strokeStyle = '#2B1E4A'
  g.beginPath()
  g.ellipse(cx, cy, s * 0.42, s * 0.6, 0, 0, Math.PI * 2)
  g.stroke()
  g.fillStyle = '#f5c542'
  roundRectPath(g, cx - s * 0.3, cy - s * 0.72, s * 0.6, s * 0.18, s * 0.06)
  g.fill()
  g.stroke()
  roundRectPath(g, cx - s * 0.3, cy + s * 0.55, s * 0.6, s * 0.18, s * 0.06)
  g.fill()
  g.stroke()
  g.strokeStyle = '#d8343f'
  g.lineWidth = s * 0.08
  g.beginPath()
  g.moveTo(cx, cy + s * 0.73)
  g.lineTo(cx, cy + s * 1.05)
  g.stroke()
  g.restore()
}

// 상단 간판: "한 판 더!" + "ONE MORE GRAB" + 단청 띠 + 청사초롱 + "1-1 · 한국" 스테이지 표시
// 제목 글꼴(Jua)은 main.js 가 글꼴을 다 불러온 뒤에 기계를 만들어서 적용된다
export const SIGN_TEX_W = 1024
export const SIGN_TEX_H = 184 // 낮은 간판 비율 (시야를 덜 가리도록 1024x288 에서 줄임)
// style: 나라별 간판 스타일(cabinetDecor.signStyle). null 이면 기존 한국 단청 간판
export function signTexture(stageLabel = '1-1 · 한국 KOREA', style = null) {
  const [c, g] = canvas(SIGN_TEX_W, SIGN_TEX_H)
  const grad = g.createLinearGradient(0, 0, 0, SIGN_TEX_H)
  grad.addColorStop(0, style ? style.top : '#ff6fa6')
  grad.addColorStop(1, style ? style.bot : '#e23d7e')
  g.fillStyle = grad
  roundRectPath(g, 0, 0, SIGN_TEX_W, SIGN_TEX_H, 36)
  g.fill()
  g.fillStyle = 'rgba(255,255,255,0.1)'
  const r = rng(7)
  for (let i = 0; i < 30; i++) {
    g.beginPath()
    g.arc(r() * 1024, 30 + r() * 124, 5 + r() * 10, 0, Math.PI * 2)
    g.fill()
  }
  if (style && style.arcade) {
    // 붐힐마을 아케이드 간판: 위아래 물방울 띠 + 양끝 물풍선 엠블럼 + 네온 테두리. 제목은 BOOMHILL ARCADE
    style.band(g, 40, 6, 944, 16)
    style.band(g, 40, 162, 944, 16)
    style.orn(g, 96, 92, 44)
    style.orn(g, 928, 92, 44)
    g.save()
    roundRectPath(g, 3, 3, SIGN_TEX_W - 6, SIGN_TEX_H - 6, 32)
    g.strokeStyle = 'rgba(53,224,255,0.9)'
    g.lineWidth = 5
    g.stroke()
    g.restore()
  } else if (style && !style.korean) {
    style.band(g, 40, 8, 944, 18)
    style.band(g, 40, 158, 944, 18)
    style.orn(g, 108, 96, 50)
    style.orn(g, 916, 96, 50)
  } else {
    dancheongBand(g, 40, 8, 944, 18)
    dancheongBand(g, 40, 158, 944, 18)
    lantern(g, 108, 96, 50)
    lantern(g, 916, 96, 50)
  }

  const font = "'Jua', 'Malgun Gothic', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif"
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  if (style && style.arcade) {
    // BOOMHILL ARCADE (영문 크게) + 붐힐마을 인형뽑기 (한글 작게)
    g.font = `82px ${font}`
    g.fillStyle = style.shadow
    g.fillText('BOOMHILL ARCADE', 512, 96)
    g.fillStyle = '#0a1a4a'
    g.fillText('BOOMHILL ARCADE', 512, 92)
    g.lineWidth = 13
    g.strokeStyle = '#0a1a4a'
    g.strokeText('BOOMHILL ARCADE', 512, 86)
    const grd = g.createLinearGradient(0, 50, 0, 122)
    grd.addColorStop(0, '#ffffff')
    grd.addColorStop(1, '#bfefff')
    g.fillStyle = grd
    g.fillText('BOOMHILL ARCADE', 512, 86)
    g.font = `30px ${font}`
    g.lineWidth = 6
    g.strokeText('붐힐마을 인형뽑기', 512, 146)
    g.fillStyle = '#ffe066'
    g.fillText('붐힐마을 인형뽑기', 512, 146)
  } else {
  g.font = `84px ${font}`
  // 아래 그림자 → 진한 테두리 → 흰 글자 (입체 스티커 느낌)
  g.fillStyle = style ? style.shadow : '#8a1846'
  g.fillText('한 판 더!', 512, 90)
  g.lineWidth = 12
  g.strokeStyle = '#2B1E4A'
  g.strokeText('한 판 더!', 512, 84)
  g.fillStyle = '#ffffff'
  g.fillText('한 판 더!', 512, 84)
  g.font = `30px ${font}`
  g.lineWidth = 6
  g.strokeText('ONE MORE GRAB', 512, 140)
  g.fillStyle = '#ffe066'
  g.fillText('ONE MORE GRAB', 512, 140)
  }
  // 스테이지 표시 (위 단청 띠 가운데에 걸친 크림색 알약)
  g.font = `26px ${font}`
  const lw = g.measureText(stageLabel).width + 36
  g.fillStyle = '#fff6e5'
  g.lineWidth = 4
  g.strokeStyle = '#2B1E4A'
  roundRectPath(g, 512 - lw / 2, 3, lw, 36, 18)
  g.fill()
  g.stroke()
  g.fillStyle = '#2B1E4A'
  g.fillText(stageLabel, 512, 22)
  return toTexture(c)
}
// 기계 안쪽 뒷판 (한국 테마): 분홍 밤하늘 + 보름달 + 전통 구름무늬 + 아래쪽 기와 지붕 실루엣
export function koreaBackPanelTexture() {
  const [c, g] = canvas(704, 768)
  const grad = g.createLinearGradient(0, 0, 0, 768)
  grad.addColorStop(0, '#ffd9e8')
  grad.addColorStop(0.65, '#ffc2d8')
  grad.addColorStop(1, '#f7a9c6')
  g.fillStyle = grad
  g.fillRect(0, 0, 704, 768)
  // 보름달 (은은한 빛 번짐)
  const mx = 520
  const my = 170
  const halo = g.createRadialGradient(mx, my, 40, mx, my, 170)
  halo.addColorStop(0, 'rgba(255,248,214,0.85)')
  halo.addColorStop(1, 'rgba(255,248,214,0)')
  g.fillStyle = halo
  g.fillRect(0, 0, 512, 400)
  g.fillStyle = '#fff6d6'
  g.beginPath()
  g.arc(mx, my, 78, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = 'rgba(240,214,170,0.45)'
  for (const [dx, dy, rr] of [[-20, -18, 16], [18, 10, 11], [-6, 28, 9], [30, -26, 7]]) {
    g.beginPath()
    g.arc(mx + dx, my + dy, rr, 0, Math.PI * 2)
    g.fill()
  }
  // 전통 구름무늬 (말린 꼬리가 있는 구름)
  function cloud(x, y, s, a) {
    g.save()
    g.translate(x, y)
    g.scale(s, s)
    g.fillStyle = `rgba(255,255,255,${a})`
    g.strokeStyle = `rgba(255,140,180,${a * 0.6})`
    g.lineWidth = 3
    g.beginPath()
    g.arc(0, 0, 22, Math.PI, 0)
    g.arc(34, 4, 16, Math.PI, 0)
    g.arc(62, 8, 12, Math.PI * 1.1, Math.PI * 0.2)
    g.lineTo(-24, 22)
    g.closePath()
    g.fill()
    g.beginPath()
    g.arc(-8, 6, 9, Math.PI * 0.2, Math.PI * 1.8)
    g.stroke()
    g.beginPath()
    g.arc(30, 10, 7, Math.PI * 0.2, Math.PI * 1.8)
    g.stroke()
    g.restore()
  }
  cloud(70, 120, 1.3, 0.75)
  cloud(250, 300, 1.0, 0.6)
  cloud(400, 330, 0.8, 0.55)
  cloud(560, 470, 0.9, 0.5)
  cloud(190, 560, 0.7, 0.45)
  cloud(60, 420, 0.9, 0.5)
  // 아래쪽 기와 지붕 실루엣 (처마 끝이 위로 들린 곡선)
  function roof(y, w, h, x0, color) {
    g.fillStyle = color
    g.beginPath()
    g.moveTo(x0 - w * 0.08, y + h * 0.05)
    g.quadraticCurveTo(x0 + w * 0.15, y + h * 0.55, x0 + w * 0.32, y - h * 0.4)
    g.lineTo(x0 + w * 0.68, y - h * 0.4)
    g.quadraticCurveTo(x0 + w * 0.85, y + h * 0.55, x0 + w * 1.08, y + h * 0.05)
    g.lineTo(x0 + w * 0.92, y + h * 0.35)
    g.lineTo(x0 + w * 0.92, 768)
    g.lineTo(x0 + w * 0.08, 768)
    g.lineTo(x0 + w * 0.08, y + h * 0.35)
    g.closePath()
    g.fill()
  }
  roof(560, 300, 90, -40, 'rgba(236,120,165,0.45)')
  roof(600, 280, 80, 250, 'rgba(236,120,165,0.45)')
  roof(650, 260, 70, 110, 'rgba(214,92,142,0.55)')
  roof(560, 300, 90, 440, 'rgba(236,120,165,0.4)')
  return toTexture(c)
}

// 기계 앞면 아래 무늬 패널 — 붐힐마을 아케이드판 (2026-12): 남색 바탕 + 물풍선 엠블럼 + 깃발 줄 + 별
// (예전 분홍 하트·별 패널 대신 붐힐마을 테마에서만 쓴다)
export function arcadePanelTexture() {
  const [c, g] = canvas(512, 512)
  const grad = g.createLinearGradient(0, 0, 512, 512)
  grad.addColorStop(0, '#123a92')
  grad.addColorStop(0.55, '#1b4bb0')
  grad.addColorStop(1, '#0a1a4a')
  g.fillStyle = grad
  g.fillRect(0, 0, 512, 512)
  // 별·물방울 잔무늬
  const r = rng(19)
  for (let i = 0; i < 60; i++) {
    const x = r() * 512
    const y = r() * 512
    if (i % 3 === 0) star(g, x, y, 4 + r() * 5)
    else {
      g.fillStyle = i % 2 ? 'rgba(53,224,255,0.35)' : 'rgba(255,255,255,0.22)'
      g.beginPath(); g.arc(x, y, 2.5 + r() * 4, 0, Math.PI * 2); g.fill()
    }
    g.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.5)' : g.fillStyle
  }
  // 가운데 물풍선 엠블럼
  const cx = 256
  const cy = 236
  g.fillStyle = 'rgba(255,255,255,0.14)'
  g.beginPath(); g.arc(cx, cy, 128, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#2f8bff'
  g.beginPath(); g.arc(cx, cy, 86, 0, Math.PI * 2); g.fill()
  g.lineWidth = 8
  g.strokeStyle = '#0a1a4a'
  g.stroke()
  g.fillStyle = 'rgba(255,255,255,0.8)'
  g.beginPath(); g.arc(cx - 30, cy - 30, 22, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#2f8b4a'
  g.beginPath(); g.arc(cx + 30, cy + 26, 16, 0, Math.PI * 2); g.fill()
  // 위아래 깃발 줄
  const flag = (y, n) => {
    const cols = ['#ff7b8a', '#ffd15c', '#5fd8b8', '#ffffff']
    g.strokeStyle = 'rgba(255,255,255,0.7)'
    g.lineWidth = 3
    g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(256, y + 46, 512, y); g.stroke()
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const x = t * 512
      const yy = y + Math.sin(t * Math.PI) * 46
      g.fillStyle = cols[i % 4]
      g.beginPath(); g.moveTo(x - 11, yy); g.lineTo(x + 11, yy); g.lineTo(x, yy + 22); g.closePath(); g.fill()
    }
  }
  flag(54, 11)
  flag(430, 11)
  return toTexture(c)
}

// 기계 뒷판: 연분홍 바탕 + 하트·별 무늬 (위쪽이 조금 밝다)
export function backPanelTexture() {
  const [c, g] = canvas(512, 512)
  const grad = g.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, '#ffdbe8')
  grad.addColorStop(1, '#ffb8d0')
  g.fillStyle = grad
  g.fillRect(0, 0, 512, 512)
  const r = rng(3)
  for (let i = 0; i < 26; i++) {
    const x = (i % 5) * 110 + 40 + ((Math.floor(i / 5) % 2) * 55)
    const y = Math.floor(i / 5) * 100 + 20 + r() * 10
    g.fillStyle = i % 3 ? 'rgba(255,255,255,0.55)' : 'rgba(255,120,165,0.35)'
    if (i % 2) heart(g, x, y, 34 + r() * 10)
    else star(g, x, y + 18, 16 + r() * 6)
  }
  return toTexture(c)
}

// 펠트 바닥: 잔잔한 섬유 노이즈 (반복 텍스처)
export function feltTexture() {
  const [c, g] = canvas(256, 256)
  g.fillStyle = PALETTE.felt
  g.fillRect(0, 0, 256, 256)
  const img = g.getImageData(0, 0, 256, 256)
  const r = rng(11)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * 26
    img.data[i] += n
    img.data[i + 1] += n
    img.data[i + 2] += n
  }
  g.putImageData(img, 0, 0)
  // 짧은 섬유 결
  g.strokeStyle = 'rgba(255,255,255,0.06)'
  for (let i = 0; i < 600; i++) {
    const x = r() * 256
    const y = r() * 256
    const a = r() * Math.PI
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5)
    g.stroke()
  }
  return toTexture(c, { repeat: [3, 3] })
}

// 유리: 거의 투명 + 옅은 대각선 반사 줄 (RGBA)
export function glassTexture(baseAlpha) {
  const [c, g] = canvas(256, 256)
  g.fillStyle = `rgba(235,245,255,${baseAlpha})`
  g.fillRect(0, 0, 256, 256)
  g.save()
  g.translate(128, 128)
  g.rotate(-0.6)
  const band = (x, w, a) => {
    const lg = g.createLinearGradient(x - w, 0, x + w, 0)
    lg.addColorStop(0, 'rgba(255,255,255,0)')
    lg.addColorStop(0.5, `rgba(255,255,255,${a})`)
    lg.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = lg
    g.fillRect(x - w, -300, w * 2, 600)
  }
  band(-70, 26, 0.09)
  band(-30, 8, 0.07)
  band(80, 14, 0.05)
  g.restore()
  return toTexture(c)
}

// 배경 (한국 테마, 은은하게): 남색~보라 밤하늘 + 보름달 + 먼 기와 지붕 실루엣 + 청사초롱 빛 망울
export function backgroundTexture() {
  const [c, g] = canvas(512, 1024)
  const grad = g.createLinearGradient(0, 0, 0, 1024)
  grad.addColorStop(0, '#171533')
  grad.addColorStop(0.5, '#2e2350')
  grad.addColorStop(1, '#24182f')
  g.fillStyle = grad
  g.fillRect(0, 0, 512, 1024)
  const r = rng(5)
  // 별
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.35})`
    g.fillRect(r() * 512, r() * 520, 1.6, 1.6)
  }
  // 보름달 (왼쪽 위)
  const mx = 90
  const my = 250
  const halo = g.createRadialGradient(mx, my, 20, mx, my, 150)
  halo.addColorStop(0, 'rgba(255,236,190,0.45)')
  halo.addColorStop(1, 'rgba(255,236,190,0)')
  g.fillStyle = halo
  g.fillRect(0, 80, 300, 340)
  g.fillStyle = 'rgba(255,244,214,0.9)'
  g.beginPath()
  g.arc(mx, my, 42, 0, Math.PI * 2)
  g.fill()
  // 먼 기와 지붕 실루엣 (가로로 이어진 처마)
  g.fillStyle = 'rgba(14,10,30,0.75)'
  g.beginPath()
  g.moveTo(0, 700)
  for (let x = 0; x <= 512; x += 128) {
    g.quadraticCurveTo(x + 20, 690, x + 34, 640)
    g.lineTo(x + 94, 640)
    g.quadraticCurveTo(x + 108, 690, x + 128, 676)
  }
  g.lineTo(512, 1024)
  g.lineTo(0, 1024)
  g.closePath()
  g.fill()
  // 청사초롱 빛 망울 (빨강·파랑·따뜻한 노랑)
  const colors = ['255,96,96', '96,140,255', '255,210,120']
  for (let i = 0; i < 26; i++) {
    const x = r() * 512
    const y = 560 + r() * 260
    const rad = 10 + r() * 40
    const col = colors[i % colors.length]
    const rg = g.createRadialGradient(x, y, 0, x, y, rad)
    rg.addColorStop(0, `rgba(${col},${0.2 + r() * 0.2})`)
    rg.addColorStop(1, `rgba(${col},0)`)
    g.fillStyle = rg
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  return toTexture(c)
}

// 오락실 바닥: 체크 타일 + 가장자리로 갈수록 어두워짐(배경과 자연스럽게 섞이도록 알파)
export function arcadeFloorTextures() {
  const [c, g] = canvas(512, 512)
  const n = 16
  const s = 512 / n
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      g.fillStyle = (i + j) % 2 ? '#3b2a4d' : '#2a1f3a'
      g.fillRect(i * s, j * s, s, s)
    }
  }
  const map = toTexture(c)
  const [ca, ga] = canvas(256, 256)
  const rg = ga.createRadialGradient(128, 128, 10, 128, 128, 128)
  rg.addColorStop(0, '#ffffff')
  rg.addColorStop(0.45, '#bbbbbb')
  rg.addColorStop(1, '#000000')
  ga.fillStyle = rg
  ga.fillRect(0, 0, 256, 256)
  const alpha = toTexture(ca, { srgb: false })
  return { map, alpha }
}
