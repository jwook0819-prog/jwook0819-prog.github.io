// 달 인형 4종 모델 (partsKit 조립 도구, 2차 기획). productVisual.js 가 BUILDERS 에 합친다.
// 레퍼런스: 달 바위(실제 월석은 회색·충돌구덩이 있는 둥근 암석), 로켓(고전 장난감 로켓: 흰 몸통+빨강 코콘+동그란 창+꼬리 핀),
// 월병(중추절 월병: 둥글넓적, 윗면에 토끼·꽃 무늬 각인+금색 테두리), 달 대왕 토끼(달토끼 확대판+금 우주헬멧).
// 달토끼 우주판(moonrabbit): 떡방아 찧는 전통 설화 그대로 — 은백색 털(한국 rabbit 의 연보라와 다르게, 우주비행사 곰과도
// 구분되는 "서서 절구질하는" 포즈)로 신규 제작한다. 기존 한국 rabbit·미국 astrobear 는 그대로 재사용(여기서 새로 안 만듦).
import { makeParts, eyes, smile, hangLoop, addKeyring } from './partsKit.js?v=39'

// ---------- 달 바위 쿠션: 회색·연보라 동글동글 암석 쿠션, 충돌구덩이 여러 개(큰 것+작은 것, 테두리 밝게) ----------
function buildMoonrock() {
  const P = makeParts()
  const GREY = '#C7C9D1'
  const LILAC = '#B9AFE0'
  const DEEP = '#8F92A0'
  const RIM = '#E3E4EA'
  const E = { c: [0, 0.32, 0], r: [0.35, 0.3, 0.33] } // 살짝 눌린 쿠션 비율(세로가 가로보다 작게)
  P.ell(E.c, E.r, GREY, { seg: [28, 20], tint: [{ dir: [0, 0.55, 0.45], color: LILAC, a: 0.4, b: 1, k: 0.4 }, { dir: [0, -0.4, 0.6], color: DEEP, a: 0.5, b: 0.95, k: 0.3 }] })
  // 충돌구덩이: 안쪽을 어둡게 눌러(sink) 진짜 구덩이처럼
  const craters = [[-0.55, 0.3, 0.085], [0.6, 0.05, 0.1], [0.1, 0.62, 0.06], [-0.15, -0.35, 0.075], [0.85, -0.15, 0.05], [2.2, 0.2, 0.08], [-2.35, -0.15, 0.065], [3.0, 0.45, 0.075]]
  for (const [yaw, pitch, rr] of craters) P.face(E, yaw, pitch, [rr, rr * 0.88, 0.012], DEEP, { lift: -0.012 })
  // 작은 돌가루 반짝임
  for (const [yaw, pitch] of [[0.3, 0.75], [-0.75, -0.1], [0.4, -0.5]]) P.face(E, yaw, pitch, [0.018, 0.018, 0.008], '#F3F0FF', { lift: 0.006 })
  eyes(P, E, { yaw: 0.3, pitch: 0.1, size: 0.05, cheek: '#F2B0E0' })
  smile(P, E, -0.1, 0.028)
  return P.build()
}

// ---------- 달토끼 우주판(moonrabbit): 서서 절구에 떡방아를 찧는 전통 설화 포즈. 은회색 털(한국 rabbit 의 연보라와 다른 색),
// 귀는 둘 다 쭉 뻗어 위로(한국판은 한쪽이 접혀 있음) + 귀 끝에 우주 안테나 리본 — 우주비행사 곰과 실루엣이 겹치지 않는 "서서 팔을 든" 포즈가 핵심 ----------
function buildMoonrabbit() {
  const P = makeParts()
  const FUR = '#D9D6E6'
  const WHITE = '#FFFFFF'
  const RIBBON = '#FFC93C'
  const WOOD = '#B8824A'
  const WOOD_D = '#8F5E30'
  const head = { c: [0, 0.98, 0.02], r: [0.22, 0.21, 0.22] }
  // 몸통: 서 있는 비율(세로로 긴 타원) — 앉은 블롭인 한국 rabbit·우주비행사 곰과 실루엣부터 다르게
  P.ell([0, 0.52, 0], [0.22, 0.34, 0.2], FUR, { tint: [{ dir: [0, -0.3, 1], color: WHITE, a: 0.55, b: 0.95, k: 0.85 }] })
  P.ell(head.c, head.r, FUR, { tint: [{ dir: [0, 0.6, 0.6], color: '#F0EEFA', a: 0.8, b: 0.98, k: 0.5 }] })
  // 귀 둘 다 곧게 위로(한국판처럼 한쪽을 접지 않는다) + 귀 끝 우주 안테나 리본
  for (const s of [-1, 1]) {
    P.limb([s * 0.1, 1.17, 0], [s * 0.12, 1.52, -0.01], 0.045, FUR, { w: 0.065 })
    P.limb([s * 0.1, 1.2, 0.03], [s * 0.115, 1.48, 0.025], 0.022, '#E7B4D0', { w: 0.04, outline: false })
    P.ell([s * 0.12, 1.55, -0.01], [0.03, 0.03, 0.03], RIBBON, { small: true, outline: false }) // 안테나 리본 구슬
  }
  P.arc([0, 1.09, 0], 0.235, 0.025, Math.PI * 2, RIBBON, { rot: [Math.PI / 2, 0, 0] }) // 이마에 두른 리본 밴드(안테나와 세트)
  // 양팔을 몸 앞 중앙으로 들어 올려 절구공이 가는 허리(그립)를 함께 쥔 포즈
  P.arm([-0.17, 0.64, 0.05], [-0.06, 0.82, 0.3], 0.072, FUR, { rEnd: 0.058, bend: [0.02, 0.1, 0.15] }) // 왼팔
  P.arm([0.17, 0.64, 0.05], [0.06, 0.82, 0.3], 0.072, FUR, { rEnd: 0.058, bend: [-0.02, 0.1, 0.15] }) // 오른팔
  for (const s of [-1, 1]) P.ell([s * 0.15, 0.2, 0.17], [0.1, 0.065, 0.13], WHITE) // 발
  P.ell([0, 0.73, 0.19], [0.1, 0.075, 0.08], WHITE, { outline: false }) // 주둥이
  P.ell([0, 0.765, 0.26], [0.026, 0.02, 0.018], '#F0789F', { outline: false, fur: false }) // 코
  // 절구(mortar, 실제 자료 조사 반영): 나무절구는 "위아래 굵기가 같은 통나무를 파낸 모양"(허리 안 잘록) —
  // 몸통(아래, 둥근 밑동) + 위쪽에 "거의 평평한 뚜껑(flat cap)" 모양 ell 을 겹쳐 진짜 평평한 윗면을 만든다.
  // (구체 기반 ell 은 꼭짓점이 뾰족해 그 위에 테를 그려도 곡률이 안 맞아 안 보였음 — 윗면을 평평하게 깎아 해결)
  // 그 평평한 윗면 위에 "밝은 테(입구 가장자리) → 중간 톤 안쪽 벽 → 가장 어두운 중심" 동심원 3겹으로 움푹한 구멍을 그린다.
  P.ell([0, 0.16, 0.35], [0.17, 0.17, 0.17], WOOD, { fur: false, tint: [{ dir: [0, -1, 0], color: WOOD_D, a: 0.3, b: 1, k: 0.4 }] }) // 아래 둥근 밑동
  P.ell([0, 0.33, 0.35], [0.165, 0.045, 0.165], WOOD, { fur: false, tint: [{ dir: [0, 1, 0], color: '#E3B36A', a: 0.3, b: 1, k: 0.4 }] }) // 거의 평평한 윗면(테두리만 나무색으로 남긴다)
  // 구멍: 테두리 폭만 남기고 윗면 대부분을 아주 어둡게 — 옆에서 봐도(카메라가 위에서 안 내려다봐도) "뚫려 있다"가 바로 읽히도록
  // 색 대비를 세게 준다(절반쯤 어두운 톤이 아니라 거의 새카맣게. 전통 만화식 '그릇 구멍' 표현과 같은 원리).
  P.ell([0, 0.345, 0.35], [0.14, 0.03, 0.14], '#2A1A0C', { fur: false, outline: false }) // 큰 어두운 구멍(테두리만 남기고 거의 전체)
  P.arc([0, 0.372, 0.35], 0.148, 0.013, Math.PI * 2, '#F0C978', { rot: [Math.PI / 2, 0, 0] }) // 구멍 가장자리 밝은 테(대비를 더 또렷하게)
  // 절구공이(pestle, 실제 자료 조사 반영): "가운데 손잡이는 가늘고, 양쪽 끝은 두툼하고 둥근" 전통 아령형 막대.
  // 아래쪽 공이머리는 절구 입구 바로 위에 띄워 "막 내리치려는" 거리감을 주고, 위쪽 공이머리는 손 위로 솟아오르게 한다.
  P.ell([0, 0.58, 0.32], [0.09, 0.095, 0.09], WOOD, { fur: false, tint: [{ dir: [0, -1, 0], color: WOOD_D, a: 0.3, b: 1, k: 0.4 }] }) // 아래 공이머리(절구 쪽)
  P.ell([0, 0.82, 0.3], [0.04, 0.24, 0.04], WOOD, { fur: false, tint: [{ dir: [0, 1, 0], color: '#E3B36A', a: 0.2, b: 1, k: 0.35 }] }) // 가운데 손잡이(가늘게)
  P.ell([0, 1.08, 0.28], [0.085, 0.09, 0.085], WOOD, { fur: false, tint: [{ dir: [0, 1, 0], color: '#E3B36A', a: 0.3, b: 1, k: 0.5 }] }) // 위쪽 공이머리(두툼하게)
  P.arc([0, 0.82, 0.3], 0.07, 0.014, Math.PI * 2, WOOD_D, { rot: [Math.PI / 2, 0, 0] }) // 손 쥐는 위치 매듭 띠(그립감)
  eyes(P, head, { yaw: 0.38, pitch: 0.08, size: 0.042 })
  smile(P, head, -0.1, 0.02)
  return P.build()
}

// ---------- 로켓 키링: 고전 장난감 로켓 — 흰 원통 몸통 + 빨강 코콘(원뿔) + 둥근 창 + 빨강 꼬리핀 3개 + 불꼬리, 위 키링 고리 ----------
function buildRocketKeyring() {
  const P = makeParts()
  const RED = '#E8403A'
  const WHITE = '#F5F2EC'
  const BLUE = '#8FD6FF'
  const FLAME = '#FFA23C'
  P.cyl([0, 0.34, 0], 0.145, 0.5, WHITE, { fur: false }) // 몸통(통통하게)
  P.cone([0, 0.62, 0], 0.145, 0.26, RED, [0, 0, 0], { fur: false }) // 코콘(둥그스름한 원뿔)
  P.ell([0, 0.63, 0], [0.06, 0.1, 0.06], RED, { small: true, outline: false }) // 코콘 끝 둥글림
  // 둥근 창문(파랑 유리 + 테두리)
  P.ell([0, 0.48, 0.14], [0.08, 0.08, 0.02], WHITE, { outline: false })
  P.ell([0, 0.48, 0.145], [0.06, 0.06, 0.018], BLUE, { outline: false })
  // 빨강 줄무늬 두 줄
  P.cyl([0, 0.2, 0], 0.148, 0.05, RED, { rBot: 0.148 })
  P.cyl([0, 0.42, 0], 0.148, 0.04, RED, { rBot: 0.148 })
  for (const s of [-1, 1]) P.ell([s * 0.17, 0.08, 0], [0.055, 0.12, 0.035], RED, { rot: [0, 0, s * 0.28] }) // 꼬리 핀 2개(세로)
  P.ell([0, 0.1, 0.16], [0.04, 0.1, 0.03], RED, { rot: [0.3, 0, 0] }) // 꼬리 핀 1개(앞)
  P.cone([0, -0.01, 0], 0.1, 0.17, FLAME, [Math.PI, 0, 0], { fur: false }) // 불꼬리
  P.ell([0, -0.08, 0], [0.055, 0.08, 0.055], '#FFE27A', { small: true, outline: false })
  addKeyring(P, { base: [0, 0.76, 0], R: 0.1, y: 0.78, tab: '#FFC93C', metal: '#C9CFDA' })
  return P.build()
}

// ---------- 월병(문케이크): 둥글넓적한 반죽색 과자, 윗면에 금색 테두리 + 토끼 얼굴 각인 + 사각 격자 장식 테 ----------
function buildMooncake() {
  const P = makeParts()
  const TAN = '#E3B36A'
  const GOLD = '#FFC93C'
  const DARK = '#B8824A'
  const E = { c: [0, 0.145, 0], r: [0.34, 0.145, 0.34] }
  P.ell(E.c, E.r, TAN, { seg: [30, 12], tint: [{ dir: [0, 1, 0], color: '#EFC888', a: 0.3, b: 1, k: 0.55 }, { dir: [0, -1, 0], color: DARK, a: 0.3, b: 1, k: 0.45 }] })
  P.arc([0, 0.145, 0], 0.325, 0.022, Math.PI * 2, GOLD, { rot: [Math.PI / 2, 0, 0] }) // 바깥 금테
  P.arc([0, 0.155, 0], 0.26, 0.012, Math.PI * 2, GOLD, { rot: [Math.PI / 2, 0, 0] }) // 안쪽 금테(이중 테)
  // 토끼 얼굴 각인(초안 둥근 각인 대신 토끼 귀 2개+둥근 머리로 뚜렷하게)
  P.face(E, 0, 0.82, [0.1, 0.095, 0.014], DARK, { lift: 0.014 }) // 토끼 머리
  for (const s of [-1, 1]) P.face(E, s * 0.14, 0.95, [0.028, 0.055, 0.012], DARK, { lift: 0.014, spin: s * 0.3 }) // 토끼 귀
  P.face(E, 0, 0.56, [0.05, 0.05, 0.012], GOLD, { lift: 0.012 }) // 가운데 꽃 문양
  for (let k = 0; k < 8; k++) { // 꽃잎 8장
    const a = (k * Math.PI * 2) / 8
    P.face(E, 0.4 * Math.sin(a) + 0, 0.56 + 0.12 * Math.cos(a), [0.022, 0.015, 0.01], GOLD, { lift: 0.01, spin: a })
  }
  eyes(P, E, { yaw: 0.0, pitch: 0.14, size: 0.04, cheek: '#FF9FBF' })
  smile(P, E, -0.08, 0.022)
  return P.build()
}

// ---------- 달 대왕 토끼(보스): 달토끼 확대판 + 금색 우주 헬멧 밴드 + 왕관 ----------
function buildMoonKing() {
  const P = makeParts({ hi: false })
  const FUR = '#C9B6FF'
  const WHITE = '#FFFFFF'
  const GOLD = '#FFD700'
  const head = { c: [0, 0.95, 0], r: [0.34, 0.3, 0.34] }
  P.ell([0, 0.38, 0], [0.38, 0.37, 0.36], FUR, { tint: [{ dir: [0, -0.1, 1], color: '#F6F1FF', a: 0.5, b: 0.95, k: 0.9 }] })
  P.ell(head.c, head.r, FUR, { tint: [{ dir: [0, 0.8, 0.5], color: '#F6E9A8', a: 0.9, b: 0.985, k: 0.55 }] })
  P.limb([-0.12, 1.2, 0], [-0.13, 1.5, 0], 0.07, FUR, { w: 0.09 }) // 선 귀
  P.limb([-0.12, 1.25, 0.04], [-0.13, 1.46, 0.04], 0.03, '#E7B4D0', { w: 0.05, outline: false })
  P.limb([0.15, 1.2, 0], [0.33, 1.1, 0], 0.06, FUR, { w: 0.09 }) // 접힌 귀
  for (const s of [-1, 1]) P.arm([s * 0.2, 0.6, 0.03], [s * 0.34, 0.32, 0.17], 0.095, FUR, { rEnd: 0.08 })
  for (const s of [-1, 1]) P.ell([s * 0.17, 0.08, 0.22], [0.11, 0.07, 0.15], WHITE) // 발
  P.ell([0, 0.24, -0.34], [0.14, 0.14, 0.11], WHITE) // 꼬리
  P.ell([0, 0.85, 0.3], [0.13, 0.095, 0.1], WHITE) // 주둥이
  P.ell([0, 0.822, 0.395], [0.03, 0.022, 0.02], '#F0789F', { outline: false, fur: false }) // 코
  // 금색 헬멧 밴드(이마를 둘러 헬멧 느낌) + 밴드 위에 별 보석 5개(왕관 느낌)
  P.arc([0, 1.08, 0], 0.345, 0.045, Math.PI * 2, GOLD, { rot: [Math.PI / 2, 0, 0] })
  for (let k = 0; k < 5; k++) {
    const a = (k * Math.PI * 2) / 5
    if (Math.cos(a) < -0.3) continue // 뒤쪽은 생략(앞에서 3~4개만 보이게)
    P.ell([0.3 * Math.cos(a), 1.14, 0.3 * Math.sin(a)], [0.035, 0.035, 0.035], '#FFE9A0', { small: true, outline: false })
  }
  eyes(P, head, { yaw: 0.4, pitch: 0.1, size: 0.065 })
  smile(P, head, 0.0, 0.035)
  return P.build()
}

export const BUILDERS_SPACE_MOON = { moonrock: buildMoonrock, moonrabbit: buildMoonrabbit, rocketkeyring: buildRocketKeyring, mooncake: buildMooncake, moonking: buildMoonKing }
