// 브라질 상품 6종 모델 (productVisual.js 의 BUILDERS 에 합쳐 쓴다). 타원체·막대·원뿔·고리를 정점 색으로 칠해 하나로 합친 지오메트리.
// 부품 치수는 products_brazil.js 의 충돌체 바깥선에 맞췄다 (충돌체보다 0.03 넘게 굵게 그리지 않는다).
// 모든 부품은 본체와 맞닿거나 살짝 파묻히게 만든다 — tools/check_visual_parts.mjs 로 '떨어진 부품 0' 을 확인한다. 공용 도구는 partsKit.js.
import { makeParts, eyes, smile, crown, addKeyring, blot } from './partsKit.js?v=38'

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

const D = Math.PI / 180

// 축구공 키링: 흰 공(r 0.3) + 검은 오각 무늬 11개(정이십면체 꼭짓점 방향, 정면 얼굴 자리만 비움) + 꼭대기 고리 (R 0.12 y 0.62)
function buildSoccerball() {
  const P = makeParts({ hi: false }) // 봉제선 호가 늘어 삼각형 한도 안에서 구 분할 상향 제외
  const B = { c: [0, 0.3, 0], r: [0.3, 0.3, 0.3] }
  P.ell(B.c, B.r, '#FFFFFF')
  const dirs = [[0, Math.PI / 2], [0, -Math.PI / 2]]
  for (let k = 0; k < 5; k++) {
    dirs.push([(36 + 72 * k) * D, Math.atan(0.5)]) // 위 고리 5개
    if (k !== 0) dirs.push([72 * k * D, -Math.atan(0.5)]) // 아래 고리 (정면 아래 1개는 얼굴 자리라 뺀다)
  }
  for (const [yaw, pitch] of dirs) P.poly(B, yaw, pitch, 0.09, 0.09, 5, '#2B2B3A', { lift: 0.035, spin: yaw + Math.PI / 2 })
  // 오각 무늬 사이 봉제선: 이웃한 오각 무늬 중심을 잇는 얇은 대원 호 (무늬 아래로 들어가고 사이만 드러난다)
  const dv = dirs.map(([yaw, pitch]) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)])
  for (let i = 0; i < dv.length; i++) for (let j = i + 1; j < dv.length; j++) {
    const dot = dv[i][0] * dv[j][0] + dv[i][1] * dv[j][1] + dv[i][2] * dv[j][2]
    if (Math.abs(dot - 0.4472) < 0.05) P.arcOn(B.c, 0.302, 0.006, dv[i], dv[j], '#4A4A5C') // 정이십면체 이웃 (각 약 63.4도)
  }
  addKeyring(P, { base: [0, 0.595, 0], R: 0.12, y: 0.62, tab: '#2B2B3A' }) // 공 꼭지에 단 키링
  eyes(P, B, { yaw: 0.34, pitch: 0.06, size: 0.05 })
  smile(P, B, -0.33, 0.035)
  return P.build()
}

// 파인애플 쿠션: 노란 열매 몸통(r 0.3) + 마름모 껍질 격자 + 몸통 꼭지에서 뻗은 뾰족 잎 다발(가운데 1 + 중간 5 + 바깥 5, 충돌 캡슐 R 0.12 y 0.78 자리를 지남)
function buildPineapple() {
  const P = makeParts()
  const B = { c: [0, 0.3, 0], r: [0.29, 0.3, 0.29] }
  P.ell(B.c, B.r, '#F7C443')
  ;[-62, -36, -10, 14, 38, 62].forEach((pd, ri) => { // 마름모 격자 (얼굴 자리는 비움)
    const p = pd * D
    const n = Math.max(5, Math.round(13 * Math.cos(p)))
    for (let k = 0; k < n; k++) {
      let yaw = ((k + (ri % 2 ? 0.5 : 0)) / n) * Math.PI * 2
      if (yaw > Math.PI) yaw -= Math.PI * 2
      if (Math.abs(yaw) < 0.9 && pd > -40 && pd < 30) continue
      P.bump(B, yaw, p, 0.056, 0.074, 0.05, '#D18A1C') // 마름모 비늘: 표면에서 솟은 작은 피라미드 돌기 (판이 아니라 입체)
    }
  })
  P.coneBT([0, 0.55, 0], [0, 0.88, 0], 0.06, '#2F9E4F', { fur: false }) // 가운데 잎
  for (let k = 0; k < 5; k++) {
    const a = k * 72 * D, b = (36 + k * 72) * D
    P.coneBT([0.03 * Math.cos(a), 0.55, 0.03 * Math.sin(a)], [0.14 * Math.cos(a), 0.83, 0.14 * Math.sin(a)], 0.05, k % 2 ? '#2F9E4F' : '#47B85F', { fur: false }) // 중간 잎
    P.coneBT([0.05 * Math.cos(b), 0.56, 0.05 * Math.sin(b)], [0.2 * Math.cos(b), 0.74, 0.2 * Math.sin(b)], 0.045, '#2E8B47', { fur: false }) // 바깥 잎
  }
  for (const s of [-1, 1]) P.ell([s * 0.12, 0.04, 0.1], [0.07, 0.04, 0.09], '#C98A1E') // 발
  eyes(P, B, { yaw: 0.34, pitch: 0.1, size: 0.05, cheek: '#FF8F6F' })
  smile(P, B, -0.33, 0.035)
  return P.build()
}

// 투칸 인형: 검은 몸통(r 0.3) + 머리(r 0.24) + 흰 턱받이 + 얼굴에 붙은 크고 둥근 주황 부리(충돌 공 r 0.1 z 0.3, r 0.07 z 0.38) + 파란 눈 둘레 + 머리 위 깃 장식 고리 (R 0.11 y 0.96)
function buildToucan() {
  const P = makeParts()
  const BLACK = '#2A2A3E'
  const B = { c: [0, 0.3, 0], r: [0.3, 0.3, 0.28] }
  const H = { c: [0, 0.68, 0], r: [0.24, 0.24, 0.23] }
  P.ell(B.c, B.r, BLACK) // 몸통
  P.ell(H.c, H.r, BLACK, { seg: [32, 22], tint: [{ paint: blot(H, [-1, 1].map((s) => ({ yaw: s * 0.62, pitch: 0.18, a: 0.37, b: 0.37, soft: 0.35 }))), color: '#4FC3F7', k: 1 }] }) // 머리 (눈 둘레 파란 살은 정점 색으로 칠함)
  P.ell([0, 0.37, 0.15], [0.17, 0.2, 0.12], '#FFF1B0', { outline: false }) // 흰 가슴
  P.ell([0, 0.56, 0.12], [0.14, 0.16, 0.1], '#FFF1B0', { outline: false }) // 흰 턱받이 (가슴과 이어짐)
  P.ell([0, 0.67, 0.34], [0.13, 0.085, 0.19], '#FFB92E', { fur: false }) // 큰 윗부리 (뿌리는 머리 안에 박힘)
  P.ell([0, 0.625, 0.35], [0.11, 0.048, 0.17], '#FF8A1F', { fur: false }) // 아랫부리
  P.ell([0, 0.655, 0.51], [0.06, 0.055, 0.07], '#E23B2E', { fur: false }) // 부리 끝 (붉은색)
  for (const s of [-1, 1]) {
    P.arm([s * 0.22, 0.46, -0.01], [s * 0.27, 0.22, -0.07], 0.05, '#1B1B2C', { rEnd: 0.04, bend: [s * 0.03, 0, -0.01], nS: 2.3, bS: 0.9, tint: [{ dir: [s, 0.2, 0.2], color: '#44445F', a: 0.35, b: 1, k: 0.75 }] }) // 접은 날개 (몸 곡면에 납작하게 붙은 둥근 날개, 바깥면이 밝아 구멍처럼 안 보임)
    P.ell([s * 0.1, 0.035, 0.07], [0.06, 0.035, 0.07], '#FF9A1F') // 발
  }
  P.ell([0, 0.24, -0.3], [0.08, 0.06, 0.17], '#1B1B2C') // 꼬리깃
  P.ell([0, 0.13, -0.22], [0.07, 0.05, 0.07], '#D62B2B') // 꼬리 아래 붉은 깃
  addKeyring(P, { base: [0, 0.915, 0], R: 0.11, y: 0.96, tab: '#2FB6A0' }) // 머리 위 키링
  eyes(P, H, { yaw: 0.62, pitch: 0.18, size: 0.05, white: true })
  return P.build()
}

// 나무늘보 인형: 통통한 회갈색 털 몸통(r 0.32) + 옅은 얼굴(r 0.22)과 눈 둘레 짙은 줄무늬·미소 + 어깨에서 이어진 긴 팔과 갈고리 발톱(충돌 캡슐 x ±0.37 자리) + 머리 위 잎 고리 (R 0.1 y 0.92)
function buildSloth() {
  const P = makeParts()
  const FUR = '#B59A7A'
  const MASK = '#6B4A3A'
  const B = { c: [0, 0.32, 0], r: [0.32, 0.32, 0.3] }
  const H = { c: [0, 0.66, 0.04], r: [0.22, 0.22, 0.21] }
  P.ell(B.c, B.r, FUR, { tint: [{ dir: [0, -0.1, 1], color: '#D9C6A5', a: 0.6, b: 0.97, k: 0.85 }] }) // 몸통 (배 쪽으로 밝게 번짐)
  const SN = { c: [0, 0.625, 0.205], r: [0.085, 0.065, 0.07] } // 주둥이 (옆얼굴 윤곽이 평평하지 않게 앞으로 둥글게 돌출)
  P.ell(H.c, H.r, '#E8D8BE', { seg: [32, 22], tint: [{ paint: blot(H, [-1, 1].map((s) => ({ yaw: s * 0.45, pitch: 0.1, a: 0.4, b: 0.27, spin: -s * 0.45, soft: 0.4 }))), color: MASK, k: 1 }] }) // 얼굴 (눈 둘레 짙은 줄무늬는 정점 색으로 칠함)
  P.ell(SN.c, SN.r, '#E3D2B6', { outline: false })
  P.ell([0, 0.745, 0.17], [0.15, 0.045, 0.07], '#E8D8BE', { outline: false }) // 이마 곡면 (눈 위 볼록한 이마선)
  for (const s of [-1, 1]) {
    P.arm([s * 0.15, 0.6, 0], [s * 0.39, 0.29, 0.12], 0.065, FUR, { rEnd: 0.055, bend: [s * 0.045, 0.02, 0.035] }) // 팔 (어깨는 몸·머리 사이에 박히고 몸 곡면을 따라 휘는 긴 팔)
    P.ell([s * 0.36, 0.4, 0.02], [0.05, 0.05, 0.05], '#8F7656') // 손
    for (const dz of [-0.03, 0, 0.03]) P.coneBT([s * 0.36, 0.38, 0.02 + dz], [s * 0.365, 0.31, 0.02 + dz * 1.5], 0.016, '#EADDBF', { outline: false }) // 갈고리 발톱
    P.ell([s * 0.16, 0.055, 0.13], [0.09, 0.055, 0.11], '#8F7656') // 발
  }
  eyes(P, H, { yaw: 0.45, pitch: 0.12, size: 0.045 })
  for (const s of [-1, 1]) P.face(H, s * 0.45, 0.2, [0.058, 0.03, 0.02], MASK, { lift: 0.06 }) // 느긋한 반쯤 감은 눈꺼풀
  P.face(SN, 0, 0.4, [0.045, 0.03, 0.02], '#3B2A2A') // 코
  smile(P, SN, -0.55, 0.032)
  addKeyring(P, { base: [0, 0.875, 0.04], R: 0.1, y: 0.92, z: 0, tab: '#47B85F' }) // 머리 위 키링
  return P.build()
}

// 카피바라 인형: 통통한 갈색 통 몸통(r 0.36) + 머리(r 0.24, z 0.1) + 뭉툭하고 넓은 주둥이 + 머리 윗쪽 작은 귀와 눈 + 귤을 얹은 잎 고리 (R 0.1 y 0.93, z 0.1)
function buildCapybara() {
  const P = makeParts()
  const FUR = '#B9824F'
  const B = { c: [0, 0.33, -0.04], r: [0.34, 0.28, 0.4] }
  const H = { c: [0, 0.66, 0.1], r: [0.24, 0.22, 0.24] }
  const S = { c: [0, 0.6, 0.278], r: [0.12, 0.098, 0.095] }
  P.ell(B.c, B.r, FUR, { tint: [{ dir: [0, -0.1, 1], color: '#D8A874', a: 0.6, b: 0.97, k: 0.85 }] }) // 몸통 (배 쪽으로 밝게 번짐)
  P.ell(H.c, H.r, '#C58F5A') // 머리
  P.ell(S.c, S.r, '#D0A070') // 뭉툭한 주둥이 (머리 앞면에 박힘)
  P.face(S, 0, 0.12, [0.065, 0.042, 0.02], '#4A2E22') // 넓은 코
  smile(P, S, -0.55, 0.028)
  for (const s of [-1, 1]) {
    P.ell([s * 0.15, 0.82, 0.02], [0.05, 0.045, 0.035], '#9A6A3E') // 작은 귀 (머리 위쪽 뒤)
    P.limb([s * 0.17, 0.2, 0.16], [s * 0.17, 0.06, 0.17], 0.075, '#A8744A') // 앞다리 (짧고 통통)
    P.ell([s * 0.17, 0.045, 0.16], [0.085, 0.05, 0.1], '#8A5A33') // 앞발
    P.ell([s * 0.2, 0.2, -0.22], [0.13, 0.15, 0.15], '#A8744A') // 뒷다리 허벅지 (카피바라는 엉덩이가 둥글고 묵직하다)
    P.ell([s * 0.19, 0.045, -0.21], [0.09, 0.05, 0.11], '#8A5A33') // 뒷발
  }
  addKeyring(P, { base: [0, 0.875, 0.1], R: 0.1, y: 0.93, z: 0.1, tab: '#4FB04A' }) // 머리 위 키링
  P.ell([0, 0.84, -0.06], [0.055, 0.05, 0.055], '#FF8A1F', { fur: false }) // 머리 뒤쪽에 얹은 귤 (키링 고리 구멍을 가리지 않게 뒤로, { fur: false })
  P.limb([0, 0.875, -0.06], [0.025, 0.9, -0.06], 0.016, '#2F9E4F', { outline: false, fur: false }) // 귤 꼭지 잎
  eyes(P, H, { yaw: 0.5, pitch: 0.22, size: 0.045 })
  return P.build()
}

// 축제 깃털 앵무새(보스, 금강앵무): 붉은 몸(r 0.33) + 붉은 머리(r 0.24)와 흰 얼굴 + 상아색 굽은 부리 + 노랑·파랑 접은 날개(충돌 상자 x ±0.34 자리) + 긴 꼬리깃 + 머리 위 금빛 고리와 색색 깃털 (R 0.12 y 0.97). 보스는 1.7배
function buildParrot() {
  const P = makeParts()
  const RED = '#E5384C'
  const B = { c: [0, 0.33, 0], r: [0.33, 0.33, 0.31] }
  const H = { c: [0, 0.72, 0.04], r: [0.24, 0.24, 0.23] }
  P.ell(B.c, B.r, RED, { tint: [{ dir: [0, -0.1, 1], color: '#FF6A5C', a: 0.6, b: 0.97, k: 0.9 }] }) // 몸 (가슴 쪽으로 밝게 번짐)
  P.ell(H.c, H.r, RED, { seg: [32, 22], tint: [{ paint: blot(H, [-1, 1].map((s) => ({ yaw: s * 0.42, pitch: 0.08, a: 0.44, b: 0.36, soft: 0.3 }))), color: '#FFFFFF', k: 1 }] }) // 머리 (맨살 흰 얼굴은 정점 색으로 칠함)
  P.ell([0, 0.69, 0.285], [0.065, 0.07, 0.075], '#F4EAD0', { fur: false }) // 윗부리 (뿌리는 머리 안에 박힘)
  P.ell([0, 0.655, 0.335], [0.04, 0.05, 0.04], '#F4EAD0', { fur: false }) // 아래로 굽은 부리 끝
  P.ell([0, 0.63, 0.285], [0.042, 0.03, 0.05], '#4A4A5A', { fur: false }) // 아랫부리
  for (const s of [-1, 1]) {
    P.arm([s * 0.29, 0.54, -0.02], [s * 0.325, 0.2, -0.1], 0.065, '#1F5BE0', { rEnd: 0.053, bend: [s * 0.035, 0, -0.01], nS: 2.2, bS: 0.98, tint: [{ paint: (x, y) => smoothstep(0.455, 0.49, y), color: '#FFC93C', k: 1 }] }) // 파란 접은 날개 (몸 곡면에 납작하게 붙은 둥근 날개, 어깨의 노란 띠는 정점 색)
    P.ell([s * 0.11, 0.035, 0.1], [0.06, 0.035, 0.08], '#FFB020') // 발
    P.limb([s * 0.05, 0.24, -0.27], [s * 0.08, 0.15, -0.39], 0.04, '#1F5BE0') // 파란 꼬리깃
  }
  P.limb([0, 0.24, -0.28], [0, 0.14, -0.4], 0.05, RED) // 긴 붉은 꼬리깃
  // 머리 위 금빛 고리·깃털은 없앴다 (2026-10-25: 보스가 너무 쉬워져 고리 걸기 제거)
  eyes(P, H, { yaw: 0.45, pitch: 0.12, size: 0.05 })
  return P.build()
}

export const BUILDERS_BRAZIL = { soccerball: buildSoccerball, pineapple: buildPineapple, toucan: buildToucan, sloth: buildSloth, capybara: buildCapybara, parrot: buildParrot }
