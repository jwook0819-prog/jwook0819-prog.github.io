// 일본 상품 6종 그림 (코드 생성 툰 모델, partsKit 조립 도구). productVisual.js 가 BUILDERS 에 합친다.
// 원칙: 모든 부품은 본체와 맞닿거나 살짝 파묻힌다 (tools/check_visual_parts.mjs japan). 충돌체(products_japan.js)는 그대로.
import { makeParts, eyes, smile, hangLoop, blot } from './partsKit.js?v=39'

const DARK = '#2B1E4A'

// 모찌몽: 납작 둥근 하얀 떡, 머리에 벚꽃잎과 떡잎 새싹
function buildMochi() {
  const P = makeParts()
  const head = { c: [0, 0.28, 0], r: [0.36, 0.28, 0.33] }
  P.ell(head.c, head.r, '#FFFDF7')
  P.ell([-0.06, 0.56, -0.02], [0.1, 0.03, 0.07], '#FFB3C7', { rot: [0, 0.4, 0.2] }) // 벚꽃잎
  P.ell([0.1, 0.55, 0.06], [0.07, 0.025, 0.05], '#FFD0DC', { rot: [0, -0.5, -0.25], outline: false })
  // 새싹: 줄기 + 떡잎 두 장 (양쪽 잎 끝이 줄기 끝에 닿는다)
  P.limb([0.05, 0.54, -0.04], [0.05, 0.6, -0.04], 0.014, '#7CCB82', { outline: false })
  P.ell([0.0, 0.63, -0.04], [0.055, 0.025, 0.03], '#8FD694', { rot: [0, 0, -0.5] })
  P.ell([0.1, 0.63, -0.04], [0.055, 0.025, 0.03], '#8FD694', { rot: [0, 0, 0.5] })
  eyes(P, head, { yaw: 0.36, pitch: 0.05, size: 0.055 })
  smile(P, head, -0.25, 0.032, { color: '#7A3A4C' })
  return P.build()
}

// 달마 오뚝이: 빨간 달걀 몸통, 흰 얼굴판(굵은 눈썹·콧수염, 한쪽 눈만 칠함), 금색 복 도장 배
function buildDaruma() {
  const P = makeParts()
  const RED = '#D8343F'
  const GOLD = '#FFC93C'
  const B = { c: [0, 0.47, 0], r: [0.37, 0.46, 0.34] }
  const M = { c: [0, 0.64, 0.25], r: [0.24, 0.22, 0.09] } // 얼굴판 자리 (판은 만들지 않고 몸 표면에 칠한다: 옆에서 봐도 튀어나오지 않음)
  // 얼굴판(크림)과 몸 옆 금색 물결 무늬(소매)는 몸 정점 색으로 칠한다
  P.ell(B.c, B.r, RED, { seg: [28, 24], tint: [{ paint: blot(B, [{ yaw: 0, pitch: 0.38, a: 0.66, b: 0.5, soft: 0.22 }]), color: '#FFF6E5', k: 1 }, { paint: blot(B, [-1, 1].map((s) => ({ yaw: s * 1.15, pitch: 0.0, a: 0.3, b: 0.09, spin: s * 0.7, soft: 0.55 }))), color: GOLD, k: 1 }] })
  // 배의 금 원판 + 붉은 복 획
  P.face(B, 0, -0.5, [0.12, 0.14, 0.03], GOLD, { lift: -0.02 })
  P.face(B, 0, -0.5, [0.085, 0.1, 0.03], RED, { lift: -0.005 })
  P.face(B, 0, -0.5, [0.013, 0.07, 0.03], GOLD, { lift: 0.01 })
  P.face(B, 0, -0.44, [0.045, 0.012, 0.03], GOLD, { lift: 0.01 })
  P.face(B, 0, -0.58, [0.045, 0.012, 0.03], GOLD, { lift: 0.01 })
  // 얼굴판 표면 위(판 중심 기준 x, y)에 납작한 타원을 정면 방향으로 붙인다. up 이 클수록 앞쪽 층 (z-fighting 방지)
  const onPlate = (x, y, r, color, up, rotZ = 0) => {
    const kb = Math.max(0, 1 - (x / B.r[0]) ** 2 - ((M.c[1] + y - B.c[1]) / B.r[1]) ** 2) // 몸 표면 높이 (얼굴판을 칠로 바꿨으니 몸 표면 기준)
    const z = B.c[2] + B.r[2] * Math.sqrt(kb) + up
    P.ell([x, M.c[1] + y, z], [r[0], r[1], 0.012], color, { rot: [0, 0, rotZ], outline: false })
  }
  for (const s of [-1, 1]) {
    // 눈: 테두리 → 흰자 → 가운데 눈동자(정면) → 반짝 점, 좌우 대칭
    onPlate(s * 0.085, 0.025, [0.058, 0.052], DARK, 0.004)
    onPlate(s * 0.085, 0.025, [0.049, 0.043], '#FFFFFF', 0.010)
    onPlate(s * 0.085, 0.025, [0.027, 0.03], DARK, 0.016)
    onPlate(s * 0.085 - 0.009, 0.036, [0.008, 0.008], '#FFFFFF', 0.022)
    // 굵은 눈썹: 눈 위, 바깥쪽이 살짝 올라간 곡선
    onPlate(s * 0.095, 0.108, [0.068, 0.019], DARK, 0.008, s * 0.28)
    onPlate(s * 0.05, 0.1, [0.014, 0.012], DARK, 0.008) // 눈썹 안쪽 끝 둥글림
    // 콧수염: 아래쪽, 바깥 끝이 처짐
    onPlate(s * 0.052, -0.068, [0.058, 0.02], DARK, 0.008, s * -0.35)
    onPlate(s * 0.15, -0.025, [0.03, 0.02], '#FF9FB0', 0.004) // 볼
  }
  onPlate(0, -0.018, [0.026, 0.018], '#E88A8A', 0.010) // 코
  smile(P, B, 0.093, 0.028, { color: '#7A2A3A' })
  return P.build()
}

// 여우 코코: 주황 여우, 끝이 검은 뾰족 귀, 흰 볼·가슴, 풍성한 꼬리(끝 흰색), 빨간 목도리
function buildFox() {
  const P = makeParts()
  const FUR = '#F28A3C'
  const CREAM = '#FFF3E0'
  const head = { c: [0, 0.76, 0], r: [0.29, 0.25, 0.27] }
  P.ell([0, 0.3, 0], [0.3, 0.3, 0.28], FUR, { tint: [{ dir: [0, -0.1, 1], color: CREAM, a: 0.6, b: 0.97, k: 0.85 }] }) // 몸통 (가슴·배로 크림색이 번짐)
  P.ell(head.c, head.r, FUR, { seg: [36, 24], tint: [{ paint: blot(head, [-1, 1].map((s) => ({ yaw: s * 0.95, pitch: -0.15, a: 0.34, b: 0.22, spin: s * 0.3, soft: 0.3 }))), color: CREAM, k: 1 }] }) // 머리 (흰 볼 털은 정점 색으로 칠함: 얼굴 곡면에 붙는다)
  for (const s of [-1, 1]) {
    P.coneBT([s * 0.15, 0.95, 0], [s * 0.19, 1.2, 0], 0.09, FUR) // 뾰족한 귀 (충돌체 캡슐 자리)
    P.coneBT([s * 0.155, 0.97, 0.03], [s * 0.18, 1.14, 0.03], 0.05, '#FFB3C7', { outline: false })
    P.coneBT([s * 0.178, 1.1, 0], [s * 0.19, 1.215, 0], 0.046, '#3A2A2A', { outline: false }) // 귀 끝 검정
    P.arm([s * 0.17, 0.5, 0.02], [s * 0.3, 0.27, 0.13], 0.075, FUR, { rEnd: 0.064, bend: [s * 0.03, 0.0, 0.045] }) // 팔 (몸 곡면을 따라 앞으로 휘는 통통한 팔)
    P.ell([s * 0.15, 0.07, 0.18], [0.1, 0.07, 0.14], '#6B3B24') // 발(검은 양말)
  }
  P.ell([0, 0.32, -0.36], [0.155, 0.155, 0.21], FUR, { rot: [0.45, 0, 0] }) // 복슬 꼬리(뒤로 갈수록 위로 말림)
  P.ell([0, 0.375, -0.49], [0.105, 0.105, 0.1], '#FFFFFF') // 꼬리 끝 흰색
  P.ell([0, 0.695, 0.235], [0.115, 0.08, 0.095], CREAM, { outline: false }) // 흰 주둥이 (앞으로 돌출)
  P.ell([0, 0.735, 0.318], [0.034, 0.025, 0.02], DARK, { outline: false, fur: false }) // 코
  // 목도리: 목을 감싼 띠 + 매듭 + 늘어진 끝
  P.arc([0, 0.545, 0.0], 0.17, 0.045, Math.PI * 2, '#E23B4E', { rot: [Math.PI / 2, 0, 0], fur: false })
  P.ell([0.1, 0.52, 0.15], [0.05, 0.05, 0.045], '#C42A44', { small: true, fur: false })
  P.limb([0.1, 0.53, 0.15], [0.14, 0.38, 0.25], 0.035, '#E23B4E', { w: 0.05, fur: false })
  eyes(P, head, { yaw: 0.4, pitch: 0.1, size: 0.05 })
  return P.build()
}

// 너구리 폰타: 갈색 배불뚝이(크림 배), 눈가 검은 마스크, 둥근 귀, 줄무늬 꼬리, 머리 위 초록 나뭇잎
function buildTanuki() {
  const P = makeParts()
  const FUR = '#9A7452'
  const CREAM = '#F4E3C3'
  const DK = '#4A3526'
  const head = { c: [0, 0.86, 0], r: [0.28, 0.25, 0.26] }
  P.ell([0, 0.38, 0], [0.4, 0.38, 0.36], FUR, { tint: [{ dir: [0, -0.1, 1], color: CREAM, a: 0.6, b: 0.97, k: 0.9 }] }) // 몸통 (볼록한 배로 크림색이 번짐)
  P.ell(head.c, head.r, FUR, { seg: [32, 22], tint: [{ paint: blot(head, [-1, 1].map((s) => ({ yaw: s * 0.4, pitch: 0.04, a: 0.36, b: 0.3, spin: s * 0.5, soft: 0.4 }))), color: DK, k: 1 }] }) // 머리 (눈가 검은 마스크는 정점 색으로 칠함: 얼굴 곡면에 붙는다)
  for (const s of [-1, 1]) {
    P.ell([s * 0.2, 1.06, -0.02], [0.08, 0.08, 0.06], DK) // 둥근 귀
    P.arm([s * 0.22, 0.58, 0.02], [s * 0.37, 0.3, 0.14], 0.092, FUR, { rEnd: 0.078, bend: [s * 0.04, 0.0, 0.05] }) // 팔
    P.ell([s * 0.18, 0.08, 0.2], [0.11, 0.08, 0.14], DK)
  }
  // 줄무늬 꼬리 (뒤로 짧고 통통)
  P.ell([0, 0.3, -0.34], [0.1, 0.1, 0.11], FUR)
  P.arc([0, 0.3, -0.36], 0.097, 0.022, Math.PI * 2, DK, { deco: true })
  P.arc([0, 0.3, -0.42], 0.07, 0.02, Math.PI * 2, DK, { deco: true })
  P.ell([0, 0.3, -0.43], [0.05, 0.05, 0.04], DK)
  P.ell([0, 0.795, 0.235], [0.105, 0.078, 0.085], CREAM, { outline: false })
  P.ell([0, 0.838, 0.3], [0.036, 0.027, 0.02], DARK, { outline: false, fur: false })
  // 나뭇잎: 줄기 + 잎 (충돌체 자리)
  P.limb([0, 1.08, 0], [0, 1.12, 0], 0.02, '#4FAF55', { outline: false, fur: false })
  P.ell([0, 1.13, 0], [0.1, 0.025, 0.13], '#6CCB6F', { rot: [0.2, 0, 0.3], fur: false })
  P.ell([0, 1.145, 0], [0.012, 0.012, 0.11], '#4FAF55', { rot: [0.2, 0, 0.3], outline: false, fur: false }) // 잎맥
  eyes(P, head, { yaw: 0.4, pitch: 0.1, size: 0.045, white: true, base: 0.03 })
  P.arc([0, 0.772, 0.303], 0.03, 0.0075, Math.PI, '#5A3A2A', { spin: Math.PI, rot: [-0.15, 0, 0], deco: true }) // 웃는 입 (주둥이 위)
  return P.build()
}

// 코이 잉어: 누워 있는 하얀 잉어, 주홍 무늬·정수리 점, 갈라진 꼬리지느러미·가슴지느러미·등지느러미·수염 (앞 = +z)
function buildKoi() {
  const P = makeParts()
  const ORANGE = '#FF7A3C'
  const FIN = '#FF9A5C'
  const H = { c: [0, 0.3, 0.12], r: [0.29, 0.28, 0.29] }
  const B = { c: [0, 0.29, -0.1], r: [0.27, 0.26, 0.29] }
  // 주홍 무늬: 정수리 점 + 등 큰 얼룩 + 옆 얼룩은 몸 정점 색으로 칠한다 (판 부품 없음: 몸 곡면에 정확히 붙는다)
  P.ell(H.c, H.r, '#FFFFFF', { seg: [28, 20], tint: [{ paint: blot(H, [{ yaw: 0, pitch: 0.95, a: 0.4, b: 0.4, soft: 0.25 }]), color: '#E8362E', k: 1 }] })
  P.ell(B.c, B.r, '#FFFFFF', { seg: [28, 20], tint: [{ paint: blot(B, [{ yaw: 0.1, pitch: 0.8, a: 0.85, b: 0.62, spin: 0.3, soft: 0.28 }, { yaw: -0.7, pitch: 0.55, a: 0.5, b: 0.42, spin: -0.4, soft: 0.28 }, { yaw: 0.85, pitch: 0.35, a: 0.45, b: 0.36, spin: 0.4, soft: 0.28 }]), color: ORANGE, k: 1 }] })
  // 꼬리지느러미: 줄기 + 위·아래로 갈라진 두 갈래 (몸 뒤끝 z -0.39 에 박힘)
  P.ell([0, 0.3, -0.39], [0.035, 0.07, 0.07], FIN)
  P.ell([0, 0.4, -0.42], [0.03, 0.11, 0.08], ORANGE, { rot: [0.35, 0, 0] })
  P.ell([0, 0.2, -0.42], [0.03, 0.11, 0.08], ORANGE, { rot: [-0.35, 0, 0] })
  P.ell([0, 0.62, -0.05], [0.025, 0.1, 0.1], ORANGE, { rot: [-0.3, 0, 0] }) // 등지느러미 (충돌체 캡슐 자리)
  for (const s of [-1, 1]) {
    P.ell([s * 0.29, 0.2, -0.02], [0.05, 0.1, 0.13], FIN, { rot: [0, 0, s * 0.5] }) // 가슴지느러미
    P.limb([s * 0.05, 0.2, 0.39], [s * 0.12, 0.16, 0.46], 0.012, '#FFB070', { outline: false }) // 수염
  }
  P.ell([0, 0.2, 0.39], [0.06, 0.035, 0.03], '#FF9FB0', { outline: false }) // 입
  eyes(P, H, { yaw: 0.6, pitch: 0.12, size: 0.05, white: true, cheek: null })
  return P.build()
}

// 황금 복냥이 대장: 금빛 마네키네코, 번쩍 든 오른손(발바닥), 코반 금화를 안은 왼손, 빨간 목줄과 방울, 위 끈 고리
function buildNeko() {
  const P = makeParts({ hi: false }) // 삼각형이 이미 많아 구 분할 상향 제외
  const GOLD = '#FFD04A'
  const CREAM = '#FFF6DC'
  const RED = '#E23B4E'
  const PINK = '#FFB3C7'
  const head = { c: [0, 0.84, 0], r: [0.33, 0.29, 0.3] }
  P.ell([0, 0.33, 0], [0.34, 0.33, 0.31], GOLD, { tint: [{ dir: [0, -0.1, 1], color: CREAM, a: 0.6, b: 0.97, k: 0.8 }] })
  P.ell(head.c, head.r, GOLD)
  for (const s of [-1, 1]) {
    P.coneBT([s * 0.18, 1.04, 0], [s * 0.25, 1.22, 0], 0.1, GOLD) // 뾰족한 귀 (바깥으로 살짝 기운다)
    P.coneBT([s * 0.185, 1.06, 0.035], [s * 0.235, 1.17, 0.035], 0.055, PINK, { outline: false })
    P.ell([s * 0.17, 0.06, 0.2], [0.1, 0.07, 0.13], CREAM)
    for (const k of [0, 1]) P.limb([s * 0.17, 0.78 + k * 0.05, 0.23], [s * 0.34, 0.8 + k * 0.07, 0.25], 0.007, '#FFF8E6', { outline: false }) // 수염
  }
  // 오른손: 어깨에서 위로 번쩍 들어 올린 팔 + 발바닥 (충돌 캡슐 x 0.27, y 0.83~1.17)
  P.arm([0.24, 0.5, 0.08], [0.29, 0.98, 0.1], 0.085, GOLD, { rEnd: 0.075, bend: [0.03, 0, 0.02] })
  P.ell([0.29, 1.05, 0.1], [0.085, 0.08, 0.075], CREAM)
  P.ell([0.29, 1.05, 0.165], [0.05, 0.045, 0.02], PINK, { outline: false })
  for (const x of [-0.035, 0, 0.035]) P.ell([0.29 + x, 1.1, 0.172], [0.014, 0.014, 0.012], PINK, { outline: false, small: true })
  // 왼손: 코반 금화를 배 앞에서 안음
  P.arm([-0.25, 0.5, 0.08], [-0.13, 0.31, 0.27], 0.07, GOLD, { rEnd: 0.062, bend: [-0.03, -0.02, 0.03] })
  P.ell([-0.12, 0.3, 0.29], [0.06, 0.055, 0.05], CREAM)
  P.ell([0, 0.28, 0.285], [0.1, 0.13, 0.04], '#FFE58A', { outline: false }) // 코반(타원 금화)
  P.ell([0, 0.28, 0.315], [0.075, 0.105, 0.02], '#FFD04A', { outline: false })
  P.face({ c: [0, 0.28, 0.285], r: [0.1, 0.13, 0.04] }, 0, 0.1, [0.045, 0.012, 0.02], RED, { lift: 0.1 })
  P.face({ c: [0, 0.28, 0.285], r: [0.1, 0.13, 0.04] }, 0, -0.15, [0.045, 0.012, 0.02], RED, { lift: 0.1 })
  P.ell([0, 0.2, -0.32], [0.08, 0.08, 0.12], GOLD, { rot: [-0.4, 0, 0] }) // 꼬리
  P.arc([0, 0.585, 0], 0.2, 0.04, Math.PI * 2, RED, { rot: [Math.PI / 2, 0, 0], fur: false }) // 목줄
  P.ell([0, 0.52, 0.2], [0.055, 0.055, 0.05], '#FFC93C', { fur: false }) // 방울
  P.ell([0, 0.505, 0.248], [0.03, 0.008, 0.008], '#B8860B', { outline: false, small: true }) // 방울 틈
  P.ell([0, 0.8, 0.28], [0.036, 0.026, 0.02], '#FF7FA6', { outline: false, fur: false }) // 코
  eyes(P, head, { yaw: 0.42, pitch: 0.12, size: 0.055, white: true })
  smile(P, head, -0.25, 0.03, { color: '#7A3A2A' })
  return P.build()
}

export const BUILDERS_JAPAN = { mochi: buildMochi, daruma: buildDaruma, fox: buildFox, tanuki: buildTanuki, koi: buildKoi, neko: buildNeko }
