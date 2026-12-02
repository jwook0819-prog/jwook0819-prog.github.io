// 붐힐마을 3D 캐릭터 7종 절차적 지오메트리 빌더 (InstancedMesh / 도감 썸네일 / GLB 로드 전 즉시 렌더용)
import { makeParts, eyes, smile } from './partsKit.js?v=26'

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

export const BUILDERS_BOOMHILL = {
  dao: buildDao,
  bazzi: buildBazzi,
  dizni: buildDizni,
  marid: buildMarid,
  kephi: buildKephi,
  uni: buildUni,
  lodumani: buildLodumani,
}
