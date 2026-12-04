// 붐힐마을 3D 캐릭터 7종 절차적 지오메트리 빌더 (InstancedMesh / 도감 썸네일 / GLB 로드 전 즉시 렌더용)
import { makeParts, eyes, smile } from './partsKit.js?v=39'

function buildDao() {
  const P = makeParts()
  const BLUE = '#2774df'
  const WHITE = '#ffffff'
  const SKIN = '#ffe0bd'
  const head = { c: [0, 0.62, 0], r: [0.38, 0.35, 0.36] }
  // 다오 파란 헬멧 머리
  P.ell(head.c, head.r, BLUE)
  // 헬멧 양옆 둥근 귀 장식
  for (const s of [-1, 1]) {
    P.ell([s * 0.38, 0.62, 0], [0.08, 0.12, 0.12], '#1b56aa')
    P.ell([s * 0.42, 0.62, 0], [0.04, 0.07, 0.07], WHITE)
  }
  // 얼굴 스킨 패치
  P.face(head, 0, -0.15, [0.26, 0.2, 0.05], SKIN)
  // 똘망똘망한 눈 & 미소
  eyes(P, head, { yaw: 0.28, pitch: -0.1, size: 0.055, color: '#111111' })
  smile(P, head, -0.28, 0.035, { color: '#c95454' })
  // 파란 점프수트 몸통
  P.ell([0, 0.24, 0], [0.26, 0.22, 0.24], BLUE)
  // 흰색 장갑 손 & 흰 신발
  for (const s of [-1, 1]) {
    P.ell([s * 0.28, 0.24, 0.08], [0.08, 0.08, 0.08], WHITE)
    P.ell([s * 0.14, 0.06, 0.08], [0.09, 0.06, 0.14], WHITE)
  }
  return P.build()
}

function buildBazzi() {
  const P = makeParts()
  const RED = '#e83838'
  const WHITE = '#ffffff'
  const SKIN = '#ffe0bd'
  const head = { c: [0, 0.62, 0], r: [0.38, 0.35, 0.36] }
  // 배찌 빨간 후드 머리
  P.ell(head.c, head.r, RED)
  // 머리 위 쫑긋 솟은 뿔/깃
  P.ell([0, 0.98, -0.04], [0.09, 0.14, 0.09], RED, { rot: [-0.2, 0, 0] })
  // 얼굴 스킨 패치
  P.face(head, 0, -0.15, [0.26, 0.2, 0.05], SKIN)
  // 배찌 특유의 졸린 반달 눈
  P.face(head, -0.12, -0.08, [0.06, 0.02, 0.02], '#222222')
  P.face(head, 0.12, -0.08, [0.06, 0.02, 0.02], '#222222')
  smile(P, head, -0.28, 0.03, { color: '#c95454' })
  // 둥글넙적 빨간 몸통
  P.ell([0, 0.24, 0], [0.28, 0.22, 0.26], RED)
  for (const s of [-1, 1]) {
    P.ell([s * 0.29, 0.22, 0.08], [0.08, 0.08, 0.08], WHITE)
    P.ell([s * 0.14, 0.06, 0.08], [0.09, 0.06, 0.14], WHITE)
  }
  return P.build()
}

function buildDizni() {
  const P = makeParts()
  const YELLOW = '#ffd23f'
  const WHITE = '#ffffff'
  const SKIN = '#ffe0bd'
  const head = { c: [0, 0.62, 0], r: [0.38, 0.35, 0.36] }
  P.ell(head.c, head.r, YELLOW)
  // 양갈래 만두머리
  for (const s of [-1, 1]) {
    P.ell([s * 0.36, 0.88, 0], [0.12, 0.12, 0.12], YELLOW)
    P.ell([s * 0.32, 0.8, 0.06], [0.05, 0.05, 0.05], '#ff5983') // 핑크 리본
  }
  P.face(head, 0, -0.15, [0.26, 0.2, 0.05], SKIN)
  eyes(P, head, { yaw: 0.26, pitch: -0.1, size: 0.05, color: '#332211' })
  smile(P, head, -0.26, 0.03, { color: '#e85d75' })
  P.ell([0, 0.24, 0], [0.25, 0.22, 0.24], YELLOW)
  for (const s of [-1, 1]) {
    P.ell([s * 0.27, 0.22, 0.08], [0.07, 0.07, 0.07], WHITE)
    P.ell([s * 0.13, 0.06, 0.08], [0.08, 0.06, 0.13], WHITE)
  }
  return P.build()
}

function buildMarid() {
  const P = makeParts()
  const ORANGE = '#ff7b25'
  const WHITE = '#ffffff'
  const SKIN = '#ffe0bd'
  const head = { c: [0, 0.62, 0], r: [0.38, 0.35, 0.36] }
  P.ell(head.c, head.r, ORANGE)
  // 커다란 파란 리본
  P.ell([0, 0.96, 0], [0.22, 0.09, 0.08], '#2979ff')
  P.ell([0, 0.96, 0.06], [0.06, 0.06, 0.06], '#ffd23f')
  P.face(head, 0, -0.15, [0.26, 0.2, 0.05], SKIN)
  eyes(P, head, { yaw: 0.28, pitch: -0.1, size: 0.052, color: '#111111' })
  smile(P, head, -0.28, 0.032, { color: '#e84393' })
  P.ell([0, 0.24, 0], [0.26, 0.22, 0.24], ORANGE)
  for (const s of [-1, 1]) {
    P.ell([s * 0.28, 0.22, 0.08], [0.07, 0.07, 0.07], WHITE)
    P.ell([s * 0.14, 0.06, 0.08], [0.08, 0.06, 0.13], WHITE)
  }
  return P.build()
}

function buildKephi() {
  const P = makeParts()
  const GREEN = '#4caf50'
  const WHITE = '#ffffff'
  const SKIN = '#ffe0bd'
  // 케피는 더 크고 듬직한 머리와 몸
  const head = { c: [0, 0.68, 0], r: [0.42, 0.38, 0.4] }
  P.ell(head.c, head.r, GREEN)
  P.face(head, 0, -0.12, [0.3, 0.22, 0.05], SKIN)
  eyes(P, head, { yaw: 0.3, pitch: -0.08, size: 0.048, color: '#222222' })
  smile(P, head, -0.26, 0.045, { color: '#9e2a2b' })
  // 볼록 튀어나온 배
  P.ell([0, 0.26, 0], [0.34, 0.28, 0.32], GREEN)
  for (const s of [-1, 1]) {
    P.ell([s * 0.34, 0.24, 0.1], [0.09, 0.09, 0.09], WHITE)
    P.ell([s * 0.18, 0.06, 0.1], [0.11, 0.07, 0.16], WHITE)
  }
  return P.build()
}

function buildUni() {
  const P = makeParts()
  const PINK = '#ff6584'
  const WHITE = '#ffffff'
  const SKIN = '#ffe0bd'
  // 아기 우니는 아담한 체구 + 쪽쪽이
  const head = { c: [0, 0.54, 0], r: [0.34, 0.32, 0.33] }
  P.ell(head.c, head.r, PINK)
  // 머리 위 앙증맞은 공갈꼭지 장식
  P.ell([0, 0.86, 0], [0.06, 0.1, 0.06], '#ffd23f')
  P.face(head, 0, -0.15, [0.24, 0.18, 0.05], SKIN)
  eyes(P, head, { yaw: 0.26, pitch: -0.1, size: 0.05, color: '#111111' })
  // 노란색 쪽쪽이 (공갈젖꼭지)
  P.face(head, 0, -0.26, [0.08, 0.06, 0.05], '#ffd23f')
  P.ell([0, 0.2, 0], [0.22, 0.18, 0.2], PINK)
  for (const s of [-1, 1]) {
    P.ell([s * 0.24, 0.18, 0.06], [0.06, 0.06, 0.06], WHITE)
    P.ell([s * 0.12, 0.05, 0.06], [0.07, 0.05, 0.11], WHITE)
  }
  return P.build()
}

function buildLodumani() {
  const P = makeParts()
  const PURPLE = '#5c2d91'
  const GOLD = '#ffb300'
  const RED = '#d32f2f'
  // 대왕 보스 로두마니: 해적 모자 + 안대 + 검은 수염
  const head = { c: [0, 0.72, 0], r: [0.42, 0.38, 0.4] }
  P.ell(head.c, head.r, PURPLE)
  // 커다란 해적 삼각모자
  P.ell([0, 1.05, 0], [0.55, 0.14, 0.42], '#1a1a24')
  // 모자 전면 황금 해골 문양
  P.face({ c: [0, 1.05, 0.2], r: [0.5, 0.14, 0.3] }, 0, 0, [0.08, 0.08, 0.02], GOLD)
  // 스킨 페이스
  P.face(head, 0, -0.12, [0.3, 0.22, 0.05], '#f2c99d')
  // 한쪽 검은 안대
  P.face(head, -0.14, -0.08, [0.07, 0.07, 0.02], '#111111')
  // 사나운 한쪽 눈
  eyes(P, head, { yaw: 0.28, pitch: -0.08, size: 0.055, color: '#111111' })
  // 덥수룩한 검은 수염
  P.face(head, 0, -0.28, [0.22, 0.12, 0.04], '#1a1a1a')
  // 거대한 보스 코트 몸통
  P.ell([0, 0.28, 0], [0.38, 0.32, 0.36], PURPLE)
  for (const s of [-1, 1]) {
    P.ell([s * 0.38, 0.26, 0.1], [0.1, 0.1, 0.1], '#1a1a24')
    P.ell([s * 0.2, 0.06, 0.1], [0.12, 0.08, 0.18], '#1a1a24')
  }
  return P.build()
}

// ---------- 물풍선 인형 5종 (2026-12-04 v39) ----------
// 넥슨 붐힐마을 감성의 물풍선 장난감: 둥근 비닐 몸통 + 위로 묶은 꼭지 + 얼굴. 소재는 productVisual.js 의 jelly(광택 젤리).
// 모든 좌표는 products_boomhill.js 의 top·콜라이더와 맞춘다 (몸통 y 0.34 r 0.34, 꼭지 y 0.76 근방, top ≈ 0.86~0.92).
const WB_HEAD = { c: [0, 0.34, 0], r: [0.34, 0.33, 0.34] }

// 몸통 + 꼭지 + 얼굴. knot = 꼭지 색, eyes 는 물풍선마다 조금씩 다르게
function balloonBase(P, body, knot, { tip = 0.76, tipR = 0.075, height = 0.16, mouth = '#8a3b5a', eyeSize = 0.05 } = {}) {
  P.ell(WB_HEAD.c, WB_HEAD.r, body)
  // 묶은 목(꼭지 밑동을 조이는 리플)
  P.arc([0, 0.655, 0], 0.115, 0.028, Math.PI * 2, knot, { rot: [Math.PI / 2, 0, 0], seg: [6, 20] })
  // 위로 솟은 꼭지
  P.coneBT([0, 0.655, 0], [0, tip + height * 0.5, 0], tipR, knot)
  // 얼굴
  eyes(P, WB_HEAD, { yaw: 0.3, pitch: -0.02, size: eyeSize, color: '#1a1220' })
  smile(P, WB_HEAD, -0.3, 0.03, { color: mouth })
}

function buildWbClassic() {
  const P = makeParts()
  const BLUE = '#2f7df0'
  const DEEP = '#1b56b8'
  balloonBase(P, BLUE, DEEP)
  // 물이 반쯤 차 보이는 흰 띠 (수면)
  P.arc([0, 0.46, 0], 0.335, 0.02, Math.PI * 2, '#dff2ff', { rot: [Math.PI / 2, 0, 0], seg: [6, 22] })
  // 유리처럼 반짝이는 하이라이트
  P.ell([-0.15, 0.5, 0.28], [0.07, 0.1, 0.02], '#eaf6ff', { outline: false, small: true })
  P.ell([-0.19, 0.4, 0.27], [0.028, 0.035, 0.015], '#ffffff', { outline: false, small: true })
  P.ell([0.2, 0.18, 0.22], [0.05, 0.03, 0.02], '#a8d4ff', { outline: false, small: true })
  return P.build()
}

function buildWbBubble() {
  const P = makeParts()
  const PINK = '#ff8fc4'
  const DEEP = '#e0508f'
  balloonBase(P, PINK, DEEP, { mouth: '#b02a63', tipR: 0.07 })
  // 몸 표면에 붙은 작은 거품들
  const spots = [
    [-0.19, 0.48, 0.24, 0.055],
    [0.16, 0.5, 0.24, 0.04],
    [0.22, 0.24, 0.2, 0.032],
    [-0.24, 0.22, 0.16, 0.028],
  ]
  for (const [x, y, z, r] of spots) P.ell([x, y, z], [r, r, r * 0.5], '#ffe3f2', { outline: false, small: true })
  P.ell([-0.14, 0.5, 0.28], [0.06, 0.085, 0.02], '#fff5fb', { outline: false, small: true })
  return P.build()
}

function buildWbStar() {
  const P = makeParts()
  const NAVY = '#2b3680'
  const GOLD = '#ffd54a'
  balloonBase(P, NAVY, GOLD, { mouth: '#3d2a6b', eyeSize: 0.048 })
  // 별빛 반짝임: 가로·세로를 겹친 가느다란 타원 = 네 갈래 별
  const sparkle = (x, y, z, s, c = '#fff3a8') => {
    P.ell([x, y, z], [0.022 * s, 0.1 * s, 0.012], c, { outline: false })
    P.ell([x, y, z], [0.1 * s, 0.022 * s, 0.012], c, { outline: false })
  }
  sparkle(-0.14, 0.5, 0.3, 1)
  sparkle(0.18, 0.45, 0.26, 0.68)
  sparkle(0.02, 0.22, 0.32, 0.5)
  // 별가루 띠
  P.arc([0, 0.3, 0], 0.345, 0.012, Math.PI * 2, GOLD, { rot: [Math.PI / 2, 0, 0], seg: [4, 24] })
  return P.build()
}

function buildWbGold() {
  const P = makeParts()
  const GOLD = '#ffc73a'
  const DEEP = '#c98600'
  balloonBase(P, GOLD, DEEP, { mouth: '#8a5a00', eyeSize: 0.052 })
  // 가운데 붉은 보석 띠
  P.arc([0, 0.42, 0], 0.34, 0.026, Math.PI * 2, '#ff8a3d', { rot: [Math.PI / 2, 0, 0], seg: [6, 22] })
  P.poly(WB_HEAD, 0, 0.02, 0.075, 0.06, 4, '#e3334a', { lift: 0.05 })
  // 꼭지 둘레 왕관: 테 + 세 뾰족이 + 진주 (테는 몸 윗면에 닿게 눌러 앉힌다)
  P.arc([0, 0.655, 0], 0.13, 0.024, Math.PI * 2, '#ffe9a8', { rot: [Math.PI / 2, 0, 0], seg: [6, 20] })
  for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
    const x = 0.13 * Math.cos(a), z = 0.13 * Math.sin(a)
    P.coneBT([x, 0.655, z], [x * 1.15, 0.77, z * 1.15], 0.036, '#ffe9a8')
  }
  for (const a of [Math.PI / 3, Math.PI, (Math.PI * 5) / 3]) P.ell([0.13 * Math.cos(a), 0.675, 0.13 * Math.sin(a)], [0.022, 0.022, 0.022], '#e3334a', { outline: false, small: true })
  return P.build()
}

function buildWbPirate() {
  const P = makeParts()
  const TEAL = '#17627c'
  const DEEP = '#0d3f52'
  balloonBase(P, TEAL, DEEP, { mouth: '#f2f2f2', tipR: 0.08, eyeSize: 0.05 })
  // 붉은 반다나 + 옆으로 늘어뜨린 매듭
  P.arc([0, 0.56, 0], 0.305, 0.042, Math.PI * 2, '#c92f3f', { rot: [Math.PI / 2, 0, 0], seg: [8, 24] })
  P.ell([0.3, 0.53, -0.06], [0.05, 0.04, 0.05], '#c92f3f', { outline: false })
  P.limb([0.31, 0.52, -0.06], [0.38, 0.36, -0.16], 0.022, '#c92f3f', { outline: false })
  P.limb([0.31, 0.52, -0.06], [0.36, 0.34, 0.04], 0.018, '#a8222f', { outline: false })
  // 한쪽 안대 + 끈
  P.face(WB_HEAD, -0.3, -0.02, [0.075, 0.068, 0.02], '#15161c', { lift: 0.006 })
  P.arc([-0.16, 0.44, 0.28], 0.11, 0.008, Math.PI * 0.85, '#15161c', { rot: [0.2, -0.5, 0.6], seg: [4, 12] })
  // 해골 표식 (흰 얼굴 + 눈구멍 두 개)
  P.ell([0.02, 0.36, 0.33], [0.062, 0.056, 0.016], '#f4f1e4', { outline: false })
  P.face({ c: [0.02, 0.36, 0.33], r: [0.062, 0.056, 0.016] }, -0.28, 0.12, [0.017, 0.02, 0.012], '#1b1b22', { lift: 0.6 })
  P.face({ c: [0.02, 0.36, 0.33], r: [0.062, 0.056, 0.016] }, 0.28, 0.12, [0.017, 0.02, 0.012], '#1b1b22', { lift: 0.6 })
  // 엇갈린 뼈 두 개 (몸 표면에 붙인다)
  P.face(WB_HEAD, -0.05, -0.5, [0.085, 0.013, 0.012], '#f4f1e4', { spin: 0.7 })
  P.face(WB_HEAD, -0.05, -0.5, [0.085, 0.013, 0.012], '#f4f1e4', { spin: -0.7 })
  return P.build()
}

export const BUILDERS_BOOMHILL = {
  dao: buildDao,
  bazzi: buildBazzi,
  dizni: buildDizni,
  marid: buildMarid,
  kephi: buildKephi,
  uni: buildUni,
  lodumani: buildLodumani,
  wb_classic: buildWbClassic,
  wb_bubble: buildWbBubble,
  wb_star: buildWbStar,
  wb_gold: buildWbGold,
  wb_pirate: buildWbPirate,
}
