// 붐힐마을 코스튬 7종 (2026-12): 다오 헬멧 · 배찌 후드 · 물풍선 머리핀 · 붐힐 아케이드 점퍼 · 루찌 코인 목걸이 · 크아 블록 가방 · 물풍선 다발.
// 계약은 avatarItems_basic.js 와 같다: ITEM_VISUALS[id] = (av) => ({ covers, dispose, update? }). 텍스처 0장, 도형 조합만 쓴다.
import { itemKit } from './avatarItemKit.js?v=33'

const SIDES = [[1, 'L'], [-1, 'R']]
const TORSO = { c: [0, 0.62, 0], r: [0.265, 0.3, 0.245] }
const BLUE = '#2F7BFF'
const DEEP = '#1552C8'
const RED = '#FF4D5E'
const MINT = '#39E0C0'
const GOLD = '#FFD23F'
const NAVY = '#1B2A5A'
const WHITE = '#F7FBFF'

function mount(list, parent, obj) {
  parent.add(obj)
  list.push(obj)
  return obj
}
function result(list, covers) {
  return {
    covers,
    dispose() {
      for (const o of list) {
        o.removeFromParent()
        o.traverse((m) => m.isMesh && m.geometry?.dispose())
      }
    },
  }
}
// 모자: 머리 위 기준 좌표(+y 위, +z 앞). 다른 모자와 같은 위치·기울기
function hat(av, B, covers, pos = [0, 1.345, -0.04], tilt = 0) {
  const list = []
  mount(list, av.userData.parts.head, B.build({ position: pos, rotation: [-0.17 - tilt, 0, 0] }))
  return result(list, covers)
}

// ================= 모자 =================
function hatDaoHelmet(av) {
  const B = itemKit('bhdao')
  // 다오의 파란 헬멧: 둥근 돔 + 앞챙 + 정수리 물방울 단추 + 옆 통풍구
  B.dome([0, 0.02, 0], [0.42, 0.4, 0.42], BLUE, { cut: -0.16, seg: [20, 10] })
  B.bands([0, 0.02, 0], [0.42, 0.4, 0.42], [{ a: 0.5, b: 0.72, color: DEEP }], { seg: [20, 2], scale: 1.004 })
  B.ell([0, 0.06, 0.33], [0.24, 0.05, 0.17], WHITE, { rot: [0.12, 0, 0], seg: [14, 6] }) // 앞챙
  B.ell([0, 0.06, 0.33], [0.2, 0.028, 0.13], '#DCE8FA', { rot: [0.12, 0, 0], seg: [12, 5], outline: false })
  B.ell([0, 0.4, 0.02], [0.07, 0.075, 0.07], WHITE, { seg: [10, 7] }) // 정수리 단추
  B.ell([0, 0.47, 0.02], [0.035, 0.035, 0.035], '#BFE0FF', { seg: [8, 5], outline: false })
  for (const s of [-1, 1]) B.ell([s * 0.34, 0.16, 0.06], [0.055, 0.05, 0.09], GOLD, { seg: [8, 5] }) // 옆 통풍구
  return hat(av, B, ['hairCrown'], [0, 1.33, -0.03], 0.02)
}
function hatBazziHood(av) {
  const B = itemKit('bhbazzi')
  // 배찌의 빨간 후드: 살짝 흘러내린 둥근 덮개 + 위로 솟은 뿔 + 귀
  B.dome([0, 0.01, 0], [0.43, 0.4, 0.43], RED, { cut: -0.2, seg: [20, 10] })
  B.ell([0, 0.14, -0.16], [0.3, 0.18, 0.2], RED, { rot: [-0.35, 0, 0], seg: [14, 8] }) // 뒤로 흘러내린 천
  B.ell([0, 0.36, 0.02], [0.1, 0.16, 0.1], RED, { rot: [0.22, 0, 0], seg: [9, 6] }) // 뿔(둥근 끝)
  B.ell([0, 0.46, 0.06], [0.05, 0.05, 0.05], '#FF8A96', { seg: [7, 5], outline: false })
  for (const s of [-1, 1]) {
    B.ell([s * 0.4, 0.06, 0], [0.075, 0.12, 0.12], RED, { seg: [9, 6] })
    B.ell([s * 0.43, 0.06, 0.02], [0.035, 0.055, 0.055], WHITE, { seg: [6, 4], outline: false })
  }
  B.ell([0, 0.13, 0.38], [0.2, 0.05, 0.1], '#D83444', { rot: [0.1, 0, 0], seg: [12, 5] })
  return hat(av, B, ['hairCrown'], [0, 1.33, -0.03], 0.02)
}
function hatBalloonClip(av) {
  const B = itemKit('bhclip')
  // 물풍선 머리핀: 머리 옆에 콕 꽂힌 반투명 물풍선 + 꼭지 + 매듭 + 반짝이
  const px = 0.3
  const py = 0.2
  const pz = 0.1
  B.ell([px, py, pz], [0.16, 0.17, 0.16], BLUE, { seg: [14, 10] })
  B.ell([px - 0.05, py + 0.07, pz + 0.08], [0.05, 0.06, 0.03], WHITE, { seg: [7, 5], outline: false })
  B.ell([px, py + 0.17, pz], [0.035, 0.05, 0.035], DEEP, { seg: [6, 5] }) // 꼭지
  B.ell([px, py + 0.23, pz], [0.04, 0.03, 0.04], GOLD, { seg: [6, 5], outline: false }) // 매듭
  B.ell([px - 0.11, py - 0.01, pz - 0.02], [0.1, 0.03, 0.06], '#FFB3C8', { seg: [8, 4], outline: false }) // 집게
  B.ell([px - 0.02, py - 0.12, pz + 0.1], [0.02, 0.02, 0.02], WHITE, { seg: [5, 4], outline: false })
  return hat(av, B, ['hairCrown'], [0, 1.36, -0.04], 0)
}

// ================= 상의 =================
function topArcade(av) {
  const B = itemKit('bhjacket')
  const T = TORSO
  // 남색 아케이드 점퍼: 몸통 껍데기 + 민트 지퍼 줄 + 가슴의 물풍선 엠블럼 + 소매
  B.ell([T.c[0], T.c[1], T.c[2]], [T.r[0] * 1.09, T.r[1] * 1.06, T.r[2] * 1.09], NAVY, { seg: [18, 12] })
  B.ell([0, T.c[1] + 0.2, 0], [T.r[0] * 1.1, 0.05, T.r[2] * 1.1], MINT, { seg: [16, 4], outline: false }) // 어깨 민트 띠
  B.ell([0, T.c[1] - 0.24, 0], [T.r[0] * 1.06, 0.06, T.r[2] * 1.06], BLUE, { seg: [16, 4], outline: false }) // 밑단
  B.ell([0, T.c[1] + 0.02, T.r[2] * 1.02], [0.02, T.r[1] * 0.8, 0.02], MINT, { seg: [5, 4], outline: false }) // 지퍼
  // 가슴 엠블럼: 물풍선(파란 원) + 물방울
  B.ell([0, T.c[1] + 0.1, T.r[2] * 1.05], [0.1, 0.11, 0.02], BLUE, { seg: [12, 8], outline: false })
  B.ell([-0.03, T.c[1] + 0.13, T.r[2] * 1.07], [0.03, 0.035, 0.01], WHITE, { seg: [6, 4], outline: false })
  B.ell([0.05, T.c[1] - 0.02, T.r[2] * 1.05], [0.04, 0.05, 0.016], MINT, { seg: [8, 5], outline: false })
  // 소매
  const list = []
  mount(list, av.userData.parts.torso, B.build())
  for (const [s, side] of SIDES) {
    const B2 = itemKit(`bhslv${side}`)
    B2.ell([s * 0.03, -0.05, 0.01], [0.1, 0.12, 0.1], NAVY, { seg: [10, 7] })
    B2.limb([s * 0.03, -0.02, 0.01], [s * 0.04, -0.24, 0.025], 0.085, NAVY, { seg: [9, 5] })
    B2.torus([s * 0.04, -0.25, 0.025], 0.075, 0.02, MINT, { seg: [4, 10] })
    mount(list, av.userData.parts[`arm${side}`], B2.build())
  }
  return result(list, ['bottomTop'])
}

// ================= 액세서리 =================
function accLucciNecklace(av) {
  const B = itemKit('bhlucci')
  // 목에 건 루찌 코인 목걸이: 가는 사슬 + 반짝이는 금화(별 문양)
  B.torus([0, 0.98, 0.02], 0.15, 0.014, GOLD, { rot: [1.35, 0, 0], seg: [4, 16] })
  B.ell([0, 0.79, 0.24], [0.11, 0.12, 0.028], GOLD, { seg: [16, 10] })
  B.ell([0, 0.79, 0.245], [0.085, 0.095, 0.022], '#FFE885', { seg: [14, 9], outline: false })
  B.ell([0, 0.79, 0.268], [0.035, 0.038, 0.012], '#C99A1F', { seg: [8, 5], outline: false })
  const list = []
  mount(list, av.userData.parts.torso, B.build())
  return result(list, [])
}
function accBlockBag(av) {
  const B = itemKit('bhbag')
  // 크아 블록 가방: 파랑·빨강 블록 두 칸 + 흰 테두리 + 위 손잡이 + 어깨끈
  B.ell([0, 0.66, -0.32], [0.19, 0.14, 0.12], BLUE, { seg: [10, 7] })
  B.ell([0, 0.87, -0.32], [0.19, 0.12, 0.12], RED, { seg: [10, 7] })
  B.ell([0, 0.75, -0.33], [0.2, 0.02, 0.125], WHITE, { seg: [12, 3], outline: false })
  B.ell([0, 0.66, -0.33], [0.2, 0.02, 0.125], WHITE, { seg: [12, 3], outline: false })
  B.ell([0, 0.53, -0.33], [0.2, 0.02, 0.125], WHITE, { seg: [12, 3], outline: false })
  B.torus([0, 1.0, -0.32], 0.075, 0.022, '#2B1E4A', { seg: [4, 12] }) // 손잡이
  for (const s of [-1, 1]) B.limb([s * 0.16, 1.06, -0.2], [s * 0.15, 0.78, 0.02], 0.02, '#DCE8FA', { seg: [4, 4], outline: false }) // 어깨끈
  const list = []
  mount(list, av.userData.parts.torso, B.build())
  return result(list, [])
}
function accBalloonBunch(av) {
  const B = itemKit('bhbunch')
  // 등 뒤로 둥실 떠 있는 물풍선 다발 (크아 블루·레드·민트) + 매듭 실
  const spots = [[-0.34, 1.62, -0.42, BLUE], [0.02, 1.78, -0.5, RED], [0.34, 1.6, -0.42, MINT], [-0.12, 1.46, -0.58, GOLD]]
  for (const [x, y, z, c] of spots) {
    B.ell([x, y, z], [0.15, 0.17, 0.15], c, { seg: [12, 9] })
    B.ell([x - 0.05, y + 0.07, z + 0.08], [0.045, 0.055, 0.03], WHITE, { seg: [7, 5], outline: false })
    B.ell([x, y + 0.18, z], [0.03, 0.04, 0.03], c, { seg: [5, 4], outline: false })
    B.limb([0, 0.72, -0.32], [x, y - 0.18, z], 0.005, '#E6F2FF', { seg: [4, 3], outline: false })
  }
  B.ell([0, 0.72, -0.32], [0.03, 0.03, 0.03], GOLD, { seg: [6, 4], outline: false })
  const list = []
  mount(list, av.userData.parts.torso, B.build())
  return result(list, [])
}

export const ITEM_VISUALS = {
  hat_bh_daohelmet: hatDaoHelmet,
  hat_bh_bazzihood: hatBazziHood,
  hat_bh_balloon: hatBalloonClip,
  top_bh_arcade: topArcade,
  acc_bh_lucci: accLucciNecklace,
  acc_bh_blockbag: accBlockBag,
  acc_bh_balloonbunch: accBalloonBunch,
}
