// 한국 상품 6종 모델 (partsKit 조립 도구). productVisual.js 가 BUILDERS 에 합친다.
// 원칙: 모든 부품은 본체와 맞닿거나 살짝 파묻힌다(tools/check_visual_parts.mjs korea 로 '떨어진 부품 0' 확인). 충돌체(products.js)는 그대로.
import { makeParts, eyes, smile, hangLoop, addKeyring } from './partsKit.js?v=37'

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// ---------- 몽글곰: 크림·갈색 곰, 가슴에 흰 반달 무늬 (반달가슴곰 모티프) ----------
function buildMongle() {
  const P = makeParts()
  const FUR = '#C98E5A'
  const CREAM = '#F7E6C8'
  const head = { c: [0, 0.85, 0], r: [0.32, 0.27, 0.3] } // 가로로 넓고 살짝 납작한 큰 머리 (충돌 공 r 0.29 y 0.88 대비 ±10% 이내)
  // 몸통: 배 앞쪽 아래로 크림색이 부드럽게 번진다 (흰 반달 무늬 대신)
  P.ell([0, 0.34, 0], [0.36, 0.34, 0.34], FUR, { tint: [{ dir: [0, -0.15, 1], color: CREAM, a: 0.6, b: 0.97, k: 0.78 }] })
  P.ell(head.c, head.r, FUR, { tint: [{ dir: [0, -0.5, 1], color: '#D9A877', a: 0.55, b: 1, k: 0.5 }] }) // 머리 (얼굴 아랫부분이 살짝 밝게)
  for (const s of [-1, 1]) {
    P.ell([s * 0.225, 1.065, -0.02], [0.1, 0.095, 0.07], FUR) // 귀 (아래 1/3 이 머리에 묻힘)
    P.ell([s * 0.225, 1.07, 0.03], [0.068, 0.066, 0.03], '#E3A58A', { outline: false }) // 귀 안쪽 바깥 번짐
    P.ell([s * 0.225, 1.07, 0.04], [0.046, 0.045, 0.03], '#F2B0B8', { outline: false }) // 귀 안쪽 가운데
    P.arm([s * 0.2, 0.55, 0.0], [s * 0.325, 0.29, 0.15], 0.088, FUR, { rEnd: 0.074, bend: [s * 0.035, 0.0, 0.05] }) // 팔 (어깨는 몸에 파묻히고 몸 곡면을 따라 앞으로 휘는 통통한 팔)
    P.ell([s * 0.17, 0.08, 0.2], [0.125, 0.08, 0.15], FUR) // 발 (납작하게 앞으로 길게)
    P.ell([s * 0.17, 0.075, 0.33], [0.08, 0.055, 0.04], '#EBD3AE', { outline: false }) // 발바닥
  }
  P.ell([0, 0.22, -0.32], [0.1, 0.1, 0.08], FUR, { tint: [{ dir: [0, 0.2, -1], color: CREAM, a: 0.6, b: 1, k: 0.5 }] }) // 꼬리 (키움)
  P.ell([0, 0.775, 0.255], [0.125, 0.09, 0.105], CREAM, { outline: false }) // 주둥이 (머리 앞으로 돌출)
  P.ell([0, 0.822, 0.342], [0.046, 0.033, 0.03], '#3A2418', { outline: false, fur: false }) // 코
  for (const s of [-1, 1]) P.arc([s * 0.024, 0.776, 0.357], 0.024, 0.0065, Math.PI, '#3A2418', { spin: Math.PI, rot: [-0.25, 0, 0], deco: true }) // 입 ω
  eyes(P, head, { yaw: 0.38, pitch: 0.06, size: 0.05 })
  return P.build()
}

// ---------- 달토끼: 연보라·흰 토끼, 이마에 노란 초승달, 귀 하나 접힘 ----------
function buildRabbit() {
  const P = makeParts()
  const FUR = '#C9B6FF'
  const WHITE = '#FFFFFF'
  const PINK = '#F2B0C4'
  const head = { c: [0, 0.79, 0], r: [0.29, 0.26, 0.29] } // 가로 넓고 앞뒤로 깊게 (옆에서 봐도 얼굴이 판처럼 얇지 않게)
  P.ell([0, 0.31, 0], [0.32, 0.31, 0.3], FUR, { tint: [{ dir: [0, -0.1, 1], color: '#F6F1FF', a: 0.55, b: 0.95, k: 0.95 }] }) // 몸통 (배는 흰색으로 번짐, 별도 판 없음)
  // 이마 초승달은 정체성이라 남기되 판 대신 머리 색에 노란 기운이 번지게
  P.ell(head.c, head.r, FUR, { tint: [{ dir: [0, 0.82, 0.55], color: '#F6E9A8', a: 0.9, b: 0.985, k: 0.75 }, { dir: [0, -0.4, 1], color: '#DCCFFF', a: 0.6, b: 1, k: 0.5 }] })
  // 선 귀: 머리 속에서 솟아 길고 납작하게 (충돌 캡슐 x -0.1, y 0.93~1.27 자리)
  P.limb([-0.1, 0.99, 0], [-0.11, 1.22, 0], 0.05, FUR, { w: 0.07 })
  P.limb([-0.1, 1.03, 0.04], [-0.108, 1.2, 0.04], 0.026, '#E7B4D0', { w: 0.046, outline: false }) // 귀 안쪽 바깥 번짐
  P.limb([-0.1, 1.05, 0.05], [-0.107, 1.18, 0.05], 0.015, PINK, { w: 0.03, outline: false }) // 귀 안쪽 가운데
  // 접힌 귀: 머리 옆에서 아래로 꺾여 늘어짐
  P.limb([0.12, 1.0, 0], [0.31, 0.92, 0], 0.04, FUR, { w: 0.07 })
  P.limb([0.15, 1.01, 0.03], [0.29, 0.94, 0.03], 0.024, '#E7B4D0', { w: 0.046, outline: false })
  P.limb([0.16, 1.01, 0.04], [0.28, 0.95, 0.04], 0.013, PINK, { w: 0.028, outline: false })
  for (const s of [-1, 1]) {
    P.arm([s * 0.18, 0.5, 0.03], [s * 0.3, 0.27, 0.15], 0.078, FUR, { rEnd: 0.066, bend: [s * 0.03, 0.0, 0.05] }) // 팔 (어깨는 몸에 파묻히고 앞으로 휘는 통통한 팔)
    P.ell([s * 0.16, 0.07, 0.2], [0.115, 0.07, 0.155], WHITE) // 발 (납작하고 앞으로 긴 발바닥)
  }
  P.ell([0, 0.2, -0.3], [0.12, 0.12, 0.1], WHITE) // 동그란 꼬리 (키움)
  P.ell([0, 0.715, 0.225], [0.115, 0.08, 0.095], WHITE, { outline: false }) // 주둥이 (앞으로 돌출)
  P.ell([0, 0.755, 0.305], [0.03, 0.022, 0.02], '#F0789F', { outline: false, fur: false }) // 코
  P.arc([0, 0.708, 0.318], 0.035, 0.008, Math.PI, '#4A3030', { spin: Math.PI, rot: [-0.35, 0, 0], deco: true }) // 웃는 입
  eyes(P, head, { yaw: 0.4, pitch: 0.1, size: 0.05 })
  return P.build()
}

// ---------- 까봉이: 통통한 까치 (검정 몸, 흰 배, 파란 날개 끝) ----------
function buildMagpie() {
  const P = makeParts()
  const BLACK = '#2A2735'
  const BLUE = '#3D7BFF'
  const head = { c: [0, 0.73, 0.1], r: [0.235, 0.225, 0.225] }
  P.ell([0, 0.35, 0], [0.37, 0.35, 0.35], BLACK) // 몸
  P.ell([0, 0.3, 0.13], [0.29, 0.27, 0.25], '#FFFFFF') // 흰 배
  P.ell(head.c, head.r, BLACK) // 머리
  P.cone([0, 0.71, 0.36], 0.05, 0.12, '#4A4458', [Math.PI / 2, 0, 0], { fur: false }) // 부리
  for (const s of [-1, 1]) {
    P.ell([s * 0.33, 0.4, -0.04], [0.1, 0.2, 0.25], BLACK, { rot: [0.15, 0, s * 0.22], tint: [{ dir: [s * 0.85, 0.25, 0.45], color: '#FFFFFF', a: 0.82, b: 0.95, k: 1 }] }) // 날개 (어깨의 흰 무늬는 정점 색으로 칠함: 판이 튀어나오지 않는다)
    P.ell([s * 0.35, 0.31, -0.2], [0.075, 0.12, 0.15], BLUE, { rot: [0.25, 0, s * 0.22] }) // 날개 끝 파란 포인트
    P.ell([s * 0.13, 0.03, 0.15], [0.06, 0.035, 0.1], '#4A4458') // 발
  }
  P.ell([0, 0.44, -0.44], [0.095, 0.035, 0.2], '#1E2B5E', { rot: [-0.3, 0, 0] }) // 꼬리 (충돌체 자리)
  P.ell([0, 0.47, -0.55], [0.07, 0.03, 0.1], BLUE, { rot: [-0.3, 0, 0] }) // 꼬리 끝
  eyes(P, head, { yaw: 0.45, pitch: 0.16, size: 0.05, white: true })
  return P.build()
}

// ---------- 송편 말랑이: 반달 모양 떡 쿠션 (연분홍 + 접힌 가장자리 + 깨 + 솔잎) ----------
// 충돌체: 둥근 상자 x ±0.35, y 0~0.35, z ±0.225. 본체 타원체가 같은 크기, 솔잎은 떡 아래에 깔려 살짝 삐져나온다.
function buildSongpyeon() {
  const P = makeParts()
  const PINK = '#FFBFD3'
  const E = { c: [0, 0.17, 0], r: [0.35, 0.18, 0.22] }
  P.ell(E.c, E.r, PINK, { tint: [{ dir: [0, 1, 0.2], color: '#FFD9E5', a: 0.3, b: 1, k: 0.6 }] }) // 반달 떡 (윗면이 살짝 밝게)
  for (const s of [-1, 1]) P.ell([s * 0.3, 0.2, 0], [0.045, 0.12, 0.2], '#FFD0E0', { outline: false }) // 양 끝 접힌 모서리 볼록
  // 반으로 접어 눌러 붙인 위 능선: 판 하나 대신 잔주름(크림핑) 9개가 능선을 따라 이어진다
  for (let k = 0; k < 9; k++) {
    const x = (k - 4) * 0.066
    const y = E.c[1] + E.r[1] * Math.sqrt(Math.max(0, 1 - (x / E.r[0]) ** 2))
    P.ell([x, y - 0.006, 0], [0.03, 0.03, 0.08], k % 2 ? '#FFE3EC' : '#FFD3E1', { small: true, outline: false })
  }
  // 깨
  for (const [yaw, pitch] of [[-0.9, 0.5], [0.85, 0.55], [-0.5, 0.95], [0.5, 1.0], [1.2, 0.1], [-1.2, 0.15]]) P.face(E, yaw, pitch, [0.022, 0.012, 0.01], '#7A5A48', { spin: yaw })
  // 솔잎 두 가닥 (떡 아래에 깔려 앞쪽으로 나옴)
  P.limb([0.06, 0.05, 0.13], [0.3, 0.04, 0.26], 0.015, '#4FA35A', { outline: false })
  P.limb([0.02, 0.05, 0.13], [0.2, 0.04, 0.28], 0.015, '#6CBF6B', { outline: false })
  eyes(P, E, { yaw: 0.34, pitch: 0.12, size: 0.05, cheek: '#FF8FB0' })
  smile(P, E, -0.1, 0.03)
  return P.build()
}

// ---------- 복주머니 키링: 빨강 주머니 + 주름 입구 + 금색 끈 + 복 무늬 + 술 (+ 위쪽 금색 끈 고리, 수평, 집게 발이 걸린다) ----------
function buildBokju() {
  const P = makeParts()
  const RED = '#E23B4E'
  const DEEP = '#C42A44'
  const GOLD = '#FFC93C'
  const E = { c: [0, 0.27, 0], r: [0.318, 0.26, 0.295] } // 아래가 불룩하고 위로 갈수록 오므려지는 주머니 (불룩한 아랫배 + 어깨 + 잘록한 목 + 주름 입구)
  P.ell(E.c, E.r, RED, { tint: [{ dir: [-0.5, 0.4, 0.6], color: '#F5606E', a: 0.55, b: 1, k: 0.5 }, { dir: [0, 1, 0], color: DEEP, a: 0.62, b: 0.96, k: 0.85 }] }) // 둥근 주머니 몸통 (공단 광택 + 입구 쪽으로 천이 모여 짙어짐)
  // 어깨: 불룩한 몸통에서 목으로 좁아지는 오므림. 천이 모인 세로 주름은 정점 색으로 칠한다
  const pleat = (x, y, z) => { const a = Math.atan2(x, z); return Math.pow(Math.abs(Math.cos(a * 5)), 10) * smoothstep(0.38, 0.52, y) * 0.55 }
  P.ell([0, 0.46, 0], [0.22, 0.14, 0.2], '#E03A4E', { seg: [24, 14], tint: [{ dir: [0, 1, 0], color: DEEP, a: 0.4, b: 0.95, k: 0.7 }, { paint: pleat, color: '#A81E3C', k: 1 }] })
  P.ell([0, 0.545, 0], [0.13, 0.09, 0.12], '#D2324A') // 목 (몸통에서 입구로 좁아지는 잘록한 목선)
  P.ell([0, 0.6, 0], [0.15, 0.07, 0.14], DEEP) // 오므린 입구
  for (let k = 0; k < 8; k++) { // 입구 위로 바깥으로 벌어진 주름(모아 묶은 천이 꽃잎처럼 퍼짐)
    const a = (k * Math.PI * 2) / 8, ca = Math.cos(a), sa = Math.sin(a)
    P.arm([0.07 * ca, 0.62, 0.07 * sa], [0.15 * ca, 0.725, 0.15 * sa], 0.048, k % 2 ? DEEP : RED, { rEnd: 0.04, bend: [0.018 * ca, 0.02, 0.018 * sa], outline: false, RAD: 8, M: 2 })
  }
  P.arc([0, 0.575, 0], 0.125, 0.03, Math.PI * 2, GOLD, { rot: [Math.PI / 2, 0, 0] }) // 입구를 묶은 금색 끈
  addKeyring(P, { base: [0, 0.69, 0], R: 0.2, y: 0.72, tab: GOLD, metal: '#E8B83A' }) // 키링 (충돌 고리 지름 0.4 자리)
  // 앞면 금색 복(福) 도장: 금 원판 + 붉은 획 (표면에 붙임)
  P.face(E, 0, -0.38, [0.1, 0.1, 0.02], GOLD, { lift: 0.0 })
  P.face(E, 0, -0.38, [0.07, 0.07, 0.02], RED, { lift: 0.012 })
  P.face(E, 0, -0.38, [0.012, 0.055, 0.01], GOLD, { lift: 0.025 })
  P.face(E, 0, -0.33, [0.04, 0.01, 0.01], GOLD, { lift: 0.025 })
  P.face(E, 0, -0.44, [0.04, 0.01, 0.01], GOLD, { lift: 0.025 })
  // 아래 매듭과 술 두 가닥
  P.ell([0, 0.1, 0.25], [0.04, 0.045, 0.04], GOLD, { small: true })
  for (const s of [-1, 1]) P.limb([0, 0.1, 0.25], [s * 0.07, 0.035, 0.29], 0.025, s > 0 ? GOLD : '#FFE08A', { outline: false })
  eyes(P, E, { yaw: 0.34, pitch: 0.34, size: 0.05 })
  smile(P, E, 0.1, 0.03, { color: '#5A1A24' })
  return P.build()
}

// ---------- 까치호랑이 대장: 민화풍 주황 호랑이 + 까치 깃털 장식, 이마의 '王' 무늬, 머리 위 큰 금색 고리 ----------
function buildTiger() {
  const P = makeParts({ hi: false }) // 삼각형이 이미 많아 구 분할 상향 제외
  const FUR = '#F4A93C'
  const CREAM = '#FFF1D6'
  const DARK = '#3A2A55'
  const GOLD = '#FFC93C'
  const head = { c: [0, 0.8, 0], r: [0.3, 0.27, 0.28] }
  // 몸 줄무늬: 별도 부품 없이 몸 정점 색으로 칠한다 (옆구리에서 등으로 이어지는 끝이 뾰족한 가로 줄 4개, 앞쪽 배는 크림색 그대로)
  const stripe = (x, y, z) => {
    const phi = Math.atan2(Math.abs(x), z) // 0 = 정면, π = 등 뒤
    const edge = smoothstep(0.95, 1.5, phi) // 줄 앞쪽 끝이 뾰족하게 사라짐
    if (edge <= 0) return 0
    const w = 0.04 * edge * (1 - 0.35 * smoothstep(1.8, 3.0, phi))
    let a = 0
    for (const uk of [-0.15, -0.045, 0.06, 0.165]) {
      const d = Math.abs(y - 0.33 - uk - 0.025 * Math.sin(phi * 2)) // 줄이 살짝 물결치며 등 쪽으로 올라간다
      a = Math.max(a, 1 - smoothstep(w * 0.5, w, d))
    }
    return a
  }
  P.ell([0, 0.33, 0], [0.35, 0.33, 0.32], FUR, { seg: [28, 32], tint: [{ dir: [0, -0.1, 1], color: CREAM, a: 0.6, b: 0.97, k: 0.85 }, { paint: stripe, color: DARK, k: 1 }] }) // 몸통 (배 쪽으로 크림색이 번지고 옆·등에 줄무늬를 칠함)
  P.ell(head.c, head.r, FUR) // 머리
  for (const s of [-1, 1]) {
    P.ell([s * 0.21, 1.03, -0.02], [0.09, 0.09, 0.07], FUR) // 동그란 귀
    P.ell([s * 0.21, 1.03, 0.03], [0.05, 0.055, 0.03], CREAM, { outline: false })
    P.arm([s * 0.2, 0.56, 0.02], [s * 0.34, 0.3, 0.15], 0.09, FUR, { rEnd: 0.076, bend: [s * 0.035, 0.0, 0.05] }) // 팔
    P.ell([s * 0.17, 0.08, 0.2], [0.11, 0.08, 0.14], FUR) // 발
    P.ell([s * 0.17, 0.08, 0.31], [0.07, 0.055, 0.03], CREAM, { outline: false })
    P.face(head, s * 1.0, 0.05, [0.05, 0.012, 0.01], DARK, { spin: s * 0.2 }) // 볼 줄무늬
    P.face(head, s * 0.95, 0.2, [0.045, 0.012, 0.01], DARK, { spin: s * -0.2 })
    P.face(head, s * 0.8, -0.18, [0.09, 0.055, 0.015], CREAM, { spin: s * 0.25 }) // 흰 볼 털
  }
  P.ell([0, 0.25, -0.32], [0.065, 0.065, 0.14], FUR, { rot: [-0.3, 0, 0] }) // 꼬리 (짧고 통통, 끝은 어두운 색)
  P.ell([0, 0.29, -0.43], [0.065, 0.065, 0.06], DARK)
  P.ell([0, 0.715, 0.235], [0.13, 0.09, 0.085], CREAM, { outline: false }) // 주둥이 (앞으로 돌출)
  P.ell([0, 0.762, 0.305], [0.04, 0.028, 0.022], '#FF7FA6', { outline: false, fur: false }) // 코
  for (const s of [-1, 1]) P.arc([s * 0.026, 0.71, 0.307], 0.026, 0.007, Math.PI, DARK, { spin: Math.PI, rot: [-0.25, 0, 0], deco: true })
  // 이마의 王
  for (const [pitch, w] of [[0.78, 0.045], [0.66, 0.065], [0.54, 0.045]]) P.face(head, 0, pitch, [w, 0.012, 0.01], DARK)
  P.face(head, 0, 0.66, [0.012, 0.13, 0.01], DARK)
  // 까치 깃털 장식 (귀 옆): 검정 + 파랑 끝 + 흰 점
  P.ell([0.2, 0.98, -0.06], [0.04, 0.13, 0.03], '#2A2735', { rot: [0, 0, -0.5] })
  P.ell([0.265, 1.08, -0.06], [0.03, 0.06, 0.025], '#3D7BFF', { rot: [0, 0, -0.5], outline: false })
  P.ell([0.215, 1.0, -0.035], [0.012, 0.03, 0.01], '#FFFFFF', { rot: [0, 0, -0.5], outline: false })
  eyes(P, head, { yaw: 0.4, pitch: 0.1, size: 0.055, white: true })
  // 머리 위 금색 끈 고리는 없앴다 (2026-10-25, 보스 난이도)
  return P.build()
}

export const BUILDERS_KOREA = { mongle: buildMongle, songpyeon: buildSongpyeon, rabbit: buildRabbit, bokju: buildBokju, magpie: buildMagpie, tiger: buildTiger }
