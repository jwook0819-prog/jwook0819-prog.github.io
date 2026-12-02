// 목성 인형 5종 모델 (partsKit 조립 도구, 2차 기획). productVisual.js 가 BUILDERS 에 합친다.
// 레퍼런스(실제 조사, web_search 근거는 products_space_jupiter.js 상단 주석 참고):
//  · 목성 표면 = 암모니아·수증기 구름의 가로 띠(짙은 벨트/옅은 존) + 대적점(지구보다 큰 역방향 폭풍).
//  · 이오: 태양계에서 가장 화산활동이 활발한 위성, 황 화합물 때문에 노랑-주황빛 표면에 화산 점들.
//  · 유로파: 얼음 각질 아래 액체 바다가 있을 것으로 추정 → 갈라진 얼음 틈 무늬 + 바다 생명체 상상(해파리).
//  · 보스는 로마 신화 "신들의 왕" 유피테르(주피터) — 독수리(유피테르의 상징 동물)·번개·소용돌이 왕관.
// 우주비행사 곰(astrobear, 미국)은 기존 인형을 그대로 재사용한다(여기 새로 만들지 않음).
import { makeParts, eyes, smile, blot, crown, hangLoop } from './partsKit.js?v=18'

// ---------- 목성 줄무늬 쿠션: 가로 벨트·존 줄무늬 + 대적점 패치가 있는 둥근 쿠션 ----------
function buildJupiterbelt() {
  const P = makeParts()
  const BASE = '#D9B98A' // 존(옅은 띠) 바탕
  const DARK = '#8A5A34' // 벨트(짙은 띠)
  const DEEP = '#6B4225'
  const E = { c: [0, 0.33, 0], r: [0.33, 0.33, 0.33] }
  const band = (pitch, w) => blot(E, [{ yaw: 0, pitch, a: 4, b: w, soft: 0.4 }]) // 경도 전체를 가로지르는 가로 줄무늬(위도 기준)
  P.ell(E.c, E.r, BASE, {
    seg: [28, 20],
    tint: [
      { paint: band(-0.95, 0.16), color: DARK, k: 0.9 },
      { paint: band(-0.55, 0.12), color: '#C79A64', k: 0.75 },
      { paint: band(-0.15, 0.17), color: DEEP, k: 0.95 },
      { paint: band(0.35, 0.13), color: DARK, k: 0.85 },
      { paint: band(0.78, 0.14), color: '#C79A64', k: 0.75 },
    ],
  })
  // 대적점(지구보다 큰 역방향 폭풍) 패치 — 짙은 벨트 사이 눈에 띄는 자리
  P.face(E, 0.4, -0.12, [0.11, 0.07, 0.015], '#C1502E', { lift: -0.004 })
  P.face(E, 0.4, -0.12, [0.075, 0.045, 0.012], '#D1654A', { lift: -0.008 })
  eyes(P, E, { yaw: 0.3, pitch: 0.2, size: 0.045, cheek: '#FFB08A' })
  smile(P, E, -0.05, 0.025, { color: '#5A2A14' })
  return P.build()
}

// ---------- 이오 화산 키링: 노랑-주황 황 표면 위성 + 작은 화산 점(용암 중심) + 키링 고리 ----------
function buildIovolcano() {
  const P = makeParts()
  const BASE = '#E8B35A'
  const CRATER = '#B85A2E'
  const LAVA = '#FF6F3C'
  const E = { c: [0, 0.22, 0], r: [0.22, 0.22, 0.22] }
  P.ell(E.c, E.r, BASE, { tint: [{ dir: [0, 1, 0], color: '#F3D08A', a: 0.3, b: 1, k: 0.4 }] })
  for (const [yaw, pitch, rr] of [[-0.6, 0.5, 0.07], [0.5, 0.3, 0.06], [0, 0.85, 0.05], [1.1, 0.1, 0.055], [-1.0, -0.2, 0.045]]) {
    P.face(E, yaw, pitch, [rr, rr * 0.85, 0.012], CRATER, { lift: -0.004 })
    P.face(E, yaw, pitch, [rr * 0.5, rr * 0.45, 0.01], LAVA, { lift: -0.01 }) // 분화구 가운데 빛나는 용암
  }
  eyes(P, E, { yaw: 0.34, pitch: 0.15, size: 0.04, cheek: '#FF9F6A' })
  smile(P, E, -0.1, 0.02)
  hangLoop(P, { base: [0, 0.4, 0], R: 0.1, y: 0.42, color: '#E8C25A', n: 7 })
  return P.build()
}

// ---------- 폭풍 비행정: 목성의 소용돌이 폭풍 속을 탐험하는 작은 비행선(풍선형 선체 + 곤돌라) ----------
function buildStormrider() {
  const P = makeParts()
  const HULL = '#C9A85E'
  const HULL_D = '#A2824A'
  const METAL = '#7A7262'
  const WINDOW = '#8FE0FF'
  P.ell([0, 0.42, 0], [0.18, 0.16, 0.3], HULL, { tint: [{ dir: [0, 1, 0], color: '#E0C27E', a: 0.3, b: 1, k: 0.4 }, { dir: [0, -1, 0], color: HULL_D, a: 0.3, b: 1, k: 0.4 }] }) // 풍선형 선체
  for (const s of [-1, 1]) P.ell([0, 0.44, -0.3], [0.12, 0.1, 0.035], METAL, { rot: [0, 0, s * 0.3], outline: false, fur: false }) // 꼬리 날개
  P.ell([0, 0.18, 0.02], [0.11, 0.09, 0.13], METAL, { fur: false, tint: [{ dir: [0, 1, 0], color: '#9AA2B2', a: 0.3, b: 1, k: 0.4 }] }) // 곤돌라
  P.limb([0, 0.3, 0], [0, 0.22, 0.02], 0.028, METAL, { w: 0.032, fur: false }) // 연결대
  P.face({ c: [0, 0.18, 0.02], r: [0.11, 0.09, 0.13] }, 0, 0.1, [0.045, 0.045, 0.01], WINDOW, { lift: 0.14 }) // 조종실 창
  for (const s of [-1, 1]) P.limb([s * 0.08, 0.18, -0.08], [s * 0.17, 0.18, -0.1], 0.016, METAL, { w: 0.02, fur: false }) // 작은 프로펠러 기둥
  for (const s of [-1, 1]) P.ell([s * 0.17, 0.18, -0.1], [0.025, 0.025, 0.004], '#D9DEE6', { small: true, outline: false, rot: [Math.PI / 2, 0, 0], fur: false }) // 프로펠러
  return P.build()
}

// ---------- 유로파 심해 해파리: 얼음 각질 아래 바다가 있을 것으로 추정되는 위성에서 상상한 생명체 ----------
function buildEuropajelly() {
  const P = makeParts()
  const DOME = '#BFE8FF'
  const CRACK = '#6FB8D8'
  const E = { c: [0, 0.5, 0], r: [0.24, 0.22, 0.24] }
  P.ell(E.c, E.r, DOME, { tint: [{ dir: [0, 1, 0], color: '#E8FBFF', a: 0.3, b: 1, k: 0.4 }] })
  // 유로파 표면의 갈라진 얼음 틈 무늬를 갓 위의 균열 선으로 표현
  for (const [yaw, pitch, spin] of [[-0.4, 0.3, 0.4], [0.5, 0.1, -0.3], [0.0, 0.6, 0.1], [0.8, -0.1, -0.6]]) P.face(E, yaw, pitch, [0.1, 0.016, 0.01], CRACK, { lift: -0.002, spin })
  eyes(P, E, { yaw: 0.32, pitch: 0.12, size: 0.04, white: true, cheek: '#8FD8FF' })
  smile(P, E, -0.1, 0.02)
  for (const [x,z] of [[-0.16,-0.04],[-0.06,0.05],[0.06,-0.02],[0.16,0.06]]) P.limb([x, 0.36, z], [x * 1.25, 0.02, z + 0.04], 0.028, DOME, { w: 0.042 }) // 늘어진 다리
  return P.build()
}

// ---------- 목성의 폭풍 대왕(보스): 로마 신화 유피테르(주피터) 모티프 — 독수리 날개 + 번개 지팡이 + 소용돌이 왕관 ----------
function buildJupiterking() {
  const P = makeParts({ hi: false })
  const SKY = '#4F6FA8'
  const SKY_D = '#2E4A78'
  const GOLD = '#FFD700'
  const WHITE = '#F2F6FB'
  const RED = '#C1502E'
  const body = { c: [0, 0.42, 0], r: [0.38, 0.42, 0.38] }
  const head = { c: [0, 1.02, 0], r: [0.3, 0.3, 0.3] }
  P.ell(body.c, body.r, SKY, { tint: [{ dir: [0, -0.3, 0.9], color: SKY_D, a: 0.6, b: 1, k: 0.3 }] })
  P.face(body, 0.32, -0.12, [0.13, 0.09, 0.015], RED, { lift: -0.004 }) // 가슴의 대적점 폭풍 문양(목성과의 연결)
  P.face(body, 0.32, -0.12, [0.09, 0.06, 0.012], '#D1654A', { lift: -0.008 })
  P.ell(head.c, head.r, SKY, { tint: [{ dir: [0, -0.4, 0.9], color: SKY_D, a: 0.6, b: 1, k: 0.25 }] })
  for (const s of [-1, 1]) P.arm([s * 0.3, 0.95, -0.05], [s * 0.56, 0.58, -0.16], 0.09, WHITE, { rEnd: 0.05, bend: [s * 0.06, 0, -0.06], tint: [{ dir: [0, 0, -1], color: GOLD, a: 0.5, b: 1, k: 0.4 }] }) // 독수리 날개
  for (const s of [-1, 1]) P.arm([s * 0.28, 0.5, 0.02], [s * 0.42, 0.26, 0.18], 0.08, SKY, { rEnd: 0.06, bend: [s * 0.03, 0, 0.03] }) // 팔
  for (const s of [-1, 1]) P.ell([s * 0.17, 0.06, 0.16], [0.085, 0.06, 0.11], SKY_D) // 발
  crown(P, head, { R: 0.3, y: 1.33, tube: 0.045, color: GOLD, puffs: { n: 6, r: 0.035, color: [RED, GOLD] } }) // 소용돌이 왕관
  eyes(P, head, { yaw: 0.36, pitch: 0.06, size: 0.09, white: true, cheek: null })
  smile(P, head, -0.2, 0.028)
  // 번개 지팡이(유피테르의 상징)
  P.limb([0.42, 0.26, 0.18], [0.48, 0.62, 0.22], 0.028, GOLD, { w: 0.032, fur: false })
  P.ell([0.48, 0.68, 0.22], [0.065, 0.09, 0.03], '#FFE37A', { small: true, outline: false, rot: [0, 0, 0.3] })
  P.ell([0.48, 0.68, 0.22], [0.09, 0.12, 0.04], '#FFF3C0', { small: true, outline: false, rot: [0, 0, 0.3] })
  return P.build()
}

export const BUILDERS_SPACE_JUPITER = {
  jupiterbelt: buildJupiterbelt,
  iovolcano: buildIovolcano,
  stormrider: buildStormrider,
  europajelly: buildEuropajelly,
  jupiterking: buildJupiterking,
}
