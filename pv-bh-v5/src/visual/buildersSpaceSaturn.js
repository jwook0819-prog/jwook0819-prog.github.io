// 토성 인형 5종 모델 (partsKit 조립 도구, 2차 기획). productVisual.js 가 BUILDERS 에 합친다.
// 레퍼런스: 토성 고리(얼음·암석 조각이 뒤섞인 모래빛~옅은 갈색 도넛 형태), 황제펭귄(검은 등+흰 배+귀/목의 노랑-주황 패치),
// 토성 고리 키링(작은 반짝이는 고리), 거북이(등껍질을 고리 모양 줄무늬로 표현), 보스=펭귄 확대판+고리 왕관.
// 우주비행사 곰(astrobear, 미국)은 기존 인형을 그대로 재사용한다(여기 새로 만들지 않음).
import { makeParts, eyes, smile, hangLoop } from './partsKit.js?v=25'

const SAND = '#D9C190' // 토성 고리 색(모래빛 베이지)
const ICE = '#E8E0C8'

// ---------- 고리 조각 쿠션: 진짜 도넛(토러스) 모양 쿠션, 얼음·암석이 섞인 모래빛 ----------
function buildRingcushion() {
  const P = makeParts()
  const R = 0.26, TUBE = 0.14
  const N = 18 // 통통한 구슬(타원체)을 고리로 이어 붙여 진짜 플러시 도넛처럼 — 각 구슬이 body 윤곽으로 등록된다
  for (let k = 0; k < N; k++) {
    const a = (k * Math.PI * 2) / N
    P.ell([R * Math.cos(a), 0.14, R * Math.sin(a)], [TUBE * 1.08, TUBE * 0.94, TUBE * 1.08], SAND, { seg: [16, 12], tint: [{ dir: [0, 1, 0], color: '#EAD8A8', a: 0.3, b: 1, k: 0.4 }] })
  }
  P.arc([0, 0.14, 0], R, TUBE * 0.3, Math.PI * 2, '#C7AD72', { rot: [Math.PI / 2, 0, 0], seg: [8, 28] }) // 고리 가운데 홈(장식용, outline 없음)
  // 얼음 조각 알갱이 장식(표면에 점점이)
  for (let k = 0; k < 10; k++) {
    const a = (k * Math.PI * 2) / 10
    const rr = R + TUBE * 0.7 * Math.sin(k * 2.1)
    P.ell([rr * Math.cos(a), 0.14 + TUBE * 0.6 * Math.sin(k * 1.7), rr * Math.sin(a)], [0.028, 0.028, 0.028], k % 3 ? ICE : '#B8A26A', { small: true, outline: false })
  }
  // 앞쪽 튜브 단면에 얼굴용 작은 패치
  const E = { c: [0, 0.14, 0.395], r: [0.125, 0.125, 0.07] }
  P.ell(E.c, E.r, SAND, { outline: false, tint: [{ dir: [0, 0, 1], color: '#EAD8A8', a: 0.5, b: 1, k: 0.35 }] })
  eyes(P, E, { yaw: 0.3, pitch: 0.12, size: 0.04, cheek: '#FF9FBF' })
  smile(P, E, -0.1, 0.022)
  return P.build()
}

// ---------- 얼음 펭귄 비행사: 황제펭귄(검은 등+흰 배+노랑-주황 귀/목 패치) + 고글 + 미니 제트팩 ----------
function buildPenguin() {
  const P = makeParts()
  const BLACK = '#262B36'
  const WHITE = '#F2F6FB'
  const PATCH = '#F3B13C'
  const head = { c: [0, 0.68, 0.02], r: [0.2, 0.2, 0.2] }
  P.ell([0, 0.3, 0], [0.29, 0.3, 0.29], BLACK, { tint: [{ dir: [0, -0.1, 1], color: WHITE, a: 0.55, b: 0.97, k: 0.9 }] }) // 몸(배는 흰색 번짐)
  P.ell(head.c, head.r, BLACK)
  for (const s of [-1, 1]) P.ell([s * 0.145, 0.73, 0.06], [0.055, 0.1, 0.05], PATCH, { rot: [0, 0, s * 0.1], outline: false }) // 귀~목 노랑-주황 패치
  P.ell([0, 0.68, 0.17], [0.15, 0.1, 0.1], WHITE, { outline: false }) // 얼굴
  P.arc([0, 0.72, 0.195], 0.1, 0.022, Math.PI * 2, '#FFC93C', { rot: [Math.PI / 2, 0, 0] }) // 고글 테
  P.ell([0, 0.72, 0.2], [0.115, 0.075, 0.025], '#8FE0FF', { outline: false, fur: false }) // 고글 유리
  P.cone([0, 0.59, 0.18], 0.045, 0.1, '#FF9A3C', [Math.PI / 2, 0, 0], { fur: false }) // 부리
  for (const s of [-1, 1]) P.arm([s * 0.2, 0.42, 0.0], [s * 0.3, 0.2, 0.1], 0.06, BLACK, { rEnd: 0.05, bend: [s * 0.02, 0, 0.03] }) // 날개(짧은 팔)
  for (const s of [-1, 1]) P.ell([s * 0.11, 0.05, 0.14], [0.055, 0.03, 0.09], '#FF9A3C') // 발
  P.limb([0, 0.32, -0.26], [0, 0.48, -0.32], 0.075, '#8A93A0', { w: 0.095, fur: false }) // 제트팩
  P.ell([0, 0.3, -0.33], [0.025, 0.08, 0.025], '#FFA23C', { small: true, outline: false, rot: [0.4, 0, 0] }) // 제트팩 분사
  eyes(P, head, { yaw: 0.3, pitch: 0.1, size: 0.04, white: true, cheek: null })
  return P.build()
}

// ---------- 고리 훌라후프 키링: 작은 토성 고리 색 고리 키링 + 보석 (집게가 걸리는 충돌 고리가 수평이라 시각 고리도 수평으로 둔다) ----------
function buildHulahoop() {
  // 2026-11-20: 납작한 작은 고리라 집게로 못 잡는다는 지적 → 토성 모양 키링으로 키를 키웠다:
  // 토성 구슬(몸) + 적도 고리(수평, 충돌 고리와 같은 크기) + 꼭대기 걸이 고리(집게가 걸리는 수평 고리).
  const P = makeParts()
  const GOLD = '#E8C25A'
  const GEM = '#8FE0E8'
  const PLANET = '#F0C987'
  P.ell([0, 0.34, 0], [0.27, 0.27, 0.27], PLANET, { seg: [28, 20], tint: [{ dir: [0, 1, 0], color: '#F7DDAA', a: 0.4, b: 1, k: 0.5 }, { dir: [0, -1, 0], color: '#C99A5E', a: 0.4, b: 1, k: 0.5 }], fur: false }) // 토성 구슬
  P.arc([0, 0.34, 0], 0.4, 0.035, Math.PI * 2, GOLD, { rot: [Math.PI / 2, 0, 0] }) // 적도 고리
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI * 2) / 4 + Math.PI / 4
    P.limb([0.2 * Math.cos(a), 0.34, 0.2 * Math.sin(a)], [0.385 * Math.cos(a), 0.34, 0.385 * Math.sin(a)], 0.022, GOLD, { outline: false, fur: false }) // 구슬과 고리를 잇는 살
    P.ell([0.4 * Math.cos(a), 0.34, 0.4 * Math.sin(a)], [0.03, 0.03, 0.03], GEM, { small: true, outline: false, fur: false }) // 고리 보석
  }
  hangLoop(P, { base: [0, 0.6, 0], R: 0.14, y: 0.8, color: GOLD, n: 6 }) // 꼭대기 걸이 고리
  return P.build()
}

// ---------- 얼음 거북 수호자: 등껍질이 토성 고리 모양(동심원 줄무늬)인 거북이 ----------
function buildIceturtle() {
  const P = makeParts()
  const SHELL = '#9FE6EC'
  const SKIN = '#DDF0F2'
  const RING = '#5FB8C4'
  P.ell([0, 0.17, 0], [0.33, 0.11, 0.33], SHELL, { seg: [28, 12] }) // 둥글넓적한 등껍질
  for (const rr of [0.1, 0.18, 0.26]) P.arc([0, 0.225, 0], rr, 0.012, Math.PI * 2, RING, { rot: [Math.PI / 2, 0, 0] }) // 고리 줄무늬 3겹(동심원)
  P.ell([0, 0.1, 0.3], [0.16, 0.14, 0.16], SKIN) // 머리
  for (const [x, z] of [[-0.2, 0.18], [0.2, 0.18], [-0.2, -0.18], [0.2, -0.18]]) P.ell([x, 0.06, z], [0.065, 0.06, 0.065], SKIN, { small: true }) // 다리 4개
  P.ell([0, 0.08, -0.32], [0.05, 0.04, 0.07], SKIN) // 꼬리
  eyes(P, { c: [0, 0.1, 0.3], r: [0.16, 0.14, 0.16] }, { yaw: 0.35, pitch: 0.1, size: 0.038, cheek: '#8FE0E8' })
  smile(P, { c: [0, 0.1, 0.3], r: [0.16, 0.14, 0.16] }, -0.3, 0.02)
  return P.build()
}

// ---------- 고리의 수호왕(보스): 거대 펭귄 비행사 + 고리 왕관 + 큰 제트팩 ----------
function buildRingking() {
  const P = makeParts({ hi: false })
  const BLACK = '#262B36'
  const WHITE = '#F2F6FB'
  const PATCH = '#F3B13C'
  const GOLD = '#FFD700'
  const head = { c: [0, 0.88, 0.02], r: [0.26, 0.26, 0.26] }
  P.ell([0, 0.38, 0], [0.37, 0.38, 0.37], BLACK, { tint: [{ dir: [0, -0.1, 1], color: WHITE, a: 0.55, b: 0.97, k: 0.9 }] })
  P.ell(head.c, head.r, BLACK)
  for (const s of [-1, 1]) P.ell([s * 0.185, 0.93, 0.08], [0.07, 0.12, 0.06], PATCH, { rot: [0, 0, s * 0.1], outline: false })
  P.ell([0, 0.88, 0.22], [0.19, 0.13, 0.13], WHITE, { outline: false })
  P.arc([0, 0.93, 0.25], 0.13, 0.026, Math.PI * 2, '#FFC93C', { rot: [Math.PI / 2, 0, 0] })
  P.ell([0, 0.93, 0.235], [0.13, 0.09, 0.03], '#8FE0FF', { outline: false })
  P.cone([0, 0.78, 0.25], 0.055, 0.12, '#FF9A3C', [Math.PI / 2, 0, 0], { fur: false })
  for (const s of [-1, 1]) P.arm([s * 0.26, 0.54, 0.0], [s * 0.4, 0.26, 0.14], 0.08, BLACK, { rEnd: 0.065, bend: [s * 0.03, 0, 0.04] })
  for (const s of [-1, 1]) P.ell([s * 0.15, 0.07, 0.18], [0.075, 0.04, 0.12], '#FF9A3C')
  P.limb([0, 0.44, -0.32], [0, 0.66, -0.42], 0.1, '#8A93A0', { w: 0.13, fur: false }) // 큰 제트팩
  P.ell([0, 0.42, -0.44], [0.035, 0.11, 0.035], '#FFA23C', { small: true, outline: false, rot: [0.4, 0, 0] })
  P.arc([0, 1.16, 0], 0.27, 0.04, Math.PI * 2, GOLD, { rot: [Math.PI / 2, 0, 0] }) // 고리 왕관(큰 토러스)
  P.arc([0, 1.16, 0], 0.22, 0.02, Math.PI * 2, '#FFE9A0', { rot: [Math.PI / 2, 0, 0] }) // 이중 고리
  eyes(P, head, { yaw: 0.3, pitch: 0.1, size: 0.05, white: true, cheek: null })
  return P.build()
}

export const BUILDERS_SPACE_SATURN = { ringcushion: buildRingcushion, icepenguin: buildPenguin, hulahoop: buildHulahoop, iceturtle: buildIceturtle, ringking: buildRingking }
