// 기계 뒷판(유리 안쪽 맨 뒤) 나라별 풍경 일러스트 — 인형이 돋보이도록 채도·대비를 낮춘 중명도 그림 (512x576, 한 장)
import { makeCanvas, canvasTex, rng, vgrad, poly, disc, ell, glow, puff, leaf, TAU } from './draw.js?v=22'

const W = 512
const H = 576

function clouds(g, seed, color, a, n = 6) {
  const r = rng(seed)
  for (let i = 0; i < n; i++) puff(g, r() * W, H * (0.08 + r() * 0.3), 90 + r() * 80, color, a, r)
}

function boomhill(g) {
  // 2026-12 붐힐마을 광장: 맑은 아쿠아 하늘 + 뭉게구름 + 곤돌라 관람차 + 분수 광장 + 아기자기한 상점 + 떠다니는 물풍선
  vgrad(g, 0, 0, W, H, [[0, '#8fd6f5'], [0.45, '#c8ecfa'], [0.62, '#bfe8a8'], [1, '#79bf58']])
  clouds(g, 12, '#ffffff', 0.8, 5)
  disc(g, 420, 96, 34, 'rgba(255,246,190,0.9)')
  glow(g, 420, 96, 110, '255,244,180', 0.4)
  // 멀리 붐힐 언덕
  for (const [col, y, a] of [['#a8dcc0', 300, 0.85], ['#8fce92', 345, 0.9]]) {
    g.fillStyle = col
    g.globalAlpha = a
    g.beginPath()
    g.moveTo(0, H)
    g.lineTo(0, y)
    for (let x = 0; x <= W; x += 24) g.lineTo(x, y - 26 * Math.abs(Math.sin(x * 0.013 + y)))
    g.lineTo(W, H)
    g.fill()
  }
  g.globalAlpha = 1
  // 크레이지파크 관람차 (오른쪽 뒤): 바퀴 두 겹 + 알록달록 곤돌라
  const wx = 404
  const wy = 232
  const wr = 118
  g.strokeStyle = '#5a86c8'
  g.lineWidth = 7
  g.beginPath(); g.arc(wx, wy, wr, 0, TAU); g.stroke()
  g.lineWidth = 4
  g.beginPath(); g.arc(wx, wy, wr * 0.78, 0, TAU); g.stroke()
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU
    g.lineWidth = 3
    g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr); g.stroke()
    const gx = wx + Math.cos(a) * wr
    const gy = wy + Math.sin(a) * wr
    g.fillStyle = ['#ff7b8a', '#ffd15c', '#5fd8b8', '#5fa8f0'][i % 4]
    g.beginPath(); g.arc(gx, gy, 11, 0, TAU); g.fill()
    g.strokeStyle = '#3a4a6a'; g.lineWidth = 2; g.stroke()
    g.strokeStyle = '#5a86c8'
  }
  disc(g, wx, wy, 10, '#ffd15c')
  poly(g, [[wx - 6, wy], [wx - 52, 470], [wx - 34, 470]], '#7a9ac8')
  poly(g, [[wx + 6, wy], [wx + 52, 470], [wx + 34, 470]], '#7a9ac8')
  // 아기자기한 상점 집들 (왼쪽): 지붕·차양·창문·굴뚝
  const shop = (x, y, w, h, wall, roof, awn) => {
    g.fillStyle = wall
    g.fillRect(x - w / 2, y - h, w, h)
    poly(g, [[x - w / 2 - 10, y - h], [x, y - h - 34], [x + w / 2 + 10, y - h]], roof)
    g.fillStyle = awn
    for (let i = 0; i < 5; i++) g.fillRect(x - w / 2 + (i * w) / 5, y - h + h * 0.42, w / 5 - 1, 12)
    g.fillStyle = '#fff3c8'
    g.fillRect(x - w / 4, y - h + h * 0.6, w / 2, h * 0.26)
    g.strokeStyle = '#3a4a6a'
    g.lineWidth = 2
    g.strokeRect(x - w / 4, y - h + h * 0.6, w / 2, h * 0.26)
    g.fillStyle = '#6b8a5a'
    g.fillRect(x + w * 0.28, y - h - 22, 9, 22)
  }
  shop(78, 470, 92, 96, '#fff0d2', '#e8605a', '#ff8f8a')
  shop(176, 486, 74, 78, '#e8f4ff', '#4f9ae0', '#79c0ff')
  // 분수 광장 (가운데): 둥근 물빛 연못 + 물줄기
  ell(g, 256, 512, 128, 34, '#e8e2d2')
  ell(g, 256, 508, 104, 26, '#8fd8ff')
  ell(g, 256, 504, 78, 18, '#c8f0ff')
  g.fillStyle = '#ffffff'
  g.globalAlpha = 0.85
  for (const dx of [-38, 0, 38]) {
    g.beginPath()
    g.moveTo(256 + dx, 498)
    g.quadraticCurveTo(256 + dx + 10, 470, 256 + dx - 4, 448)
    g.quadraticCurveTo(256 + dx + 16, 468, 256 + dx + 10, 498)
    g.fill()
  }
  g.globalAlpha = 1
  // 광장 바닥 타일 결
  g.strokeStyle = 'rgba(255,255,255,0.35)'
  g.lineWidth = 2
  for (let i = 0; i < 4; i++) {
    g.beginPath(); g.ellipse(256, 512, 150 + i * 22, 40 + i * 6, 0, 0, Math.PI); g.stroke()
  }
  // 떠다니는 물풍선 (투명한 파랑·분홍)
  for (const [bx, by, br, bc] of [[96, 210, 26, 'rgba(96,176,255,0.75)'], [148, 158, 18, 'rgba(255,140,160,0.7)'], [318, 132, 22, 'rgba(120,220,200,0.7)'], [238, 244, 15, 'rgba(120,190,255,0.65)']]) {
    g.fillStyle = bc
    g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill()
    g.fillStyle = 'rgba(255,255,255,0.7)'
    g.beginPath(); g.arc(bx - br * 0.3, by - br * 0.35, br * 0.24, 0, TAU); g.fill()
  }
  // 깃발 줄 (광장 위)
  const cols = ['#ff7b8a', '#ffd15c', '#5fd8b8', '#ffffff']
  g.strokeStyle = 'rgba(255,255,255,0.8)'
  g.lineWidth = 2
  g.beginPath(); g.moveTo(40, 268); g.quadraticCurveTo(160, 300, 280, 262); g.stroke()
  for (let i = 0; i < 9; i++) {
    const t = i / 8
    const x = 40 + t * 240
    const y = 268 + Math.sin(t * Math.PI) * 26
    g.fillStyle = cols[i % 4]
    poly(g, [[x - 7, y], [x + 7, y], [x, y + 14]], cols[i % 4])
  }
}

function korea(g) {
  vgrad(g, 0, 0, W, H, [[0, '#9fcbe6'], [0.55, '#f5dcc0'], [1, '#e8c8a0']])
  clouds(g, 1, '#ffffff', 0.7)
  disc(g, 400, 120, 46, 'rgba(255,238,200,0.9)')
  glow(g, 400, 120, 120, '255,236,190', 0.4)
  // 능선 두 겹
  for (const [col, y, a] of [['#9db8c8', 330, 0.9], ['#7da596', 380, 0.95]]) {
    g.fillStyle = col
    g.globalAlpha = a
    g.beginPath()
    g.moveTo(0, H)
    g.lineTo(0, y)
    for (let x = 0; x <= W; x += 16) g.lineTo(x, y - 40 * Math.abs(Math.sin(x * 0.012 + y)) - 10)
    g.lineTo(W, H)
    g.fill()
  }
  g.globalAlpha = 1
  // 경복궁풍 지붕선
  const hanok = (x, y, w, h, roof) => {
    g.fillStyle = '#e6d2a8'
    g.fillRect(x - w * 0.4, y, w * 0.8, h * 0.5)
    g.fillStyle = '#a2412f'
    for (let i = 0; i < 4; i++) g.fillRect(x - w * 0.4 + i * w * 0.27, y, w * 0.05, h * 0.5)
    poly(g, [[x - w * 0.62, y + h * 0.1], [x - w * 0.34, y - h * 0.1], [x - w * 0.25, y - h * 0.5], [x + w * 0.25, y - h * 0.5], [x + w * 0.34, y - h * 0.1], [x + w * 0.62, y + h * 0.1], [x + w * 0.4, y + h * 0.04], [x - w * 0.4, y + h * 0.04]], roof)
  }
  hanok(150, 440, 200, 110, '#5c667a')
  hanok(370, 460, 170, 90, '#667084')
  g.fillStyle = '#b8a88c'
  g.fillRect(0, 520, W, 56)
  // 소나무
  g.fillStyle = '#6b4a34'
  g.fillRect(36, 380, 10, 150)
  for (const [x, y, rx] of [[42, 380, 52], [26, 430, 40], [66, 450, 36]]) ell(g, x, y, rx, 16, '#4a8a58')
}
function japan(g) {
  vgrad(g, 0, 0, W, H, [[0, '#b8d4f0'], [0.5, '#ffe4ee'], [1, '#f7d6c8']])
  disc(g, 380, 130, 50, 'rgba(235,70,60,0.85)') // 붉은 해
  clouds(g, 2, '#fff7fa', 0.8)
  // 후지산
  poly(g, [[40, 440], [210, 190], [250, 190], [470, 440]], '#9aa4d0')
  poly(g, [[190, 232], [210, 190], [250, 190], [270, 236], [248, 222], [230, 244], [212, 222]], '#fdfdff')
  g.fillStyle = '#8fc08a'
  g.fillRect(0, 430, W, 146)
  // 벚나무 가지와 꽃
  const r = rng(4)
  g.strokeStyle = '#7a5a4c'
  g.lineWidth = 9
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(-10, 150)
  g.quadraticCurveTo(120, 110, 220, 60)
  g.moveTo(90, 118)
  g.quadraticCurveTo(140, 150, 180, 170)
  g.stroke()
  for (let i = 0; i < 34; i++) disc(g, 40 + r() * 220, 50 + r() * 140, 12 + r() * 14, ['#ffb7cf', '#ffd2e0', '#ff9fc0'][i % 3])
  for (let i = 0; i < 26; i++) leaf(g, r() * W, 300 + r() * 250, 6 + r() * 4, r() * TAU, '#ffc2d6')
  // 오중탑
  for (let i = 0; i < 5; i++) {
    const k = 1 - i * 0.14
    const y = 330 + i * 24
    g.fillStyle = '#e8d8c0'
    g.fillRect(400 - 22 * k, y + 8, 44 * k, 18)
    poly(g, [[400 - 50 * k, y + 12], [400, y - 6], [400 + 50 * k, y + 12]], '#5a6478')
  }
}
function france(g) {
  vgrad(g, 0, 0, W, H, [[0, '#a8b4ee'], [0.45, '#f0c4dc'], [0.75, '#ffd8b8'], [1, '#f4d4b0']])
  clouds(g, 3, '#ffe2d6', 0.75)
  // 열기구
  for (const [x, y, c] of [[110, 130, '#e8606a'], [420, 90, '#5c7ce0']]) {
    ell(g, x, y, 28, 34, c)
    g.fillStyle = '#fff6ee'
    g.fillRect(x - 5, y - 34, 10, 68)
    g.fillStyle = '#6a4a3c'
    g.fillRect(x - 7, y + 46, 14, 10)
    g.strokeStyle = '#6a4a3c'
    g.lineWidth = 1.5
    g.beginPath()
    g.moveTo(x - 14, y + 28)
    g.lineTo(x - 6, y + 46)
    g.moveTo(x + 14, y + 28)
    g.lineTo(x + 6, y + 46)
    g.stroke()
  }
  // 에펠탑
  const ex = 256
  const base = 500
  g.fillStyle = '#8a7a86'
  g.beginPath()
  g.moveTo(ex - 78, base)
  g.quadraticCurveTo(ex - 40, base - 110, ex - 18, base - 220)
  g.lineTo(ex - 8, base - 340)
  g.lineTo(ex, base - 400)
  g.lineTo(ex + 8, base - 340)
  g.lineTo(ex + 18, base - 220)
  g.quadraticCurveTo(ex + 40, base - 110, ex + 78, base)
  g.lineTo(ex + 56, base)
  g.quadraticCurveTo(ex, base - 130, ex - 56, base)
  g.closePath()
  g.fill()
  g.fillRect(ex - 28, base - 225, 56, 8)
  g.fillRect(ex - 14, base - 345, 28, 6)
  // 오스만 지붕선
  g.fillStyle = '#d6c4b4'
  g.fillRect(0, 470, W, 106)
  for (let x = 0; x < W; x += 88) {
    poly(g, [[x, 470], [x + 12, 440], [x + 76, 440], [x + 88, 470]], '#7c8aa2')
    g.fillStyle = '#b86a4a'
    g.fillRect(x + 20, 424, 8, 20)
    g.fillStyle = '#d6c4b4'
  }
  g.fillStyle = '#8fa0b4'
  for (let x = 14; x < W; x += 30) g.fillRect(x, 490, 12, 22)
}
function usa(g) {
  vgrad(g, 0, 0, W, H, [[0, '#8cc4f2'], [0.6, '#d6ecfb'], [1, '#c6d6e4']])
  clouds(g, 5, '#ffffff', 0.85)
  const r = rng(6)
  const row = (base, minH, maxH, col, win) => {
    let x = -6
    while (x < W) {
      const w = 34 + r() * 40
      const h = minH + r() * (maxH - minH)
      g.fillStyle = col
      g.fillRect(x, base - h, w, h + 200)
      g.fillStyle = win
      for (let wy = base - h + 8; wy < base - 4; wy += 14) for (let wx = x + 5; wx < x + w - 6; wx += 10) if (r() > 0.55) g.fillRect(wx, wy, 4, 6)
      x += w + 2
    }
  }
  row(470, 70, 220, '#9fb2c8', 'rgba(255,255,255,0.55)')
  row(520, 40, 140, '#7e93ae', 'rgba(255,236,180,0.7)')
  // 자유의 여신상 실루엣
  const sx = 400
  const sy = 330
  g.fillStyle = '#6fb2a0'
  poly(g, [[sx - 24, sy + 190], [sx - 16, sy + 80], [sx - 10, sy + 10], [sx + 8, sy + 6], [sx + 16, sy - 70], [sx + 24, sy - 70], [sx + 20, sy + 20], [sx + 18, sy + 80], [sx + 26, sy + 190]], '#6fb2a0')
  disc(g, sx - 1, sy - 8, 12, '#6fb2a0')
  glow(g, sx + 20, sy - 82, 30, '255,226,140', 0.8)
  g.fillStyle = '#b8b2a6'
  g.fillRect(sx - 34, sy + 150, 68, 50)
  // 별
  for (let i = 0; i < 7; i++) {
    g.fillStyle = 'rgba(255,255,255,0.8)'
    g.beginPath()
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5
      const rr = k % 2 ? 5 : 12
      g.lineTo(60 + i * 56 + Math.cos(a) * rr, 40 + Math.sin(a) * rr)
    }
    g.closePath()
    g.fill()
  }
  g.fillStyle = '#c8202f'
  g.fillRect(0, 540, W, 12)
  g.fillStyle = '#f4f4f4'
  g.fillRect(0, 552, W, 12)
  g.fillStyle = '#1d3f8f'
  g.fillRect(0, 564, W, 12)
}
function brazil(g) {
  vgrad(g, 0, 0, W, H, [[0, '#6e8ee0'], [0.3, '#f4a8bc'], [0.52, '#ffb878'], [0.66, '#ffd89a'], [0.67, '#6cccd0'], [0.8, '#4fb8c4'], [1, '#e8d2a0']])
  clouds(g, 7, '#ffd2c0', 0.8)
  disc(g, 256, 330, 54, 'rgba(255,238,170,0.95)')
  glow(g, 256, 330, 170, '255,214,140', 0.5)
  // 팡지아수카르 + 예수상 언덕
  g.fillStyle = '#6d8a78'
  g.beginPath()
  g.moveTo(300, 380)
  g.quadraticCurveTo(320, 280, 390, 286)
  g.quadraticCurveTo(440, 292, 460, 340)
  g.quadraticCurveTo(496, 340, 512, 372)
  g.lineTo(512, 384)
  g.lineTo(300, 384)
  g.fill()
  g.fillStyle = '#4f8a60'
  g.beginPath()
  g.moveTo(-10, 384)
  g.quadraticCurveTo(70, 250, 150, 280)
  g.quadraticCurveTo(220, 310, 250, 384)
  g.fill()
  g.fillStyle = '#f2efe6'
  g.fillRect(96, 215, 9, 56)
  g.fillRect(64, 226, 73, 7)
  disc(g, 100, 208, 6, '#f2efe6')
  // 모래 + 야자수
  g.fillStyle = '#ecd6a4'
  g.fillRect(0, 440, W, 136)
  const palm = (x, y, s, flip) => {
    g.strokeStyle = '#7a5a3c'
    g.lineWidth = 9 * s
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(x, y + 200 * s)
    g.quadraticCurveTo(x + 26 * flip * s, y + 90 * s, x + 8 * flip * s, y)
    g.stroke()
    const tx = x + 8 * flip * s
    g.lineWidth = 6 * s
    for (let i = 0; i < 8; i++) {
      const a = Math.PI + (i / 7) * Math.PI
      g.strokeStyle = ['#2f9a4a', '#3fb058', '#268a40'][i % 3]
      g.beginPath()
      g.moveTo(tx, y)
      g.quadraticCurveTo(tx + Math.cos(a) * 60 * s, y + Math.sin(a) * 56 * s - 8, tx + Math.cos(a) * 100 * s, y + Math.sin(a) * 22 * s + 30 * s)
      g.stroke()
    }
  }
  palm(40, 330, 1.2, 1)
  palm(470, 310, 1.3, -1)
  // 색종이
  const r = rng(8)
  for (let i = 0; i < 60; i++) {
    g.fillStyle = ['#ffdf00', '#ff4fa3', '#35c0ff', '#2ee06a'][i % 4]
    g.fillRect(r() * W, r() * H, 7, 3)
  }
}

function australia(g) {
  vgrad(g, 0, 0, W, H, [[0, '#5eb4ee'], [0.35, '#bfe8fa'], [0.5, '#e6f6fb'], [0.51, '#3ec9cc'], [0.62, '#27b3bd'], [0.63, '#f6e6b0'], [1, '#e8cf8a']])
  clouds(g, 4, '#ffffff', 0.8)
  disc(g, 400, 110, 44, 'rgba(255,248,200,0.95)')
  glow(g, 400, 110, 130, '255,244,190', 0.45)
  // 낮은 붉은 흙 언덕
  g.fillStyle = '#d27a52'
  g.beginPath()
  g.moveTo(-10, 292)
  g.quadraticCurveTo(70, 236, 170, 250)
  g.quadraticCurveTo(250, 262, 290, 292)
  g.fill()
  g.fillStyle = '#c0643e'
  g.beginPath()
  g.moveTo(240, 292)
  g.quadraticCurveTo(340, 240, 440, 256)
  g.quadraticCurveTo(500, 266, 522, 292)
  g.fill()
  // 파도 거품 줄
  g.strokeStyle = 'rgba(255,255,255,0.8)'
  g.lineWidth = 4
  for (const y of [340, 372]) {
    g.beginPath()
    for (let x = 0; x <= W; x += 10) g.lineTo(x, y + 6 * Math.sin(x * 0.05 + y))
    g.stroke()
  }
  // 유칼립투스 두 그루
  const gum = (x, y, s) => {
    g.strokeStyle = '#e8e0cc'
    g.lineWidth = 8 * s
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(x, y + 190 * s)
    g.quadraticCurveTo(x + 14 * s, y + 90 * s, x, y)
    g.stroke()
    for (let k = 0; k < 6; k++) ell(g, x + (k - 2.5) * 20 * s, y + (k % 2) * 14 * s, 34 * s, 17 * s, ['#6ea88a', '#7fbb99', '#5b9a7e'][k % 3], (k - 2.5) * 0.18)
  }
  gum(70, 330, 1.2)
  gum(448, 340, 1.1)
  // 모래 위 조개와 노란 꽃
  const r = rng(12)
  for (let i = 0; i < 40; i++) disc(g, r() * W, 470 + r() * 100, 3, i % 3 ? '#ffd21f' : '#ffb8a0')
}

function newzealand(g) {
  vgrad(g, 0, 0, W, H, [[0, '#5ab4ea'], [0.3, '#a8dcf2'], [0.5, '#e4f6f6'], [0.51, '#7fd2d6'], [0.55, '#6cc9c4'], [0.56, '#7ccb84'], [1, '#4fa060']])
  clouds(g, 6, '#ffffff', 0.8)
  disc(g, 130, 110, 42, 'rgba(255,250,210,0.95)')
  glow(g, 130, 110, 120, '255,246,196', 0.4)
  // 지어낸 설산 능선(봉우리 여러 개, 눈 모자)
  const peaks = [[10, 70], [70, 150], [130, 100], [200, 190], [270, 110], [340, 170], [410, 95], [470, 140], [520, 80]]
  const base = 292
  g.fillStyle = '#86a3bf'
  g.beginPath()
  g.moveTo(-10, base)
  for (const [x, h] of peaks) { g.lineTo(x - 28, base - h * 0.6); g.lineTo(x, base - h); g.lineTo(x + 26, base - h * 0.62) }
  g.lineTo(530, base)
  g.fill()
  for (const [x, h] of peaks) poly(g, [[x, base - h], [x - 14, base - h * 0.76], [x - 5, base - h * 0.8], [x + 2, base - h * 0.72], [x + 13, base - h * 0.77]], '#ffffff')
  // 초록 구릉 두 겹
  g.fillStyle = '#6cbc78'
  g.beginPath()
  g.moveTo(-10, 330)
  g.quadraticCurveTo(110, 262, 250, 300)
  g.quadraticCurveTo(360, 330, 400, 380)
  g.lineTo(-10, 380)
  g.fill()
  g.fillStyle = '#58ac68'
  g.beginPath()
  g.moveTo(150, 380)
  g.quadraticCurveTo(330, 280, 530, 320)
  g.lineTo(530, 380)
  g.fill()
  // 나무 울타리 + 양 떼
  g.strokeStyle = '#8a6a48'
  g.lineWidth = 3
  g.beginPath(); g.moveTo(20, 352); g.quadraticCurveTo(130, 318, 250, 346); g.stroke()
  for (let i = 0; i <= 8; i++) { const t = i / 8; const x = 20 + 230 * t; const y = (1 - t) * (1 - t) * 352 + 2 * (1 - t) * t * 318 + t * t * 346; g.fillStyle = '#8a6a48'; g.fillRect(x - 2, y - 3, 4, 16) }
  const r0 = rng(14)
  for (let i = 0; i < 12; i++) { const x = 270 + r0() * 220; const y = 330 + r0() * 36; ell(g, x, y, 8, 6, '#fbf7ec'); ell(g, x + 7, y - 1, 3, 3.2, '#d8b896') }
  // 바람결 줄 (곡선 세 줄) + 나무고사리 둘 (펼친 잎만)
  g.strokeStyle = 'rgba(255,255,255,0.8)'
  g.lineWidth = 4
  g.lineCap = 'round'
  for (const [y, x0] of [[430, 30], [470, 150], [510, 60]]) {
    g.beginPath()
    for (let x = 0; x <= 260; x += 8) g.lineTo(x0 + x, y + 8 * Math.sin(x * 0.045 + y))
    g.stroke()
  }
  const fern = (x, y, s) => {
    g.strokeStyle = '#6a5240'
    g.lineWidth = 9 * s
    g.beginPath(); g.moveTo(x, y + 140 * s); g.quadraticCurveTo(x + 8 * s, y + 70 * s, x, y); g.stroke()
    for (let k = 0; k < 9; k++) {
      const a = -Math.PI * 0.95 + (k / 8) * Math.PI * 0.9
      g.strokeStyle = k % 2 ? '#3f9a58' : '#52ad66'
      g.lineWidth = 4 * s
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 40 * s, y + Math.sin(a) * 34 * s - 6 * s, x + Math.cos(a) * 78 * s, y + Math.sin(a) * 38 * s + 26 * s); g.stroke()
    }
  }
  fern(60, 372, 1.1)
  fern(452, 388, 1.0)
  const r = rng(9)
  for (let i = 0; i < 40; i++) disc(g, r() * W, 470 + r() * 100, 3, i % 3 ? '#ffffff' : '#ffe27a')
}
function canada(g) {
  vgrad(g, 0, 0, W, H, [[0, '#5b8fd0'], [0.28, '#a9d2f0'], [0.5, '#e8f5fc'], [0.51, '#dbeaf4'], [0.56, '#cde6f6'], [1, '#e6f4fb']])
  // 오로라 띠 (초록·청록·보라 번짐)
  for (const [x, y, rad, c] of [[150, 90, 150, '120,235,190'], [330, 70, 170, '110,215,235'], [470, 110, 120, '170,150,240']]) glow(g, x, y, rad, c, 0.5)
  clouds(g, 4, '#ffffff', 0.7)
  // 지어낸 뾰족 산맥 (눈 모자)
  const peaks = [[20, 90], [80, 170], [140, 120], [210, 210], [280, 130], [350, 190], [420, 110], [480, 160], [530, 90]]
  const base = 292
  g.fillStyle = '#8fa9c8'
  g.beginPath()
  g.moveTo(-10, base)
  for (const [x, h] of peaks) { g.lineTo(x - 28, base - h * 0.6); g.lineTo(x, base - h); g.lineTo(x + 26, base - h * 0.62) }
  g.lineTo(530, base)
  g.fill()
  for (const [x, h] of peaks) poly(g, [[x, base - h], [x - 14, base - h * 0.76], [x - 5, base - h * 0.8], [x + 2, base - h * 0.72], [x + 13, base - h * 0.77]], '#ffffff')
  // 눈 덮인 침엽수 줄과 단풍 든 나무 몇 그루
  const r0 = rng(21)
  for (let i = 0; i < 16; i++) {
    const x = 10 + i * 34 + r0() * 14
    const ht = 70 + r0() * 50
    poly(g, [[x, 372 - ht], [x - ht * 0.28, 372 - ht * 0.3], [x - ht * 0.14, 372 - ht * 0.3], [x - ht * 0.34, 372], [x + ht * 0.34, 372], [x + ht * 0.14, 372 - ht * 0.3], [x + ht * 0.28, 372 - ht * 0.3]], i % 3 ? '#2f6a5a' : '#3a7a66')
    poly(g, [[x, 372 - ht], [x - ht * 0.16, 372 - ht * 0.62], [x + ht * 0.16, 372 - ht * 0.62]], '#f4fbff')
  }
  for (const x of [120, 300, 460]) { g.fillStyle = '#7a5238'; g.fillRect(x - 3, 336, 6, 40); disc(g, x, 322, 26, '#e0762c'); disc(g, x - 14, 334, 17, '#e5484d'); disc(g, x + 14, 332, 18, '#f2a33a') }
  // 얼어붙은 호수 (결 줄무늬 + 갈라진 금) 와 눈 쌓인 바닥
  vgrad(g, 0, 372, W, H - 372, [[0, '#cfe9f8'], [1, '#e6f4fb']])
  g.strokeStyle = 'rgba(255,255,255,0.85)'
  g.lineWidth = 4
  g.lineCap = 'round'
  for (const [x, y] of [[40, 430], [200, 480], [360, 440], [100, 530], [300, 540]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 90, y - 28); g.stroke() }
  g.strokeStyle = 'rgba(90,150,200,0.45)'
  g.lineWidth = 2
  g.beginPath(); g.moveTo(60, 500); g.lineTo(120, 478); g.lineTo(150, 500); g.lineTo(220, 460); g.moveTo(150, 500); g.lineTo(165, 548); g.stroke()
  const r = rng(11)
  for (let i = 0; i < 40; i++) disc(g, r() * W, 400 + r() * 170, 2.6, i % 3 ? '#ffffff' : '#bfe4fa')
}
function space_moon(g) {
  // 달: 짙은 밤하늘 + 지구 + 크레이터 지형 + 별
  vgrad(g, 0, 0, W, H, [[0, '#120e26'], [0.5, '#241d40'], [0.75, '#443a62'], [1, '#6a6088']])
  const r = rng(51)
  for (let i = 0; i < 90; i++) disc(g, r() * W, r() * H * 0.65, 1.4 + r() * 2, i % 4 ? '#ffffff' : '#ffe9a0')
  // 지구
  const ex = 400, ey = 110, er = 56
  g.save()
  g.beginPath(); g.arc(ex, ey, er, 0, TAU); g.clip()
  g.fillStyle = '#2f6fc0'; g.fillRect(ex - er, ey - er, er * 2, er * 2)
  g.fillStyle = '#3fa05a'
  for (const [dx, dy, rr] of [[-14, 0, 28], [16, 14, 20], [-6, -18, 16], [20, -10, 14]]) disc(g, ex + dx, ey + dy, rr, '#3fa05a')
  g.fillStyle = 'rgba(255,255,255,0.35)'
  disc(g, ex - 10, ey - 20, 18, 'rgba(255,255,255,0.35)')
  g.restore()
  g.strokeStyle = 'rgba(255,255,255,0.4)'
  g.lineWidth = 2
  g.beginPath(); g.arc(ex, ey, er, 0, TAU); g.stroke()
  glow(g, ex, ey, er * 1.6, '90,150,220', 0.3)
  // 달 표면(크레이터 언덕)
  g.fillStyle = '#9b93b6'
  g.beginPath()
  g.moveTo(0, 430)
  for (let x = 0; x <= W; x += 16) g.lineTo(x, 430 - 26 * Math.abs(Math.sin(x * 0.012)) - 10 * Math.abs(Math.sin(x * 0.031 + 2)))
  g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill()
  for (let i = 0; i < 14; i++) {
    const cx = 20 + i * 38 + (i % 3) * 10
    const cy = 460 + (i % 4) * 26
    g.fillStyle = 'rgba(100,92,128,0.6)'
    disc(g, cx, cy, 10 + (i % 3) * 7, 'rgba(100,92,128,0.6)')
    g.fillStyle = 'rgba(200,196,220,0.4)'
    disc(g, cx - 3, cy - 3, 3, 'rgba(200,196,220,0.4)')
  }
}
function space_mars(g) {
  // 화성: 붉은 하늘 + 모래바람 줄 + 붉은 사막 능선 + 작은 위성 2개
  vgrad(g, 0, 0, W, H, [[0, '#e8a87a'], [0.4, '#c1502e'], [0.75, '#8a3018'], [1, '#5a2010']])
  disc(g, 90, 90, 20, 'rgba(255,214,180,0.75)')
  disc(g, 430, 150, 10, 'rgba(255,214,180,0.6)')
  g.strokeStyle = 'rgba(255,214,180,0.3)'
  g.lineWidth = 6
  for (const yy of [160, 230, 300]) {
    g.beginPath()
    for (let x = 0; x <= W; x += 10) g.lineTo(x, yy + Math.sin(x * 0.01 + yy) * 20)
    g.stroke()
  }
  // 능선 두 겹(앞뒤)
  for (const [col, y, a] of [['#9a4624', 400, 0.9], ['#7a3018', 460, 0.95]]) {
    g.fillStyle = col
    g.globalAlpha = a
    g.beginPath()
    g.moveTo(0, H)
    g.lineTo(0, y)
    for (let x = 0; x <= W; x += 16) g.lineTo(x, y - 60 * Math.abs(Math.sin(x * 0.01 + y)) - 10)
    g.lineTo(W, H)
    g.fill()
  }
  g.globalAlpha = 1
  const r = rng(61)
  for (let i = 0; i < 10; i++) disc(g, r() * W, 500 + r() * 60, 6 + r() * 10, 'rgba(60,20,8,0.4)')
}
function space_saturn(g) {
  // 토성: 짙은 우주 배경 + 거대한 토성(고리) + 별무리 + 작은 위성
  vgrad(g, 0, 0, W, H, [[0, '#0c0a1e'], [0.6, '#1e1a3c'], [1, '#2e2a54']])
  const r = rng(71)
  for (let i = 0; i < 120; i++) disc(g, r() * W, r() * H, 1 + r() * 2.2, i % 5 ? '#ffffff' : '#ffe9a0')
  const px = 300, py = 220, pr = 78
  g.save()
  g.translate(px, py); g.rotate(-0.35)
  g.fillStyle = '#d9b35a'
  g.beginPath(); g.ellipse(0, 0, pr * 1.9, pr * 0.5, 0, 0, TAU); g.fill()
  g.restore()
  disc(g, px, py, pr, '#e8c87a')
  g.fillStyle = 'rgba(170,130,60,0.35)'
  disc(g, px - pr * 0.3, py + pr * 0.2, pr * 0.55, 'rgba(170,130,60,0.35)')
  g.save()
  g.translate(px, py); g.rotate(-0.35)
  g.strokeStyle = '#ffe9a0'
  g.lineWidth = 4
  g.beginPath(); g.ellipse(0, 0, pr * 1.45, pr * 0.36, 0, 0, TAU); g.stroke()
  g.strokeStyle = 'rgba(20,16,50,0.5)'
  g.lineWidth = 2
  g.beginPath(); g.ellipse(0, 0, pr * 1.65, pr * 0.42, 0, 0, TAU); g.stroke()
  g.restore()
  // 작은 얼음 위성 + 고리 부스러기
  disc(g, 460, 110, 16, '#cfe6ee')
  disc(g, 70, 480, 9, '#cfe6ee')
  const r2 = rng(77)
  for (let i = 0; i < 24; i++) disc(g, r2() * W, 470 + r2() * 90, 1.6 + r2() * 2.4, i % 2 ? '#e8c87a' : '#fff6e0')
}
function space_jupiter(g) {
  // 목성: 짙은 갈색 우주 배경 + 거대한 목성(가로 줄무늬+대적점) + 별무리 + 소용돌이 먼지
  vgrad(g, 0, 0, W, H, [[0, '#140c04'], [0.6, '#3a2410'], [1, '#5a3a1e']])
  const r = rng(91)
  for (let i = 0; i < 100; i++) disc(g, r() * W, r() * H, 1 + r() * 2, i % 5 ? '#ffffff' : '#ffd98a')
  const px = 300, py = 220, pr = 90
  g.save()
  g.beginPath(); g.arc(px, py, pr, 0, TAU); g.clip()
  const bands = ['#d9b98a', '#8a5a34', '#6b4225', '#c79a64', '#a2703e', '#e8c87a']
  for (let i = 0; i < bands.length; i++) {
    g.fillStyle = bands[i % bands.length]
    g.fillRect(px - pr, py - pr + (i * pr * 2) / bands.length, pr * 2, (pr * 2) / bands.length + 1)
  }
  g.fillStyle = '#c1502e'
  g.beginPath(); g.ellipse(px + pr * 0.32, py + pr * 0.12, pr * 0.22, pr * 0.13, 0, 0, TAU); g.fill()
  g.restore()
  g.strokeStyle = 'rgba(0,0,0,0.3)'
  g.lineWidth = 2
  g.beginPath(); g.arc(px, py, pr, 0, TAU); g.stroke()
  // 소용돌이 먼지 입자(흩어진 작은 점)
  const r2 = rng(97)
  for (let i = 0; i < 24; i++) disc(g, r2() * W, 470 + r2() * 90, 1.6 + r2() * 2.4, i % 2 ? '#e8835a' : '#fff0d0')
}
const PAINT = { boomhill, korea, japan, france, usa, brazil, australia, newzealand, canada, space_moon, space_mars, space_saturn, space_jupiter }

export function countryBackPanel(cid) {
  const [c, g] = makeCanvas(W, H)
  ;(PAINT[cid] || korea)(g)
  // 인형이 돋보이도록 전체를 살짝 흐리게(밝은 안개)
  g.fillStyle = 'rgba(255,255,255,0.16)'
  g.fillRect(0, 0, W, H)
  return canvasTex(c)
}
