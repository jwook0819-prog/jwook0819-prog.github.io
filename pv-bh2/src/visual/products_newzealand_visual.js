// 뉴질랜드 상품 6종 모델 (productVisual.js 의 BUILDERS 에 합쳐 쓴다). 타원체·막대를 정점 색으로 칠해 하나로 합친 지오메트리.
// 부품 치수는 products_newzealand.js 의 충돌체 바깥선에 맞췄다 (충돌체보다 0.1 넘게 굵게 그리지 않는다).
// 모든 부품은 본체와 맞닿거나 살짝 파묻히게 만든다 — tools/check_visual_parts.mjs newzealand 로 '떨어진 부품 0' 을 확인한다. 공용 도구는 partsKit.js.
// 기준: docs/art/인형_디자인기준_2026-10-29.md (납작한 인형 금지, 실물 사진의 시그니처 반영)
// 금지: 마오리 문양·조각·하카 연상 장식, 말린 고사리 새순 소용돌이·은고사리 로고, 'Kiwi' 구두약 상표 연상(노란 통·붉은 글자), 유명 클레이 애니메이션 양(검은 얼굴+큰 눈), 유명 펭귄 캐릭터(고글·헬멧)
import { makeParts, eyes, smile, blot, pt } from './partsKit.js'

// 타원체 E 의 정면(+z) 쪽 곡면 위에 앉는 점 (yaw 좌우, pitch 위아래 라디안)
const onE = (E, yaw, pitch, lift = 0) => pt(E, yaw, pitch, lift)

// 키위 열매 인형: 매끈하고 보송한 갈색 달걀형 열매(세움, 높이 0.9) + 앞면을 잘라 연 초록 단면(흰 심 + 씨 고리 + 얼굴) + 꼭지·잎. 털 점·돌기 없이 부드러운 음영으로만 표현 (귀여움 원칙)
function buildKiwifruit() {
  const P = makeParts()
  const E = { c: [0, 0.43, 0], r: [0.33, 0.43, 0.32] }
  P.ell(E.c, E.r, '#A07C4E', { seg: [40, 28], tint: [
    { dir: [0, -1, 0], color: '#86643B', a: 0.2, b: 1, k: 0.5 }, // 아래쪽 껍질은 조금 진하게
    { dir: [-0.5, 0.6, -0.6], color: '#B8946A', a: 0.3, b: 1, k: 0.5 }, // 뒤쪽 위는 밝게
    { paint: blot(E, [{ yaw: 0, pitch: 0.0, a: 0.9, b: 1.0, soft: 0.35 }]), color: '#C7A874', k: 0.9 }, // 단면 둘레의 연한 갈색 테두리 (번짐)
    { paint: blot(E, [{ yaw: 0, pitch: 0.0, a: 0.8, b: 0.92, soft: 0.22 }]), color: '#86BC3E', k: 1 }, // 잘라 연 초록 과육 단면
    { paint: blot(E, [{ yaw: 0, pitch: 0.0, a: 0.5, b: 0.6, soft: 0.6 }]), color: '#B9DA6E', k: 0.85 }, // 가운데로 갈수록 연한 연두
  ] })
  // 흰 심 + 둘레 씨 고리 (납작한 무늬)
  P.face(E, 0, -0.02, [0.075, 0.1, 0.02], '#F3F6DD', { lift: 0.012 })
  for (let k = 0; k < 14; k++) {
    const a = (k * Math.PI * 2) / 14
    P.face(E, 0.3 * Math.cos(a), -0.02 + 0.38 * Math.sin(a), [0.016, 0.009, 0.01], '#3A302A', { lift: 0.014, spin: a + Math.PI / 2 })
  }
  eyes(P, E, { yaw: 0.58, pitch: 0.24, size: 0.05, cheek: '#F2A08A' })
  smile(P, E, -0.55, 0.045)
  // 꼭지와 잎
  P.limb([0, 0.82, 0], [0, 0.96, 0.01], 0.035, '#6F5530', { w: 0.04 })
  for (const s of [-1, 1]) P.ell([s * 0.085, 0.965, 0.01], [0.105, 0.02, 0.05], '#5FA23C', { rot: [0, 0, -s * 0.4], small: true })
  P.ell([0, 0.985, 0.0], [0.035, 0.035, 0.035], '#6F5530', { small: true })
  return P.build()
}

/// 뭉치양: 풍성한 한 덩어리 구름 몸(큰 타원체 몇 개가 매끈하게 겹침) + 베이지 둥근 얼굴(큰 눈·볼터치·분홍 코) + 머리 위 털 모자 + 처진 귀 + 몸에 이어진 짧고 통통한 발굽 다리 + 둥근 꼬리
function buildSheep() {
  const P = makeParts()
  const WOOL = '#F6F0E2'
  const B = { c: [0, 0.45, -0.03], r: [0.385, 0.36, 0.37] }
  const H = { c: [0, 0.52, 0.44], r: [0.235, 0.22, 0.21] }
  const puffs = [] // 몽실한 결: 작은 공을 붙이지 않고 연한 음영 얼룩으로만 표현
  for (const [yaw, pitch] of [[0.9, 0.45], [-0.9, 0.45], [2.0, 0.3], [-2.0, 0.3], [3.14, 0.5], [1.5, -0.1], [-1.5, -0.1], [0.0, 0.95], [2.6, -0.2], [-2.6, -0.2]]) puffs.push({ paint: blot(B, [{ yaw, pitch, a: 0.35, b: 0.5, soft: 0.5 }]), color: '#E6DBC4', k: 0.55 })
  P.ell(B.c, B.r, WOOL, { seg: [40, 30], tint: [
    ...puffs,
    { dir: [0, -1, 0.2], color: '#DDD0B6', a: 0.1, b: 0.95, k: 0.8 }, // 아래는 살짝 그늘
    { dir: [0, 1, -0.2], color: '#FFFCF3', a: 0.3, b: 1, k: 0.6 }, // 위는 밝게
  ] })
  // 구름 같은 물결 윤곽: 몸 속에 깊이 묻힌 작은 볼록이 촘촘히 이어져 가장자리가 부드럽게 출렁인다 (따로 보이는 공이 아니라 윤곽만 바뀜)
  const N = 26
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N, ph = Math.acos(1 - 2 * t), th = i * 2.399963
    const dx = Math.sin(ph) * Math.cos(th), dy = Math.cos(ph), dz = Math.sin(ph) * Math.sin(th)
    if (dy < -0.55) continue // 바닥
    if (dz > 0.45 && dy < 0.45) continue // 얼굴·가슴 쪽
    const k = 0.72, r = 0.165
    const col = dy > 0.3 ? '#FAF5E8' : dy < -0.2 ? '#EFE6D2' : '#F7F1E3'
    P.ell([B.c[0] + dx * B.r[0] * k, B.c[1] + dy * B.r[1] * k, B.c[2] + dz * B.r[2] * k], [r, r * 0.95, r], col, { seg: [14, 10], small: true, outline: false })
  }
  P.ell([0, 0.46, 0.2], [0.3, 0.22, 0.2], '#F6F0E2', { outline: false, seg: [24, 18] }) // 가슴 털 (머리 아래를 부드럽게 감쌈)
  P.ell([0, 0.45, -0.36], [0.09, 0.09, 0.08], '#F2EBDA') // 둥근 꼬리
  P.ell(H.c, H.r, '#EBD2B2', { seg: [32, 24], tint: [
    { dir: [0, -0.5, 1], color: '#F4E3CB', a: 0.35, b: 1, k: 0.7 }, // 주둥이 쪽 밝게
    { dir: [0, 1, 0], color: '#DDBC98', a: 0.5, b: 1, k: 0.5 },
  ] })
  P.ell([0, 0.71, 0.43], [0.21, 0.11, 0.16], '#FBF7EC', { seg: [24, 18] }) // 머리 위 털 앞머리 (집게가 걸리는 돌기)
  P.ell([0, 0.75, 0.38], [0.12, 0.07, 0.1], '#FFFCF3', { seg: [20, 14], outline: false }) // 앞머리 위 몽실
  P.ell([0, 0.45, 0.62], [0.1, 0.075, 0.06], '#F4E3CB', { outline: false }) // 주둥이
  P.ell([0, 0.49, 0.67], [0.04, 0.03, 0.022], '#E58A94', { small: true, outline: false }) // 분홍 코
  smile(P, { c: [0, 0.45, 0.62], r: [0.1, 0.075, 0.06] }, -0.5, 0.028)
  for (const s of [-1, 1]) {
    P.ell([s * 0.27, 0.47, 0.43], [0.065, 0.15, 0.085], '#E2BE98', { rot: [0, 0, s * 0.45] }) // 옆으로 처진 귀
    P.ell([s * 0.275, 0.47, 0.465], [0.036, 0.105, 0.03], '#F2B9B0', { rot: [0, 0, s * 0.45], small: true, outline: false }) // 귀 안쪽 분홍
    for (const z of [0.17, -0.2]) { // 굵고 짧은 다리 (몸에서 자연스럽게 이어짐, 따뜻한 갈색 발굽)
      P.limb([s * 0.19, 0.3, z], [s * 0.19, 0.09, z + 0.01], 0.115, '#EBDCC4', { w: 0.115 })
      P.ell([s * 0.19, 0.06, z + 0.025], [0.115, 0.065, 0.13], '#B98A66')
    }
  }
  eyes(P, H, { yaw: 0.5, pitch: 0.12, size: 0.062, cheek: '#F7A59B' })
  return P.build()
}

// 꼬마(쇠푸른)펭귄: 짙은 청회색 등 + 하얀 배·볼의 달걀형 곧은 몸 + 연한 회색 부리 + 지느러미 날개 + 분홍·주황 발
function buildPenguin() {
  const P = makeParts()
  const NAVY = '#37537F'
  const B = { c: [0, 0.4, 0], r: [0.27, 0.4, 0.24] }
  const H = { c: [0, 0.76, 0.03], r: [0.18, 0.17, 0.17] }
  P.ell(B.c, B.r, NAVY, { seg: [28, 22], tint: [
    { paint: blot(B, [{ yaw: 0, pitch: -0.05, a: 0.62, b: 1.1, soft: 0.45 }]), color: '#F5F7FA', k: 1 }, // 하얀 배
    { dir: [0, 1, -0.4], color: '#2D4670', a: 0.2, b: 1, k: 0.5 }, // 등은 더 짙게
  ] })
  P.ell(H.c, H.r, '#3A5784', { seg: [24, 18], tint: [
    { paint: blot(H, [{ yaw: 0, pitch: -0.5, a: 1.5, b: 0.62, soft: 0.5 }, { yaw: 0.55, pitch: -0.1, a: 0.4, b: 0.45, soft: 0.5 }, { yaw: -0.55, pitch: -0.1, a: 0.4, b: 0.45, soft: 0.5 }]), color: '#F5F7FA', k: 1 }, // 하얀 볼·턱
  ] })
  P.ell([0, 0.742, 0.225], [0.036, 0.028, 0.07], '#B7BDC6', { outline: false }) // 연한 회색 부리
  P.ell([0, 0.73, 0.255], [0.02, 0.014, 0.04], '#8E959F', { small: true, outline: false })
  for (const s of [-1, 1]) {
    P.arm([s * 0.2, 0.6, -0.01], [s * 0.325, 0.27, -0.02], 0.065, '#2F4A75', { rEnd: 0.04, nS: 1.5, bS: 0.5, bend: [s * 0.04, 0, 0], RAD: 10, M: 5 }) // 지느러미 날개
    P.ell([s * 0.1, 0.03, 0.12], [0.075, 0.03, 0.1], '#F2A08B') // 분홍·주황 발
    P.ell([s * 0.1, 0.028, 0.2], [0.05, 0.022, 0.04], '#EE8F72', { small: true, outline: false })
  }
  P.ell([0, 0.06, -0.22], [0.05, 0.04, 0.08], '#2D4670', { small: true }) // 짧은 꼬리
  eyes(P, H, { yaw: 0.5, pitch: 0.06, size: 0.04, white: true, cheek: '#F2A0A0' })
  return P.build()
}

// 투아타라 인형: 웅크려 앉은 통통한 몸 + 몸 둘레를 두 바퀴 말아 감은 꼬리 고리(높이·볼륨, 집게 걸기) + 올리브 회녹색 + 등을 따라 늘어선 작고 둥근 연노랑 볏(뾰족하지 않게) + 넓은 머리·크고 둥근 눈 + 둥근 발가락
function buildTuatara() {
  const P = makeParts()
  const OLIVE = '#86955E'
  const B = { c: [0, 0.34, -0.03], r: [0.26, 0.3, 0.3] }
  const N = { c: [0, 0.5, 0.15], r: [0.14, 0.15, 0.15] }
  const H = { c: [0, 0.64, 0.23], r: [0.19, 0.115, 0.17] }
  const S = { c: [0, 0.6, 0.38], r: [0.12, 0.075, 0.15] }
  P.ell(B.c, B.r, OLIVE, { seg: [26, 18], tint: [
    { dir: [0, -0.8, 0.5], color: '#CFD39A', a: 0.3, b: 0.95, k: 0.8 }, // 연한 배
    { paint: blot(B, [{ yaw: 0.9, pitch: 0.4, a: 0.3, b: 0.25 }, { yaw: -0.9, pitch: 0.2, a: 0.3, b: 0.25 }, { yaw: 2.6, pitch: 0.5, a: 0.3, b: 0.25 }, { yaw: -2.6, pitch: 0.1, a: 0.3, b: 0.3 }, { yaw: 3.14, pitch: 0.7, a: 0.35, b: 0.2 }, { yaw: 0.2, pitch: 0.75, a: 0.25, b: 0.2 }, { yaw: 1.7, pitch: 0.0, a: 0.3, b: 0.2 }, { yaw: -1.7, pitch: 0.5, a: 0.3, b: 0.2 }].map((b) => ({ ...b, soft: 0.7 }))), color: '#6A7945', k: 0.7 }, // 어두운 얼룩 (번짐)
  ] })
  P.ell(N.c, N.r, '#86955E', { small: false }) // 목
  P.ell(H.c, H.r, '#93A268', { seg: [24, 18], tint: [{ dir: [0, -0.6, 1], color: '#D6D9A4', a: 0.5, b: 1, k: 0.6 }] }) // 넓은 머리
  P.ell(S.c, S.r, '#9DAA70', { tint: [{ dir: [0, -0.6, 1], color: '#D6D9A4', a: 0.4, b: 1, k: 0.6 }] }) // 주둥이
  // 꼬리 고리: 아래 큰 고리(앞이 열림) + 위 작은 고리
  const RC = [0, 0.1, -0.03]
  P.arc(RC, 0.34, 0.1, Math.PI * 2 - 1.2, '#7C8B54', { rot: [Math.PI / 2, 0, 0], spin: Math.PI / 2 + 0.6 })
  for (const th of [Math.PI / 2 + 0.6, Math.PI / 2 - 0.6]) P.ell([RC[0] + 0.34 * Math.cos(th), RC[1], RC[2] + 0.34 * Math.sin(th)], [0.1, 0.1, 0.1], '#7C8B54', { outline: true })
  const U0 = Math.PI / 2 + 0.85, U1 = Math.PI / 2 - 0.85 + Math.PI * 2
  P.arc([0, 0.25, -0.03], 0.29, 0.075, U1 - U0, '#84935A', { rot: [Math.PI / 2, 0, 0], spin: U0 })
  for (const th of [U0, U1]) P.ell([0.29 * Math.cos(th), 0.25, -0.03 + 0.29 * Math.sin(th)], [0.075, 0.075, 0.075], '#84935A')
  // 작고 둥근 연노랑 볏: 머리 뒤에서 등 뒤쪽까지 (부드러운 혹 모양)
  const yTop = (z) => {
    let y = 0
    for (const E of [B, N, H]) { const q = 1 - ((z - E.c[2]) / E.r[2]) ** 2; if (q > 0) y = Math.max(y, E.c[1] + E.r[1] * Math.sqrt(q)) }
    return y
  }
  for (let k = 0; k < 7; k++) {
    const z = 0.12 - k * 0.06
    const y = yTop(z)
    P.ell([0, y + 0.005, z], [0.032, 0.04, 0.034], '#F0E3A0', { small: true })
  }
  for (const s of [-1, 1]) {
    P.arm([s * 0.19, 0.42, 0.1], [s * 0.26, 0.06, 0.27], 0.06, '#7C8B54', { rEnd: 0.05, bend: [s * 0.05, 0, 0.0], RAD: 10, M: 4 }) // 앞다리
    P.ell([s * 0.26, 0.045, 0.3], [0.07, 0.04, 0.08], '#7C8B54', { small: true })
    for (const k of [-1, 0, 1]) P.ell([s * 0.26 + k * 0.04, 0.035, 0.36], [0.022, 0.022, 0.03], '#E4DFB6', { small: true, outline: false }) // 둥근 발가락
    P.ell([s * 0.25, 0.2, -0.1], [0.09, 0.15, 0.15], '#7E8D56', { small: false }) // 뒷다리 허벅지
    P.ell([s * 0.27, 0.04, -0.04], [0.07, 0.035, 0.1], '#7C8B54', { small: true })
  }
  for (const s of [-1, 1]) { // 호박색 큰 눈 + 세로 눈동자
    P.face(H, s * 0.85, 0.5, [0.085, 0.085, 0.02], '#6B7344', { lift: 0 })
    P.face(H, s * 0.85, 0.5, [0.066, 0.068, 0.02], '#E0B84A', { lift: 0.02 })
    P.face(H, s * 0.85, 0.5, [0.03, 0.05, 0.02], '#1E1410', { lift: 0.04 })
    P.face(H, s * 0.85 - 0.07, 0.5 + 0.12, [0.02, 0.02, 0.012], '#FFFFFF', { lift: 0.06 })
  }
  for (const s of [-1, 1]) P.ell([s * 0.05, 0.64, 0.5], [0.014, 0.012, 0.012], '#4E5A32', { small: true, outline: false }) // 콧구멍
  return P.build()
}

// 카카포 인형: 앵무새! 통통한 이끼 연초록 몸에 노랑·진녹 얼룩 + 올빼미 같은 둥근 연한 얼굴판 + 굽은 큼직한 연한 부리 + 짧은 날개 + 뒤로 나온 짧은 꼬리깃 + 회청색 튼튼한 발
function buildKakapo() {
  const P = makeParts()
  const B = { c: [0, 0.4, 0], r: [0.34, 0.4, 0.32] }
  const H = { c: [0, 0.8, 0.07], r: [0.27, 0.22, 0.23] }
  const blots = (arr) => arr.map(([yaw, pitch, a, b, spin]) => ({ yaw, pitch, a: a * 0.7, b: b * 0.85, spin, soft: 1.0 }))
  P.ell(B.c, B.r, '#9DB85C', { seg: [30, 22], tint: [
    { dir: [0, -0.2, 1], color: '#DDE096', a: 0.45, b: 0.97, k: 0.85 }, // 연노랑 배
    { paint: blot(B, blots([[0.9, 0.4, 0.4, 0.22, 0.4], [-0.9, 0.2, 0.4, 0.2, -0.3], [2.6, 0.5, 0.45, 0.22, 0.5], [-2.5, 0.1, 0.4, 0.25, 0], [3.1, 0.75, 0.4, 0.2, 0], [1.7, -0.1, 0.35, 0.2, 0.3], [-1.7, 0.5, 0.35, 0.2, -0.4]])), color: '#4C5E2C', k: 0.8 }, // 진녹 얼룩
    { paint: blot(B, blots([[0.5, 0.0, 0.3, 0.16, 0.2], [-0.5, -0.1, 0.3, 0.16, -0.2], [2.0, 0.3, 0.35, 0.18, 0.4], [-2.1, 0.45, 0.35, 0.18, 0], [3.0, 0.0, 0.35, 0.2, 0.2], [0, 0.55, 0.3, 0.14, 0]])), color: '#EDDD6A', k: 0.8 }, // 노란 얼룩
  ] })
  P.ell(H.c, H.r, '#9DB85C', { seg: [30, 22], tint: [
    { paint: blot(H, [{ yaw: 0, pitch: -0.08, a: 1.05, b: 0.9, soft: 0.35 }]), color: '#E4E3A8', k: 0.95 }, // 올빼미 같은 둥근 연한 얼굴판
    { paint: blot(H, [{ yaw: 0, pitch: -0.08, a: 1.2, b: 1.05, soft: 0.15 }]), color: '#B5B56A', k: 0.5 }, // 얼굴판 테두리
    { paint: blot(H, [{ yaw: 2.9, pitch: 0.5, a: 0.5, b: 0.3, soft: 0.6 }, { yaw: -2.6, pitch: 0.3, a: 0.4, b: 0.3, soft: 0.6 }]), color: '#4F6230', k: 0.7 }, // 뒷머리 얼룩
    { paint: blot(H, [{ yaw: 0, pitch: 0.85, a: 1.2, b: 0.45, soft: 0.5 }]), color: '#7C9A42', k: 0.9 }, // 이끼색 정수리
  ] })
  // 굽은 큼직한 연한 부리: 윗부리(크고 둥글게) + 아래로 굽은 끝 + 작은 아랫부리 + 콧구멍
  P.arm([0, 0.75, 0.25], [0, 0.6, 0.4], 0.085, '#F2E9CC', { rEnd: 0.03, bend: [0, 0.09, 0.04], bulge: 0.03, bS: 1.35, RAD: 14, M: 8 }) // 위로 볼록하게 굽어 내려오는 윗부리
  P.ell([0, 0.64, 0.3], [0.05, 0.03, 0.06], '#E3D7B2', { small: true, outline: false }) // 아랫부리
  for (const s of [-1, 1]) P.ell([s * 0.035, 0.79, 0.31], [0.012, 0.012, 0.01], '#9A9078', { small: true, outline: false }) // 콧구멍
  for (const s of [-1, 1]) {
    P.arm([s * 0.27, 0.58, -0.01], [s * 0.31, 0.22, -0.1], 0.08, '#6E8C40', { rEnd: 0.055, bend: [s * 0.03, 0, -0.02], nS: 1.3, bS: 0.8, RAD: 10, M: 5 }) // 접은 짧은 날개
    P.ell([s * 0.13, 0.05, 0.18], [0.09, 0.04, 0.09], '#8497AC', { small: true }) // 회청색 튼튼한 발
    for (const k of [-1, 0, 1]) P.ell([s * 0.13 + k * 0.05, 0.035, 0.26], [0.028, 0.028, 0.045], '#8497AC', { small: true, outline: false }) // 둥근 발가락
  }
  P.limb([0, 0.22, -0.26], [0, 0.13, -0.38], 0.07, '#6A8A3E', { w: 0.1 }) // 뒤로 나온 짧은 꼬리깃
  P.ell([0, 0.11, -0.39], [0.07, 0.035, 0.06], '#52672F', { small: true, outline: false })
  eyes(P, H, { yaw: 0.5, pitch: 0.18, size: 0.048, cheek: '#F0A890' })
  return P.build()
}

// 키위새(보스): 몸을 모아 둥글게 — 보송한 갈색 달걀형 몸(앞으로 살짝 숙임) + 목에 이어지는 둥글고 큰 머리 + 짧고 살짝 휜 연분홍·상아색 부리(집게 걸기, 충돌 상자 유지) + 부리 뿌리 수염 + 작은 날개 + 굵고 통통한 다리·발 + 작은 눈·볼터치. 깃털 낱개·돌기 없이 부드러운 음영으로만
function buildKiwibird() {
  const P = makeParts()
  const B = { c: [0, 0.37, -0.03], r: [0.32, 0.36, 0.3] }
  const N = { c: [0, 0.55, 0.07], r: [0.2, 0.2, 0.2] }
  const H = { c: [0, 0.66, 0.13], r: [0.19, 0.17, 0.18] }
  const streak = (n, mul) => Array.from({ length: n }, (_, k) => ({ yaw: k * 2.4 + mul, pitch: Math.sin(k * 1.9 + mul) * 0.9, a: 0.55, b: 0.12, spin: 0.2 * Math.sin(k), soft: 0.8 }))
  P.ell(B.c, B.r, '#A07C52', { seg: [32, 24], tint: [
    { dir: [0, 1, -0.3], color: '#7E5C38', a: 0.3, b: 1, k: 0.65 }, // 등은 어둡게
    { dir: [0, -0.2, 1], color: '#CDAE86', a: 0.4, b: 0.97, k: 0.75 }, // 배는 밝게
    { paint: blot(B, streak(12, 0)), color: '#7A5A38', k: 0.35 }, // 부드러운 깃털 결 (번짐 무늬)
    { paint: blot(B, streak(10, 1.1)), color: '#C9A87E', k: 0.35 },
  ] })
  P.ell(N.c, N.r, '#A98560', { outline: false, seg: [20, 16], tint: [{ dir: [0, -0.3, 1], color: '#CDAE86', a: 0.4, b: 1, k: 0.6 }] }) // 목 (몸과 머리를 부드럽게 잇는다)
  P.ell(H.c, H.r, '#B08C62', { seg: [26, 20], tint: [{ dir: [0, 0.8, -0.3], color: '#8A6842', a: 0.3, b: 1, k: 0.55 }, { dir: [0, -0.3, 1], color: '#D4B68C', a: 0.4, b: 1, k: 0.7 }] }) // 크고 둥근 머리
  // 짧고 아래로 살짝 휜 연분홍·상아색 부리 (충돌 상자 y 0.62 z 0.32~0.45)
  P.arm([0, 0.67, 0.2], [0, 0.57, 0.45], 0.042, '#F4DCCB', { rEnd: 0.022, bend: [0, 0.05, 0.0], bulge: 0, RAD: 12, M: 7 })
  P.ell([0, 0.57, 0.455], [0.02, 0.02, 0.024], '#D9B09A', { small: true, outline: false }) // 부리 끝 (살짝 진하게)
  for (const s of [-1, 1]) {
    for (const k of [0, 1, 2]) P.limb([s * 0.05, 0.64 - k * 0.02, 0.28], [s * (0.12 + k * 0.025), 0.62 - k * 0.04, 0.31], 0.007, '#5E4630', { w: 0.007, small: true, outline: false }) // 부리 뿌리 수염
    P.arm([s * 0.28, 0.5, -0.02], [s * 0.32, 0.3, -0.07], 0.07, '#8E6C46', { rEnd: 0.05, bend: [s * 0.02, 0, 0.0], nS: 1.25, bS: 0.8, RAD: 10, M: 4 }) // 작은 날개 (몸에 붙음)
    P.limb([s * 0.14, 0.17, 0.08], [s * 0.14, 0.07, 0.11], 0.065, '#C9AE90', { w: 0.065 }) // 굵고 튼튼한 다리
    P.ell([s * 0.14, 0.05, 0.14], [0.085, 0.05, 0.1], '#C4A98A') // 통통한 발
    for (const k of [-1, 0, 1]) P.ell([s * 0.14 + k * 0.05, 0.04, 0.22], [0.03, 0.03, 0.045], '#B49A7C', { small: true, outline: false }) // 둥근 발가락
  }
  eyes(P, H, { yaw: 0.62, pitch: 0.14, size: 0.036, cheek: '#F0A890' })
  return P.build()
}

export const BUILDERS_NEWZEALAND = { kiwifruit: buildKiwifruit, sheep: buildSheep, penguin: buildPenguin, tuatara: buildTuatara, kakapo: buildKakapo, kiwibird: buildKiwibird }
