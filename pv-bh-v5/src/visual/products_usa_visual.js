// 미국 상품 6종 모델 (productVisual.js 의 BUILDERS 에 합쳐 쓴다). 타원체·막대·원뿔·고리를 정점 색으로 칠해 하나로 합친 지오메트리.
// 부품 치수는 products_usa.js 의 충돌체 바깥선에 맞췄다 (충돌체보다 0.03 넘게 굵게 그리지 않는다).
// 모든 부품은 본체와 맞닿거나 살짝 파묻히게 만든다 — tools/check_visual_parts.mjs 로 '떨어진 부품 0' 을 확인한다. 공용 도구는 partsKit.js.
import { makeParts, eyes, smile, crown, addKeyring, blot } from './partsKit.js?v=14'

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// 핫도그 키링: 아래 빵 몸통(공 r 0.3) + 빵 두 쪽에 감싸여 위로 솟은 소시지 머리(r 0.24) + 몸통 표면을 따라 그린 머스터드 지그재그 + 머리 위 케첩 매듭 고리 (R 0.12 y 0.96)
function buildHotdog() {
  const P = makeParts()
  const BUN = '#E8B66A'
  const B = { c: [0, 0.32, 0], r: [0.27, 0.34, 0.25] }
  const H = { c: [0, 0.7, 0], r: [0.145, 0.28, 0.16] }
  // 머스터드 지그재그는 빵 몸통 정점 색으로 칠한다 (옆에서 봐도 표면에 붙어 있다)
  const MUST = [0, 1, 2, 3, 4].map((k) => { const x = (k - 2) * 0.07, y = 0.2 + (k % 2) * 0.09; return { yaw: Math.asin(x / 0.3), pitch: Math.asin((y - 0.3) / 0.3), a: 0.2, b: 0.1, spin: k % 2 ? -0.5 : 0.5, soft: 0.4 } })
  P.ell(B.c, B.r, BUN, { seg: [28, 20], tint: [{ paint: blot(B, MUST), color: '#FFD23C', k: 1 }] }) // 빵 몸통
  P.ell(H.c, H.r, '#D9573A') // 소시지 머리 (빵 위로 솟아 보임)
  for (const s of [-1, 1]) {
    P.ell([s * 0.16, 0.48, -0.01], [0.105, 0.3, 0.19], BUN, { rot: [0, 0, s * 0.08] }) // 소시지를 양옆에서 감싼 빵 쪽
    P.arm([s * 0.22, 0.43, 0.03], [s * 0.3, 0.27, 0.07], 0.05, BUN, { rEnd: 0.045, bend: [s * 0.015, 0, 0.025], RAD: 10, M: 4 }) // 작은 팔
    P.ell([s * 0.1, 0.035, 0.08], [0.07, 0.035, 0.08], '#C98E45') // 발
  }
  addKeyring(P, { base: [0, 0.935, 0], R: 0.12, y: 0.96, tab: '#D62B2B' }) // 머리 꼭대기 키링
  eyes(P, H, { yaw: 0.45, pitch: 0.1, size: 0.05, cheek: '#FF7F8F' })
  smile(P, H, -0.3, 0.03)
  return P.build()
}

// 팝콘 통 쿠션: 낮고 넓은 빨강·흰 줄무늬 원통(r 0.34, 높이 0.4) + 통 위로 넘치는 울퉁불퉁한 팝콘 뭉치(가운데 r 0.2 y 0.56 · 둘레 4개 r 0.14 R 0.18 y 0.48)
function buildPopcorn() {
  const P = makeParts({ hi: false }) // 삼각형이 이미 많아 구 분할 상향 제외
  const B = { c: [0, 0.2, 0], r: [0.34, 0.2, 0.36] } // 얼굴 위치 기준 (원통 앞면에 맞춘 타원)
  // 빨간 줄무늬(얼굴 쪽 3줄은 비움)는 통 옆면 정점 색으로 칠한다: 위·아래가 뾰족한 길쭉한 잎 모양 12줄, 별도 부품 없음
  const popStripe = (x, y, z, nx, ny) => {
    if (Math.abs(ny) > 0.5) return 0
    const ang = Math.atan2(x, z)
    if (Math.abs(ang) < 0.75) return 0
    const v = (y - 0.2) / 0.19
    if (Math.abs(v) >= 1) return 0
    const w = 0.2 * Math.sqrt(1 - v * v)
    const per = Math.PI / 6
    const d = Math.abs(((ang + per / 2 + 100 * Math.PI) % per) - per / 2)
    return 1 - smoothstep(w * 0.7, w, d)
  }
  P.cyl([0, 0.2, 0], 0.34, 0.4, '#FFF3DA', { seg: [72, 10], tint: [{ paint: popStripe, color: '#E23B4E', k: 1 }] }) // 통
  P.arc([0, 0.4, 0], 0.335, 0.022, Math.PI * 2, '#E23B4E', { rot: [Math.PI / 2, 0, 0] }) // 통 윗테두리
  const CREAM = ['#FFF8D6', '#FFE9A0', '#FFF1B8']
  const puff = (c, r, bumpD, bumpR, n) => { // 울퉁불퉁한 팝콘 한 덩이 (중심 공 + 겉에 붙은 작은 알갱이)
    P.ell(c, [r, r, r], '#FFF1B8')
    for (let k = 0; k < n; k++) {
      const a = (k * Math.PI * 2) / n, p = k % 2 ? 0.3 : 0.9
      P.ell([c[0] + bumpD * Math.cos(p) * Math.cos(a), c[1] + bumpD * Math.sin(p), c[2] + bumpD * Math.cos(p) * Math.sin(a)], [bumpR, bumpR, bumpR], CREAM[k % 3], { outline: false })
    }
    P.ell([c[0], c[1] + bumpD, c[2]], [bumpR, bumpR, bumpR], CREAM[0], { outline: false })
  }
  puff([0, 0.56, 0], 0.16, 0.13, 0.06, 7) // 가운데 뭉치
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI * 2) / 4
    puff([0.18 * Math.cos(a), 0.48, 0.18 * Math.sin(a)], 0.115, 0.09, 0.05, 4) // 둘레 뭉치
  }
  for (const [x, y, z] of [[0.1, 0.7, 0.08], [-0.1, 0.66, 0.06], [0.03, 0.69, -0.12], [-0.06, 0.63, 0.15]]) P.ell([x, y, z], [0.03, 0.03, 0.03], '#F2C14E', { outline: false }) // 껍질 점
  eyes(P, B, { yaw: 0.28, pitch: 0.05, size: 0.05, cheek: '#FF8FA0' })
  P.arc([0, 0.13, 0.343], 0.035, 0.0075, Math.PI, '#5A2A3A', { spin: Math.PI, deco: true }) // 웃는 입 (원통 앞면에 붙임)
  return P.build()
}

// 들소 인형: 갈색 몸통(공 r 0.34) + 어두운 큰 머리(r 0.27)·어깨 혹(r 0.2)·덥수룩한 갈기와 턱수염 + 머리 양옆 짧게 굽은 뿔(충돌 캡슐 x ±0.2 y 0.95 자리) + 앞다리
function buildBison() {
  const P = makeParts()
  const FUR = '#8A5A3C'
  const DARK = '#5E3B26'
  const B = { c: [0, 0.38, -0.04], r: [0.32, 0.27, 0.39] } // 앞뒤로 긴 몸통 (공 모양이 아니라 들소의 긴 등)
  const H = { c: [0, 0.72, 0.06], r: [0.27, 0.27, 0.26] }
  const M = { c: [0, 0.655, 0.28], r: [0.135, 0.095, 0.09] }
  // 몸통: 앞(어깨·갈기)은 짙고 뒤(엉덩이)는 연한 갈색 — 실제 들소처럼 앞이 무겁고 뒤는 가볍게
  P.ell(B.c, B.r, FUR, { seg: [28, 20], tint: [
    { dir: [0, 0.2, 1], color: '#5E3B26', a: 0.1, b: 0.85, k: 0.9 },
    { dir: [0, -1, 0.1], color: '#A87850', a: 0.3, b: 0.97, k: 0.6 },
  ] })
  P.ell([0, 0.33, -0.24], [0.26, 0.22, 0.17], '#9A6A46', { fur: { len: 0.8 } }) // 엉덩이(뒤로 갈수록 낮고 가벼움)
  P.ell([0, 0.63, -0.08], [0.25, 0.21, 0.26], DARK) // 높은 어깨 혹 (들소의 상징)
  P.ell(H.c, H.r, DARK, { fur: { len: 0.55 } }) // 머리
  P.ell([0, 0.5, 0.06], [0.25, 0.2, 0.2], DARK, { fur: { len: 0.7 } }) // 덥수룩한 앞가슴 갈기 (머리와 몸을 잇는다)
  P.limb([0, 0.58, 0.2], [0, 0.4, 0.2], 0.08, '#4F3220') // 턱수염
  P.ell([0, 0.9, 0.08], [0.13, 0.07, 0.11], DARK) // 이마 털뭉치
  P.ell([0, 0.815, 0.215], [0.17, 0.055, 0.085], DARK) // 눈썹 뼈 (이마에서 눈 위로 둥글게 튀어나온 곡면)
  P.ell(M.c, M.r, '#C9A27E', { fur: { len: 0.25 } }) // 주둥이 (머리 앞면에 박힘)
  P.face(M, 0, 0.25, [0.06, 0.04, 0.02], '#2B1E4A') // 코
  smile(P, M, -0.6, 0.03)
  for (const s of [-1, 1]) {
    P.limb([s * 0.19, 0.9, 0.04], [s * 0.23, 0.99, 0.04], 0.05, '#F3E7C9', { fur: false }) // 짧은 뿔 (머리에 박힌 뿌리)
    P.limb([s * 0.23, 0.99, 0.04], [s * 0.21, 1.04, 0.04], 0.032, '#5A4030', { fur: false }) // 뿔 끝
    P.ell([s * 0.24, 0.8, 0.0], [0.05, 0.04, 0.035], DARK) // 귀
    P.arm([s * 0.2, 0.5, 0.06], [s * 0.26, 0.15, 0.12], 0.1, DARK, { rEnd: 0.08, bend: [s * 0.02, 0.0, 0.04], fur: { len: 0.5 } }) // 앞다리 (털 바지처럼 굵고 짙게)
    P.ell([s * 0.15, 0.665, 0.175], [0.055, 0.06, 0.055], DARK) // 볼 근육 (작게: 옆얼굴 윤곽에서 주둥이로 살짝 이어지는 볼륨)
    P.ell([s * 0.25, 0.05, 0.125], [0.09, 0.05, 0.09], '#2E2018', { fur: false }) // 앞 발굽 (앞다리 끝 바로 아래)
    P.limb([s * 0.17, 0.34, -0.23], [s * 0.16, 0.08, -0.22], 0.085, FUR, { fur: { len: 0.5 } }) // 뒷다리 (엉덩이에서 내려오는 가는 다리)
    P.ell([s * 0.16, 0.04, -0.21], [0.085, 0.045, 0.09], '#2E2018', { fur: false }) // 뒷 발굽
    P.face(H, s * 0.4, 0.38, [0.08, 0.028, 0.02], '#3A2416', { spin: s * 0.35, lift: 0.02 }) // 눈썹 털
  }
  P.limb([0, 0.42, -0.39], [0, 0.2, -0.43], 0.035, DARK) // 짧은 꼬리
  P.ell([0, 0.17, -0.44], [0.04, 0.06, 0.04], '#3A2416') // 꼬리 끝 술
  eyes(P, H, { yaw: 0.4, pitch: 0.18, size: 0.05, white: true })
  return P.build()
}

// 야구공 말랑이: 흰 공(r 0.3) + 양옆 빨간 봉합선(위가 열린 호)과 V자 바늘땀 + 위 꼭지 고리 (R 0.12 y 0.62). 팀 로고 없음
function buildBaseball() {
  const P = makeParts()
  const B = { c: [0, 0.3, 0], r: [0.3, 0.3, 0.3] }
  P.ell(B.c, B.r, '#FFFFFF')
  const RED = '#D62B2B'
  const arcLen = Math.PI * 2 - 1.1
  const spin = Math.PI / 2 - arcLen - 0.55 // 열린 틈이 위(고리 쪽)로 오게
  for (const s of [-1, 1]) {
    P.arc([s * 0.215, 0.3, 0], 0.205, 0.012, arcLen, RED, { rot: [0, Math.PI / 2, 0], spin }) // 봉합선
    for (let k = 0; k < 10; k++) { // V자 바늘땀: 봉합선을 가로지르는 짧은 실, 좌우 번갈아 기울임
      const f = spin + ((k + 0.5) / 10) * arcLen
      const p = [s * 0.215, 0.3 + 0.205 * Math.sin(f), -0.205 * Math.cos(f)]
      const t = [0, Math.cos(f), Math.sin(f)]
      const n0 = [p[0], p[1] - 0.3, p[2]], nl = Math.hypot(...n0), n = n0.map((v) => v / nl)
      const w = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]] // 봉합선을 가로지르는 접선
      const sg = k % 2 ? 1 : -1
      const a = [0, 1, 2].map((i) => p[i] + w[i] * 0.022 + t[i] * 0.008 * sg)
      const b = [0, 1, 2].map((i) => p[i] - w[i] * 0.022 - t[i] * 0.008 * sg)
      P.limb(a, b, 0.0075, RED, { outline: false })
    }
  }
  addKeyring(P, { base: [0, 0.595, 0], R: 0.12, y: 0.62, tab: RED }) // 꼭지 키링
  eyes(P, B, { yaw: 0.34, pitch: 0.06, size: 0.05 })
  smile(P, B, -0.33, 0.035)
  return P.build()
}

// 우주비행사 곰: 흰 우주복 몸통(r 0.3) + 헬멧(r 0.29)의 둥근 창 안에서 내다보는 갈색 곰 얼굴 + 헬멧 창 테두리·목 링·배낭 + 위 안테나 고리 (R 0.11 y 0.98)
// 공용 재질이 불투명이라 투명 유리 대신 '곰 얼굴이 헬멧 껍질을 뚫고 나온 창 + 흰 테두리'로 헬멧을 표현
function buildAstrobear() {
  const P = makeParts()
  const SUIT = '#F2F4FA'
  const BROWN = '#B98A5E'
  const B = { c: [0, 0.3, 0], r: [0.3, 0.3, 0.28] }
  const S = { c: [0, 0.68, 0], r: [0.29, 0.29, 0.28] } // 헬멧 껍질
  const F = { c: [0, 0.68, 0.171], r: [0.2, 0.2, 0.13] } // 곰 얼굴 (껍질 앞으로 살짝 나와 창이 된다)
  const Mz = { c: [0, 0.63, 0.25], r: [0.09, 0.065, 0.05] }
  P.ell(B.c, B.r, SUIT, { fur: false }) // 우주복
  P.ell([0, 0.34, 0.2], [0.1, 0.09, 0.08], '#3D7BFF', { outline: false }) // 가슴 패널 (무늬만, 로고 아님)
  P.ell([0, 0.34, 0.255], [0.04, 0.04, 0.03], '#FFC93C', { outline: false })
  P.ell(S.c, S.r, '#E4EBF8', { fur: false }) // 헬멧
  P.ell(F.c, F.r, BROWN) // 곰 얼굴
  P.arc([0, 0.68, 0.228], 0.183, 0.022, Math.PI * 2, '#FFFFFF') // 헬멧 창 테두리
  P.ell(Mz.c, Mz.r, '#E7CFAE', { outline: false }) // 주둥이
  P.face(Mz, 0, 0.3, [0.03, 0.022, 0.02], '#2B1E4A') // 코
  smile(P, Mz, -0.7, 0.025)
  for (const s of [-1, 1]) {
    P.ell([s * 0.19, 0.85, -0.02], [0.065, 0.065, 0.05], BROWN) // 헬멧 옆에 솟은 둥근 곰 귀
    P.arm([s * 0.21, 0.47, 0.02], [s * 0.275, 0.3, 0.08], 0.058, SUIT, { rEnd: 0.052, bend: [s * 0.02, 0, 0.03], fur: false }) // 팔
    P.ell([s * 0.28, 0.28, 0.09], [0.05, 0.05, 0.05], '#9AA4C0', { fur: false }) // 장갑
    P.ell([s * 0.1, 0.04, 0.1], [0.075, 0.045, 0.09], '#9AA4C0', { fur: false }) // 부츠
  }
  P.arc([0, 0.43, 0], 0.265, 0.025, Math.PI * 2, '#C9D2EA', { rot: [Math.PI / 2, 0, 0], scale: [1, 0.94, 1] }) // 목 링
  P.ell([0, 0.34, -0.25], [0.17, 0.2, 0.07], '#C9D2EA', { fur: false }) // 산소 배낭
  P.ell([-0.13, 0.82, 0.2], [0.05, 0.025, 0.012], '#CFE8FF', { rot: [0, 0, 0.5], outline: false, fur: false }) // 유리 반사
  addKeyring(P, { base: [0, 0.965, 0], R: 0.11, y: 0.98, tab: '#C9D2EA' }) // 헬멧 꼭대기 키링
  eyes(P, F, { yaw: 0.7, pitch: 0.15, size: 0.045 })
  return P.build()
}

// 대머리독수리 대장(보스): 갈색 통통한 몸(r 0.33) + 흰 머리(r 0.24)·흰 목털 + 노랗게 굽은 부리 + 접은 날개(충돌 상자 x ±0.35 자리) + 흰 꼬리깃 + 머리 위 금빛 고리 (R 0.12 y 0.97). 보스는 1.7배
function buildEagle() {
  const P = makeParts()
  const BROWN = '#5B3A24'
  const YEL = '#FFB020'
  const B = { c: [0, 0.33, 0], r: [0.33, 0.33, 0.31] }
  const H = { c: [0, 0.72, 0.04], r: [0.24, 0.24, 0.23] }
  P.ell(B.c, B.r, BROWN, { tint: [{ dir: [0, -0.1, 1], color: '#7A5236', a: 0.6, b: 0.97, k: 0.9 }] }) // 몸 (가슴 깃털 쪽으로 밝게 번짐)
  P.ell([0, 0.54, 0.02], [0.2, 0.1, 0.19], '#FFFFFF', { outline: false }) // 흰 목털 (머리와 몸 사이)
  P.ell(H.c, H.r, '#FFFFFF') // 흰 머리
  P.ell([0, 0.685, 0.285], [0.065, 0.065, 0.075], YEL, { fur: false }) // 윗부리 (뿌리는 머리 안에 박힘)
  P.ell([0, 0.65, 0.335], [0.04, 0.055, 0.04], YEL, { fur: false }) // 아래로 굽은 부리 끝
  for (const s of [-1, 1]) {
    P.arm([s * 0.29, 0.52, -0.01], [s * 0.325, 0.22, -0.08], 0.07, '#4A2F1D', { rEnd: 0.058, bend: [s * 0.035, 0, -0.01], nS: 2.3, bS: 1.0, tint: [{ dir: [s, 0.2, 0.2], color: '#6E4B32', a: 0.35, b: 1, k: 0.7 }] }) // 접은 날개 (몸 곡면에 납작하게 붙은 둥근 날개, 바깥면이 밝아 구멍처럼 안 보임)
    P.ell([s * 0.1, 0.035, 0.09], [0.07, 0.035, 0.08], YEL) // 노란 발
    P.face(H, s * 0.38, 0.3, [0.085, 0.03, 0.02], '#CFC6B4', { spin: s * 0.35, lift: 0.02 }) // 의젓한 눈썹 깃털 (바깥이 높음)
    P.limb([s * 0.06, 0.27, -0.26], [s * 0.1, 0.2, -0.39], 0.045, '#F3E7D3') // 흰 꼬리깃 옆
  }
  P.limb([0, 0.26, -0.26], [0, 0.2, -0.4], 0.055, '#FFFFFF') // 흰 꼬리깃 가운데
  eyes(P, H, { yaw: 0.4, pitch: 0.1, size: 0.05, white: true })
  return P.build()
}

export const BUILDERS_USA = { hotdog: buildHotdog, popcorn: buildPopcorn, bison: buildBison, baseball: buildBaseball, astrobear: buildAstrobear, eagle: buildEagle }
