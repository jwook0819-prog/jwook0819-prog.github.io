// 화성 인형 5종 모델 (partsKit 조립 도구, 2차 기획). productVisual.js 가 BUILDERS 에 합친다.
// 레퍼런스: 화성 운석 쿠키(붉은 갈색 표면+초콜릿칩 같은 구덩이), 탐사 로버(NASA Spirit/Opportunity — 카메라 마스트=목,
// 팬캠 2개=눈, 태양판=날개, 바퀴 4개 — "우주의 가장 귀여운 것" 으로 불릴 만큼 생물체처럼 보이게 디자인됐다는 평),
// 화성인(고전 "little green man": 초록 동그란 큰 머리, 아몬드형 큰 검은 눈, 더듬이 2개 끝에 동그란 구슬, 입 작게),
// UFO(고전 비행접시: 은색 원반+유리 돔+테두리 다채 불빛+작은 다리 3개), 화성 대왕(화성인 확대판+금관).
// 우주비행사 곰(astrobear, 미국)은 기존 인형을 그대로 재사용한다(여기 새로 만들지 않음).
import { makeParts, eyes, smile, crown } from './partsKit.js?v=25'

// ---------- 화성 운석 쿠키: 붉은 갈색 과자, 진한 초콜릿칩 모양 구덩이 ----------
function buildMarscookie() {
  const P = makeParts()
  const BROWN = '#B5593A'
  const DARK = '#7A3420'
  const LIGHT = '#D98B5E'
  const E = { c: [0, 0.135, 0], r: [0.31, 0.135, 0.31] }
  P.ell(E.c, E.r, BROWN, { seg: [28, 12], tint: [{ dir: [0, 1, 0], color: LIGHT, a: 0.35, b: 1, k: 0.45 }] })
  for (const [yaw, pitch, rr] of [[-0.6, 0.6, 0.06], [0.5, 0.55, 0.07], [0, 0.85, 0.045], [1.1, 0.4, 0.05], [-1.0, 0.15, 0.04]]) {
    P.face(E, yaw, pitch, [rr, rr * 0.9, 0.012], DARK, { lift: -0.006 })
    P.face(E, yaw, pitch, [rr * 0.55, rr * 0.5, 0.01], '#4A1E10', { lift: -0.01 })
  }
  eyes(P, E, { yaw: 0.32, pitch: 0.2, size: 0.045, cheek: '#FF8F6A' })
  smile(P, E, -0.05, 0.025, { color: '#4A1E10' })
  return P.build()
}

// ---------- 탐사 로버: 통통한 사각 몸체(날개=태양판) + 바퀴 4개 + 목(마스트)+쌍안경 눈 + 꼬마 팔 ----------
function buildRover() {
  const P = makeParts()
  const BODY = '#C9A85E'
  const BODY_D = '#A2824A'
  const METAL = '#7A7262'
  const CAM = '#1C1A22'
  const DARK = '#2A2520'
  // 몸체: 또렷한 각진 상자 느낌(슬랩)으로, 짙은 금속 테두리 색과 대비되게
  P.slab([0, 0.22, 0], [0.24, 0.15, 0.3], BODY, { n: 4.5, fur: false, tint: [{ dir: [0, 1, 0], color: '#E0C27E', a: 0.3, b: 1, k: 0.4 }, { dir: [0, -1, 0], color: BODY_D, a: 0.3, b: 1, k: 0.4 }] })
  for (const [x, z] of [[-0.25, 0.24], [0.25, 0.24], [-0.27, 0], [0.27, 0], [-0.25, -0.24], [0.25, -0.24]]) { // 실제 MER처럼 바퀴 6개(좌우 3개, rocker-bogie 실루엣)
    P.ell([Math.sign(x) * 0.28, 0.085, z], [0.08, 0.095, 0.095], DARK, { small: true, fur: false }) // 바퀴(옆으로 납작한 원판, 안쪽 면이 차체 옆면 안으로 들어가 붙는다)
  }
  for (const s of [-1, 1]) P.ell([s * 0.4, 0.26, 0], [0.17, 0.02, 0.21], METAL, { rot: [0, 0, s * 0.03], fur: false, tint: [{ dir: [0, 1, 0], color: '#D8E2EC', a: 0.3, b: 1, k: 0.45 }] }) // 태양판 날개(몸에서 더 바깥으로)
  // 목(마스트)은 짧게: 몸에서 바로 솟는 각진 카메라 머리(눈 두 개가 또렷하게 보이는 상자 머리)
  const head = { c: [0, 0.48, 0.02], r: [0.1, 0.08, 0.08] }
  P.limb([0, 0.37, 0.02], [0, 0.42, 0.02], 0.04, METAL, { w: 0.045, fur: false })
  P.slab(head.c, head.r, METAL, { n: 3, fur: false })
  for (const s of [-1, 1]) { // 팬캠 눈(검정 렌즈 + 파랑 반짝임)
    P.ell([s * 0.05, 0.49, 0.095], [0.032, 0.032, 0.02], CAM, { small: true })
    P.face(head, s * 0.6, 0.1, [0.012, 0.012, 0.006], '#8FE0FF', { lift: 0.08 })
  }
  // 작은 로봇 팔
  P.limb([0.23, 0.2, 0.14], [0.35, 0.1, 0.27], 0.028, METAL, { w: 0.036, fur: false })
  P.ell([0.35, 0.1, 0.27], [0.032, 0.032, 0.032], DARK, { small: true, outline: false })
  // 접시 모양 통신 안테나
  P.ell([-0.16, 0.42, -0.12], [0.065, 0.014, 0.065], METAL, { rot: [0.5, 0, 0.2] })
  P.limb([-0.16, 0.3, -0.1], [-0.16, 0.4, -0.1], 0.014, METAL, { w: 0.018, fur: false })
  return P.build()
}

// ---------- 화성인 꼬마: 고전 "little green man" — 큰 초록 둥근 머리, 아몬드형 검은 큰 눈, 더듬이 2개(끝 구슬) ----------
function buildMartian() {
  const P = makeParts()
  const GREEN = '#4FB06A'
  const DARK = '#2E7A48'
  const head = { c: [0, 0.68, 0], r: [0.26, 0.25, 0.25] } // 몸보다 훨씬 큰 머리(아기 같은 비율)
  P.ell([0, 0.27, 0], [0.24, 0.24, 0.24], GREEN, { tint: [{ dir: [0, -0.3, 0.9], color: DARK, a: 0.6, b: 1, k: 0.3 }] })
  P.ell(head.c, head.r, GREEN, { tint: [{ dir: [0, -0.4, 0.9], color: DARK, a: 0.6, b: 1, k: 0.25 }] })
  for (const s of [-1, 1]) { // 더듬이: 위로 솟다 끝이 안쪽으로 살짝 굽음 + 끝 구슬
    P.limb([s * 0.09, 0.9, 0], [s * 0.1, 1.08, -0.01], 0.022, GREEN, { w: 0.03 })
    P.limb([s * 0.1, 1.08, -0.01], [s * 0.07, 1.18, -0.02], 0.016, GREEN, { w: 0.022 })
    P.ell([s * 0.07, 1.2, -0.02], [0.034, 0.034, 0.034], DARK, { small: true })
  }
  for (const s of [-1, 1]) { // 짧은 팔(몸에 바짝 붙은 꼬마 팔)
    P.arm([s * 0.17, 0.33, 0.02], [s * 0.27, 0.16, 0.12], 0.05, GREEN, { rEnd: 0.04, bend: [s * 0.02, 0, 0.02] })
  }
  for (const s of [-1, 1]) P.ell([s * 0.12, 0.05, 0.1], [0.06, 0.04, 0.08], DARK) // 작은 발
  eyes(P, head, { yaw: 0.36, pitch: 0.02, size: 0.085, white: true, cheek: null }) // 아몬드형 큰 검은 눈(화이트 소켓 생략, 큰 검정)
  smile(P, head, -0.22, 0.022)
  return P.build()
}

// ---------- UFO 접시: 은색 비행접시 + 유리 돔 + 다채 테두리 불빛 + 작은 다리 3개 ----------
function buildUfo() {
  const P = makeParts()
  const SILVER = '#C9CFDA'
  const SILVER_D = '#9BA2B2'
  const GLASS = '#8FE0FF'
  const LEG = '#8A93A0'
  const lightColors = ['#FF6F6F', '#FFE27A', '#6FFF9E', '#6FD6FF', '#D6A3FF']
  P.ell([0, 0.3, 0], [0.37, 0.1, 0.37], SILVER, { seg: [28, 12], fur: false, tint: [{ dir: [0, 1, 0], color: '#E8ECF2', a: 0.3, b: 1, k: 0.45 }, { dir: [0, -1, 0], color: SILVER_D, a: 0.3, b: 1, k: 0.4 }] }) // 접시 본체
  P.ell([0, 0.44, 0], [0.18, 0.17, 0.18], GLASS, { fur: false, tint: [{ dir: [0, 0.6, 0.6], color: '#FFFFFF', a: 0.5, b: 1, k: 0.5 }] }) // 유리 돔
  for (let k = 0; k < 10; k++) { // 테두리 다채 불빛
    const a = (k * Math.PI * 2) / 10
    P.ell([0.33 * Math.cos(a), 0.3, 0.33 * Math.sin(a)], [0.03, 0.03, 0.03], lightColors[k % lightColors.length], { small: true, outline: false })
  }
  for (let k = 0; k < 3; k++) { // 작은 다리 3개(세모 배치, 바닥에 서는 느낌)
    const a = (k * Math.PI * 2) / 3 + Math.PI / 6
    const x = 0.2 * Math.cos(a), z = 0.2 * Math.sin(a)
    P.limb([x, 0.22, z], [x * 1.25, 0.08, z * 1.25], 0.02, LEG, { w: 0.025, fur: false })
    P.ell([x * 1.25, 0.06, z * 1.25], [0.03, 0.02, 0.03], LEG, { small: true, outline: false })
  }
  eyes(P, { c: [0, 0.44, 0], r: [0.18, 0.17, 0.18] }, { yaw: 0.34, pitch: 0.1, size: 0.03, cheek: null })
  return P.build()
}

// ---------- 화성 대왕(보스): 화성인 꼬마 확대판 + 망토 + 보석 왕관 + 광선 지팡이 — "멋진 외계인 황제" 컨셉 ----------
function buildMarsking() {
  const P = makeParts({ hi: false })
  const GREEN = '#3E9A58'
  const DARK = '#26633A'
  const GOLD = '#FFD700'
  const RUBY = '#FF3B56'
  const CAPE = '#5B2E8C'
  const CAPE_D = '#3E1E63'
  const head = { c: [0, 0.98, 0], r: [0.34, 0.32, 0.32] }
  // 망토: 어깨 뒤에서 넓게 퍼져 바닥까지 늘어지는 2겹 실루엣(보라+진보라 테두리) — 황제 느낌의 핵심
  P.ell([0, 0.36, -0.22], [0.5, 0.52, 0.16], CAPE_D, { rot: [0.1, 0, 0], tint: [{ dir: [0, -1, 0], color: '#2A1240', a: 0.4, b: 1, k: 0.5 }] })
  P.ell([0, 0.4, -0.18], [0.42, 0.46, 0.14], CAPE, { rot: [0.08, 0, 0], tint: [{ dir: [0, 1, 0.3], color: '#7A4AB0', a: 0.5, b: 1, k: 0.45 }] })
  P.arc([0, 0.72, -0.1], 0.3, 0.025, Math.PI, GOLD, { rot: [Math.PI / 2, 0, 0.0] }) // 망토 목 고정 금띠
  // 몸통·머리
  P.ell([0, 0.37, 0], [0.35, 0.35, 0.35], GREEN, { tint: [{ dir: [0, -0.3, 0.9], color: DARK, a: 0.6, b: 1, k: 0.3 }] })
  for (const s of [-1, 1]) P.ell([s * 0.33, 0.52, 0], [0.09, 0.09, 0.07], GOLD, { rot: [0, 0, s * 0.15] }) // 황금 견장(어깨 장식)
  P.ell(head.c, head.r, GREEN, { tint: [{ dir: [0, -0.4, 0.9], color: DARK, a: 0.6, b: 1, k: 0.25 }] })
  for (const s of [-1, 1]) { // 더듬이: 끝에 더 크고 붉은 보석(루비)
    P.limb([s * 0.13, 1.24, 0], [s * 0.15, 1.48, -0.01], 0.03, GREEN, { w: 0.042 })
    P.limb([s * 0.15, 1.48, -0.01], [s * 0.11, 1.6, -0.02], 0.021, GREEN, { w: 0.03 })
    P.ell([s * 0.11, 1.63, -0.02], [0.06, 0.06, 0.06], RUBY, { small: true, outline: false })
    P.ell([s * 0.1, 1.645, 0.01], [0.022, 0.022, 0.022], '#FFD9DE', { small: true, outline: false }) // 보석 하이라이트
  }
  for (const s of [-1, 1]) P.arm([s * 0.23, 0.49, 0.02], [s * 0.37, 0.26, 0.16], 0.078, GREEN, { rEnd: 0.062, bend: [s * 0.03, 0, 0.03] })
  for (const s of [-1, 1]) P.ell([s * 0.17, 0.06, 0.15], [0.084, 0.058, 0.105], DARK)
  // 왕관: crown() 헬퍼로 금 띠 + 루비 보석 5개(기존 단순 밴드보다 훨씬 화려하게)
  crown(P, head, { R: 0.27, y: 1.26, tube: 0.045, color: GOLD, puffs: { n: 5, r: 0.04, color: [RUBY, GOLD] } })
  // 눈: 기본 눈 + 그 위에 붉은 광채(글로우) 덧칠 — "위협적인 보스" 느낌
  eyes(P, head, { yaw: 0.38, pitch: 0.04, size: 0.1, white: true, cheek: null })
  for (const s of [-1, 1]) P.face(head, s * 0.38, 0.1, [0.045, 0.045, 0.01], RUBY, { lift: 0.045 })
  smile(P, head, -0.24, 0.03)
  // 광선 지팡이: 오른손에 쥔 금색 막대 + 끝에 빛나는 보석 구체(홀로그램 느낌의 이중 구)
  P.limb([0.37, 0.26, 0.16], [0.42, 0.62, 0.2], 0.028, GOLD, { w: 0.032, fur: false })
  P.ell([0.42, 0.68, 0.2], [0.065, 0.065, 0.065], RUBY, { small: true, outline: false })
  P.ell([0.42, 0.68, 0.2], [0.09, 0.09, 0.09], '#FF9FAE', { small: true, outline: false, opacity: 0.35 })
  return P.build()
}

export const BUILDERS_SPACE_MARS = { marscookie: buildMarscookie, rover: buildRover, martian: buildMartian, ufo: buildUfo, marsking: buildMarsking }
