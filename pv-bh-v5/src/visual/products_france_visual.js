// 프랑스 상품 6종 모델 (productVisual.js 의 BUILDERS 에 합쳐 쓴다). partsKit 조립 도구로 타원체·막대·원뿔·고리를 정점 색으로 칠해 합친다.
// 원칙: 모든 부품은 본체와 맞닿거나 살짝 파묻힌다 (tools/check_visual_parts.mjs france). 충돌체(products_france.js)는 그대로.
import { makeParts, eyes, smile, hangLoop, addKeyring, blot } from './partsKit.js?v=38'

const DARK = '#2B1E4A'

// 마카롱 키링: 분홍 쿠키 2장 + 사이 크림(둘레에 올록볼록한 피에 주름) + 얼굴 + 위 금색 끈 고리 (충돌체: 원반 r 0.34 + 고리 R 0.1)
function buildMacaron() {
  const P = makeParts()
  const SHELL = '#FFB3CF'
  const U = { c: [0, 0.25, 0], r: [0.34, 0.1, 0.34] } // 윗 쿠키 (얼굴 기준)
  P.ell([0, 0.1, 0], [0.34, 0.1, 0.34], SHELL) // 아래 쿠키
  P.ell([0, 0.17, 0], [0.36, 0.05, 0.36], '#FFF6E6', { outline: false }) // 크림 (필링이 통통하게 올라옴)
  P.ell(U.c, U.r, SHELL) // 위 쿠키
  for (let k = 0; k < 16; k++) { // 피에(발) 주름: 크림 선을 따라 둘러선 작은 알갱이
    const a = (k * Math.PI * 2) / 16
    P.ell([0.342 * Math.cos(a), 0.17, 0.342 * Math.sin(a)], [0.036, 0.034, 0.036], '#FFC8DC', { small: true, outline: false })
  }
  addKeyring(P, { base: [0, 0.335, 0], R: 0.1, y: 0.46, tab: '#FFB3CF', metal: '#E8B83A' })
  eyes(P, U, { yaw: 0.3, pitch: 0.22, size: 0.05 })
  smile(P, U, 0.0, 0.03)
  return P.build()
}

// 크루아상 쿠션: 가운데 큰 마디 + 앞으로 휘어진 양끝(결 층·끝이 뾰족) + 가운데 얼굴 + 위 태그 끈 고리
function buildCroissant() {
  const P = makeParts()
  const A = '#E8A547'
  const B = '#D9902F'
  const C = '#C97F2A'
  const G = '#B86F22'
  const M = { c: [0, 0.29, -0.02], r: [0.25, 0.24, 0.22] } // 가운데 마디
  P.ell(M.c, M.r, A)
  for (const s of [-1, 1]) {
    const E1 = { c: [s * 0.27, 0.2, 0.14], r: [0.19, 0.18, 0.16] }
    P.ell(E1.c, E1.r, B, { rot: [0, -s * 0.45, 0] }) // 휘어진 끝 마디
    P.ell([s * 0.4, 0.13, 0.27], [0.075, 0.075, 0.12], C, { rot: [0, -s * 0.6, 0] }) // 뾰족한 끝
    // 결 층: 표면에 붙은 어두운 줄 (가운데 마디 둘레는 두 줄씩)
    P.face(M, s * 0.45, 0.85, [0.08, 0.013, 0.03], G, { spin: s * 0.9, lift: -0.02 })
    P.face(M, s * 0.9, 0.55, [0.075, 0.013, 0.03], G, { spin: s * 0.6, lift: -0.02 })
    P.face(M, s * 0.2, 1.1, [0.06, 0.012, 0.03], G, { spin: s * 0.5, lift: -0.02 })
    P.face(E1, s * 0.3, 0.85, [0.07, 0.013, 0.03], G, { spin: s * 1.1, lift: -0.02 })
    P.face(E1, s * 0.5, 0.35, [0.07, 0.013, 0.03], G, { spin: s * 1.1, lift: -0.02 })
  }
  addKeyring(P, { base: [0, 0.5, 0], R: 0.09, y: 0.58, tab: '#E23B4E' }) // 태그 키링 (충돌 고리 자리)
  eyes(P, M, { yaw: 0.34, pitch: 0.1, size: 0.055, cheek: '#FF8FB0' })
  smile(P, M, -0.2, 0.03)
  return P.build()
}

// 바게트 인형: 통통한 빵 몸통(아래)+머리(위)를 매끈하게 이은 바게트 + 사선 칼집 + 머리 위 리본 (충돌체: 공 r 0.33 y 0.33 · 공 r 0.27 y 0.62 · 리본 고리 R 0.12 y 0.93)
function buildBaguette() {
  const P = makeParts()
  const CRUST = '#E1A857'
  const TOP = '#D99A48'
  const L = { c: [0, 0.32, 0], r: [0.235, 0.36, 0.22] }
  const H = { c: [0, 0.69, 0], r: [0.22, 0.27, 0.21] } // 머리 꼭대기 y 0.96 — 키링은 여기서 바로 시작한다
  // 사선 칼집 3개: 짧은 얇은 판 4조각을 사선으로 이어 표면에 반쯤 묻는다 (바깥 진한 갈색 테두리 + 안쪽 속살 크림 홈 → 또렷한 칼집)
  const CUTS = [[-0.6, -0.12], [-0.15, 0.12], [0.3, -0.12]]
  const ang = 0.9
  P.ell(L.c, L.r, CRUST) // 몸통
  for (const [pitch, yaw] of CUTS) {
    for (let k = 0; k < 4; k++) {
      const t = (k - 1.5) * 0.17
      const p = pitch + t * Math.sin(ang), y = yaw + (t * Math.cos(ang)) / Math.cos(pitch)
      P.face(L, y, p, [0.05, 0.034, 0.016], '#8A4E1C', { spin: ang, lift: -0.03 })
      P.face(L, y, p, [0.046, 0.017, 0.016], '#FBEBC4', { spin: ang, lift: -0.022 })
    }
  }
  P.ell([0, 0.5, 0], [0.23, 0.34, 0.22], CRUST) // 허리 (두 덩이를 매끈하게 이어 한 덩이 바게트로)
  P.ell(H.c, H.r, TOP) // 머리
  for (const s of [-1, 1]) P.arm([s * 0.24, 0.5, 0.02], [s * 0.34, 0.3, 0.1], 0.062, CRUST, { rEnd: 0.052, bend: [s * 0.02, 0, 0.035] }) // 작은 팔
  const top = H.c[1] + H.r[1] // 머리 맨 위 (키링 시작점)
  addKeyring(P, { base: [0, top, 0], R: 0.12, y: top + 0.05, tab: '#E23B4E' }) // 머리 꼭대기 표면에서 곧바로 시작하는 키링 (예전엔 시작점이 머리 속에 묻혀 줄이 뒤로 길게 뻗었다)
  for (const s of [-1, 1]) P.ell([s * 0.07, top - 0.02, 0], [0.065, 0.035, 0.03], '#E23B4E', { rot: [0, 0, s * 0.35] }) // 리본 날개
  eyes(P, H, { yaw: 0.4, pitch: 0.05, size: 0.055 })
  smile(P, H, -0.25, 0.03)
  return P.build()
}

// 불독 불봉: 베이지 불독, 쫑긋 박쥐 귀, 납작한 검은 주둥이, 처진 볼, 이마 주름, 파란 스카프
function buildBulldog() {
  const P = makeParts()
  const FUR = '#C9B8A6'
  const DK = '#7A6454'
  const head = { c: [0, 0.82, 0], r: [0.33, 0.29, 0.3] }
  P.ell([0, 0.34, 0], [0.36, 0.34, 0.33], FUR, { tint: [{ dir: [0, -0.1, 1], color: '#F2EADF', a: 0.6, b: 0.97, k: 0.85 }] }) // 몸통 (배 쪽으로 밝게 번짐)
  P.ell(head.c, head.r, FUR)
  for (const s of [-1, 1]) {
    P.face(head, s * 0.42, 0.38, [0.07, 0.024, 0.015], '#5E4838', { spin: s * 0.25, lift: -0.016 }) // 찌푸린 눈썹 주름 (얇은 판을 표면에 반쯤 묻어 붙임: 표면 위로 약 0.003만 솟는다)
    P.face(head, s * 0.14, 0.58, [0.055, 0.018, 0.015], '#6A5444', { spin: s * -0.35, lift: -0.016 }) // 이마 주름
    P.limb([s * 0.19, 1.02, 0], [s * 0.225, 1.16, 0], 0.055, FUR, { w: 0.085, fur: { len: 0.5 } }) // 박쥐 귀 (충돌체 자리)
    P.limb([s * 0.195, 1.04, 0.035], [s * 0.22, 1.13, 0.035], 0.024, '#FFB3C7', { w: 0.045, outline: false })
    P.ell([s * 0.17, 0.72, 0.2], [0.11, 0.085, 0.1], '#B7A593') // 처진 볼
    P.ell([s * 0.17, 0.09, 0.2], [0.12, 0.09, 0.14], FUR) // 발
    P.arm([s * 0.22, 0.52, 0.02], [s * 0.34, 0.28, 0.13], 0.088, FUR, { rEnd: 0.074, bend: [s * 0.035, 0.0, 0.05] }) // 팔
  }
  P.ell([0, 0.2, -0.34], [0.05, 0.05, 0.06], FUR) // 짧은 꼬리
  P.ell([0, 0.735, 0.278], [0.145, 0.1, 0.095], '#6B574A', { outline: false }) // 납작한 주둥이 (앞으로 돌출)
  P.ell([0, 0.775, 0.358], [0.06, 0.04, 0.025], DARK, { outline: false, fur: false }) // 코
  for (const s of [-1, 1]) P.arc([s * 0.03, 0.715, 0.369], 0.03, 0.007, Math.PI, '#EADBC9', { spin: Math.PI, rot: [-0.1, 0, 0], deco: true }) // 입 ω
  // 스카프: 목을 감싼 띠 + 매듭 + 늘어진 끝
  P.arc([0, 0.565, 0], 0.27, 0.045, Math.PI * 2, '#3D7BFF', { rot: [Math.PI / 2, 0, 0] })
  P.ell([0.1, 0.53, 0.25], [0.05, 0.05, 0.045], '#2D5FD0', { small: true, fur: false })
  P.limb([0.1, 0.53, 0.25], [0.15, 0.4, 0.3], 0.035, '#3D7BFF', { w: 0.05, fur: false })
  eyes(P, head, { yaw: 0.42, pitch: 0.15, size: 0.05, white: true })
  return P.build()
}

// 베레모 수탉: 흰 몸 + 빨강 볏·턱볏 + 주황 부리 + 파란 베레모 + 삼색 꼬리깃 부채
function buildRooster() {
  const P = makeParts()
  const head = { c: [0, 0.74, 0.08], r: [0.23, 0.22, 0.22] }
  const RED = '#E23B4E'
  const BLUE = '#2D4FA3'
  P.ell([0, 0.34, 0], [0.36, 0.34, 0.33], '#FFFFFF')
  P.ell(head.c, head.r, '#FFFFFF')
  P.ell([0, 0.99, 0.04], [0.27, 0.05, 0.27], BLUE) // 베레모
  P.ell([0, 1.05, 0.04], [0.03, 0.04, 0.03], BLUE)
  // 볏: 베레모 앞 이마 위로 솟은 둥근 봉우리 3개
  P.ell([0, 0.87, 0.275], [0.03, 0.045, 0.04], RED)
  P.ell([0, 0.915, 0.24], [0.03, 0.045, 0.04], RED)
  P.ell([0, 0.935, 0.2], [0.03, 0.04, 0.04], RED)
  P.cone([0, 0.72, 0.36], 0.05, 0.12, '#FFB020', [Math.PI / 2, 0, 0], { fur: false }) // 부리
  P.ell([0, 0.6, 0.31], [0.04, 0.09, 0.04], RED) // 턱볏
  // 꼬리깃 부채: 몸 뒤에서 뻗어 올라가는 5장 (가운데 빨강, 흰, 파랑)
  ;[[-2, '#2D4FA3'], [-1, '#FFFFFF'], [0, RED], [1, '#FFFFFF'], [2, '#2D4FA3']].forEach(([k, c]) => {
    const a = Math.abs(k)
    P.limb([k * 0.04, 0.5, -0.3], [k * 0.12, 0.74 - a * 0.05, -0.5 + a * 0.04], 0.03, c, { w: 0.055 })
  })
  for (const s of [-1, 1]) {
    P.ell([s * 0.34, 0.36, -0.02], [0.08, 0.17, 0.2], '#F3F3F8', { rot: [0.15, 0, s * 0.22] }) // 날개
    P.ell([s * 0.12, 0.03, 0.16], [0.06, 0.035, 0.1], '#FFB020') // 발
  }
  eyes(P, head, { yaw: 0.45, pitch: 0.1, size: 0.05, white: true })
  return P.build()
}

// 마카롱 탑 대왕: 분홍·민트·노랑 3단 마카롱(폭 0.6/0.48/0.36) + 크림 층·피에 주름 + 꼭대기 체리 끈 고리, 맨 아래 단에 얼굴
function buildMacatower() {
  const P = makeParts()
  const TIERS = [[0, 0.26, 0.3, '#FFB3CF', '#FFC8DC', 12], [0.26, 0.48, 0.24, '#B7E8D0', '#CFF3E2', 10], [0.48, 0.68, 0.18, '#FFE08A', '#FFEDB0', 8]]
  let face = null
  TIERS.forEach(([y0, y1, r, c, light, nb], i) => {
    const h = y1 - y0
    const ry = h * 0.35
    P.ell([0, y0 + ry, 0], [r, ry, r], c) // 아래 쿠키
    P.ell([0, (y0 + y1) / 2, 0], [r + 0.014, 0.042, r + 0.014], '#FFF6E6', { outline: false }) // 크림 (필링이 통통하게)
    const up = { c: [0, y1 - ry, 0], r: [r, ry, r] }
    P.ell(up.c, up.r, c) // 위 쿠키
    if (i === 0) face = up
    for (let k = 0; k < nb; k++) { // 피에 주름 알갱이 (맨 아래 단은 얼굴 쪽을 비움)
      const a = (k * Math.PI * 2) / nb
      if (i === 0 && Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.9) continue
      P.ell([(r + 0.012) * Math.cos(a), (y0 + y1) / 2, (r + 0.012) * Math.sin(a)], [0.03, 0.03, 0.03], light, { small: true, outline: false })
    }
  })
  eyes(P, face, { yaw: 0.35, pitch: 0.4, size: 0.04 })
  smile(P, face, -0.2, 0.028)
  return P.build()
}

export const BUILDERS_FRANCE = { macaron: buildMacaron, croissant: buildCroissant, baguette: buildBaguette, bulldog: buildBulldog, rooster: buildRooster, macatower: buildMacatower }
