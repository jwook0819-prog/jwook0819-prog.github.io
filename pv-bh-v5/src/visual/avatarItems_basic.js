// 캐릭터 아이템 1차 15개 (M7): 무료 기본 5 + 일반 8 + 인형 2. 아이템 id 는 avatar/avatarData.js 의 CATALOG 와 같다.
// 계약: ITEM_VISUALS[id] = (av, helpers) => ({ covers: [...COVERABLE 이름], dispose })  — av = buildAvatar 결과.
//   함수는 av.userData.parts 의 그룹(head/torso/armL/armR/legL/legR/faceFront)에 메시를 붙이고, 가릴 부위 이름을 covers 로 돌려준다(속옷은 상의·하의가, 맨발은 신발이 가림).
//   머리형(av.userData.hair)에 따라 가릴 머리카락을 달리한다(모자가 양갈래·똥머리·곱슬·뾰족 머리를 뚫지 않도록).
// 도구: avatarItemKit.js (타원체·모자 껍데기·띠·무늬). 재질은 몸과 같은 공용 재질.
import * as THREE from 'three'
import { itemKit, SHAPES, ellZ, triCount } from './avatarItemKit.js?v=16'

// ---------- 공용 ----------
const SIDES = [[1, 'L'], [-1, 'R']] // [x 부호, 왼/오른]
const TORSO_SHELL = { c: [0, 0.62, 0], r: [0.28, 0.318, 0.262] } // 몸통(r 0.265,0.3,0.245)보다 살짝 큰 옷 껍데기
const WAIST = { c: [0, 0.405, 0], r: [0.25, 0.14, 0.23] }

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
// 아이템 y 높이 → 타원체 위에서 아래로의 비율(0~1) (띠 만들기용)
const fy = (E, y) => Math.acos(Math.max(-1, Math.min(1, (y - E.c[1]) / E.r[1]))) / Math.PI
// 가로 줄무늬 [[y0,y1],...] 를 띠로 (위쪽 y0 > 아래쪽 y1)
const stripes = (E, ranges, color) => ranges.map(([y0, y1]) => ({ a: fy(E, y0), b: fy(E, y1), color }))

// 손 흔들 때 같이 움직이도록 소매는 팔 그룹의 자식. 소매 막대 끝점 = 어깨에서 팔 방향으로 t 만큼
const armPt = (s, t) => [s * 0.03 * t, -0.27 * t, 0.025 * t]
function sleeves(av, list, { t, r, color, cuff = null, cuffR = 0.085 }) {
  for (const [s, side] of SIDES) {
    const B = itemKit(`sleeve${side}`)
    B.limb([0, 0.045, -0.003], armPt(s, t), r, color, { seg: [9, 5] })
    if (cuff) {
      const d = new THREE.Vector3(...armPt(s, 1)).normalize()
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d)
      B.torus(armPt(s, t - 0.02), cuffR, 0.02, cuff, { quat: q, seg: [4, 10] })
    }
    mount(list, av.userData.parts[`arm${side}`], B.build())
  }
}

// 모자가 가릴 머리카락: 정수리는 항상, 앞머리 조각이 모자 껍데기를 뚫고 나오는 머리형(짧은·곱슬·뾰족·양갈래·똥머리)은 앞머리도 가린다.
// 바가지·단발·긴 생머리의 앞머리는 모자 아래에 자연스럽게 남는다.
const POKY_FRINGE = new Set(['hair_m1', 'hair_m3', 'hair_m4', 'hair_f2', 'hair_f4'])
const hatCovers = (av, extra = []) => ['hairCrown', ...(POKY_FRINGE.has(av.userData.hair) ? ['hairFringe'] : []), ...extra]

// ---------- 모자 ----------
// 모자는 머리(head) 그룹에 붙인다. 좌표는 모자 껍데기 중심 기준으로 만들고 position/rotation 으로 얹는다.
function hatCap(av) {
  const list = []
  const B = itemKit('cap')
  const BLUE = '#4A86F0', DARK = '#2F67D0'
  B.dome([0, 0, 0], [0.415, 0.37, 0.425], BLUE, { cut: 0.2, seg: [16, 9] })
  B.ell([0, 0.375, 0.0], [0.045, 0.032, 0.045], DARK, { seg: [8, 5] }) // 꼭지 단추
  // 앞 패널의 하얀 별 배지
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.5)
  B.ell([0, 0.17, 0.39], [0.075, 0.075, 0.018], '#FFFFFF', { quat: q, seg: [8, 5], outline: false })
  B.ell([0, 0.178, 0.403], [0.04, 0.04, 0.012], '#FFC73A', { quat: q, seg: [8, 5], outline: false })
  // 챙 (앞으로 살짝 내려간 납작한 반달)
  B.ell([0, -0.06, 0.43], [0.235, 0.03, 0.2], DARK, { rot: [0.18, 0, 0], seg: [12, 6] })
  mount(list, av.userData.parts.head, B.build({ position: [0, 1.32, -0.04], rotation: [-0.26, 0, 0] }))
  return result(list, hatCovers(av))
}

function hatBeanie(av) {
  const list = []
  const B = itemKit('beanie')
  const Y1 = '#FFD84A', Y2 = '#FFC21F', CUFF = '#FFE27A'
  B.dome([0, 0, 0], [0.425, 0.4, 0.43], Y1, { cut: 0.17, seg: [16, 9] })
  // 털실 세로 골
  const ribs = []
  for (let i = -2; i <= 2; i++) ribs.push({ a: i * 0.55 - 0.06, b: i * 0.55 + 0.06, color: Y2, ta: 0.02, tb: 0.5 })
  B.vbands([0, 0, 0], [0.425, 0.4, 0.43], ribs, { scale: 1.006, seg: [2, 5] })
  B.torus([0, -0.052, 0], 0.405, 0.062, CUFF, { scale: [1.04, 1.04, 1.04], seg: [5, 16] })
  B.ell([0, 0.41, 0], [0.1, 0.095, 0.1], '#FFF6D0', { seg: [8, 6] }) // 방울
  mount(list, av.userData.parts.head, B.build({ position: [0, 1.31, -0.04], rotation: [-0.17, 0, 0] }))
  return result(list, hatCovers(av))
}

// 크리스마스 이벤트 선물: 산타 모자. 빨간 챙 없는 모자(위로 솟았다 뒤로 휘어 내려옴) + 두툼한 흰 털 띠 + 끝에 흰 방울
// (참고: 일반 산타 모자 — 머리를 감싸는 털 띠, 위로 올라가 한쪽으로 늘어지는 원뿔, 끝의 방울)
function hatSanta(av) {
  const list = []
  const B = itemKit('santa')
  const R1 = '#E8303F', R2 = '#C42434', FUR = '#FFFFFF'
  B.dome([0, 0, 0], [0.43, 0.5, 0.44], R1, { cut: 0.17, seg: [16, 10] })
  B.vbands([0, 0, 0], [0.43, 0.5, 0.44], [{ a: -0.85, b: -0.7, color: R2, ta: 0.05, tb: 0.6 }, { a: 0.7, b: 0.85, color: R2, ta: 0.05, tb: 0.6 }], { scale: 1.006, seg: [2, 5] })
  // 두툼한 털 띠: 굵은 고리 + 앞쪽 보풀 덩어리 3개
  B.torus([0, -0.05, 0], 0.415, 0.095, FUR, { scale: [1.03, 1.0, 1.05], seg: [7, 20] })
  for (const [x, z] of [[-0.2, 0.37], [0, 0.42], [0.2, 0.37]]) B.ell([x, -0.04, z], [0.085, 0.075, 0.075], FUR, { seg: [7, 5] })
  // 위로 솟았다 뒤로 휘어 내려오는 끝(점점 가늘어지는 타원체 사슬, 2차 곡선)
  const P0 = [0.0, 0.3, -0.02], P1 = [0.06, 0.92, 0.02], P2 = [0.4, 0.2, 0.06]
  const N = 8
  for (let k = 0; k < N; k++) {
    const t = k / (N - 1), u = 1 - t
    const x = u * u * P0[0] + 2 * u * t * P1[0] + t * t * P2[0]
    const y = u * u * P0[1] + 2 * u * t * P1[1] + t * t * P2[1]
    const z = u * u * P0[2] + 2 * u * t * P1[2] + t * t * P2[2]
    const r = 0.2 - 0.115 * t
    B.ell([x, y, z], [r, r * 0.95, r], k % 2 ? R1 : R1, { seg: [9, 6] })
  }
  B.ell([P2[0] + 0.02, P2[1] - 0.13, P2[2]], [0.125, 0.125, 0.125], FUR, { seg: [9, 7] }) // 방울
  mount(list, av.userData.parts.head, B.build({ position: [0, 1.31, -0.04], rotation: [-0.17, 0, 0] }))
  return result(list, hatCovers(av))
}

// 산타 옷: 빨간 윗옷(흰 털 단·가운데 단추 줄·검은 허리띠+금 버클·흰 소매 끝) / 빨간 바지(흰 밑단)
const SANTA_R = '#D62839', SANTA_FUR = '#FFFFFF'
function topSanta(av) {
  const list = []
  const B = itemKit('santacoat')
  shell(B, SANTA_R)
  B.bands(TORSO_SHELL.c, TORSO_SHELL.r, [{ a: fy(TORSO_SHELL, 0.375), b: 1, color: SANTA_FUR }], { seg: [14, 2], scale: 1.006 }) // 아랫단 털
  B.bands(TORSO_SHELL.c, TORSO_SHELL.r, stripes(TORSO_SHELL, [[0.54, 0.47]], '#2A2330'), { seg: [14, 1], scale: 1.008 }) // 허리띠
  B.decal(TORSO_SHELL, SHAPES.roundRect(0.05, 0.04), '#FFD23C', { at: [0, 0.505], lift: 0.012, rings: 1 }) // 버클
  B.decal(TORSO_SHELL, SHAPES.roundRect(0.022, 0.09), SANTA_FUR, { at: [0, 0.69], lift: 0.008, rings: 1 }) // 가운데 털 줄
  B.decal(TORSO_SHELL, SHAPES.roundRect(0.022, 0.07), SANTA_FUR, { at: [0, 0.39], lift: 0.008, rings: 1 })
  mount(list, av.userData.parts.torso, B.build())
  sleeves(av, list, { t: 0.88, r: 0.095, color: SANTA_R, cuff: SANTA_FUR, cuffR: 0.1 })
  return result(list, ['underTop'])
}
function bottomSanta(av) {
  const list = []
  const B = itemKit('santapants')
  B.ell(WAIST.c, WAIST.r, SANTA_R, { seg: [10, 6] })
  B.bands(WAIST.c, WAIST.r, [{ a: 0, b: fy(WAIST, 0.47), color: '#2A2330' }], { seg: [10, 2], scale: 1.004 }) // 허리띠
  mount(list, av.userData.parts.torso, B.build())
  for (const [s, side] of SIDES) {
    const L = itemKit(`santaLeg${side}`)
    legLimb(L, [0, 0, 0], [0, -0.2, 0.005], 0.118, SANTA_R)
    L.torus([0, -0.2, 0.006], 0.1, 0.034, SANTA_FUR, { seg: [4, 14] }) // 흰 털 밑단
    mount(list, av.userData.parts[`leg${side}`], L.build())
  }
  return result(list, ['underBottom'])
}

function hatStraw(av) {
  const list = []
  const B = itemKit('straw')
  const S1 = '#F0CF7A', S2 = '#E2B955'
  B.dome([0, 0, 0], [0.41, 0.4, 0.41], S1, { cut: 0.08, seg: [16, 9] })
  B.ell([0, -0.03, 0], [0.6, 0.06, 0.6], S2, { seg: [16, 5] }) // 넓은 챙
  B.torus([0, 0.03, 0], 0.405, 0.05, '#E5483F', { seg: [4, 16] }) // 빨간 띠
  B.ell([0.39, 0.04, 0.12], [0.075, 0.065, 0.05], '#FFFFFF', { rot: [0, 0.3, 0], seg: [6, 4], outline: false }) // 작은 꽃
  B.ell([0.403, 0.04, 0.12], [0.03, 0.03, 0.02], '#FFC73A', { rot: [0, 0.3, 0], seg: [6, 4], outline: false })
  // 양갈래 묶음이 챙을 뚫지 않게 챙을 조금 더 올린다
  mount(list, av.userData.parts.head, B.build({ position: [0, av.userData.hair === 'hair_f2' ? 1.5 : 1.37, -0.02] }))
  return result(list, hatCovers(av))
}

function hatMongle(av) {
  const list = []
  const B = itemKit('mongle_hat')
  const FUR = '#FFE6BF', PINK = '#FF9FBF'
  B.dome([0, 0, 0], [0.415, 0.38, 0.42], FUR, { cut: 0.17, seg: [16, 9] })
  B.torus([0, -0.05, 0], 0.395, 0.05, '#F7A9C0', { scale: [1.03, 1, 1.03], seg: [4, 16] }) // 분홍 띠
  for (const s of [-1, 1]) {
    B.ell([s * 0.27, 0.34, -0.01], [0.13, 0.125, 0.085], FUR, { rot: [0, 0, -s * 0.3], seg: [8, 6] }) // 둥근 곰 귀
    B.ell([s * 0.275, 0.335, 0.05], [0.075, 0.07, 0.03], PINK, { rot: [0, 0, -s * 0.3], seg: [6, 4], outline: false })
  }
  // 이마 위 작은 분홍 하트
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.55)
  B.decal({ c: [0, 0, 0], r: [0.415, 0.38, 0.42] }, SHAPES.heart(0.05), '#FF7FA6', { at: [0, 0.2], lift: 0.006, rings: 1 })
  void q
  mount(list, av.userData.parts.head, B.build({ position: [0, 1.31, -0.04], rotation: [-0.2, 0, 0] }))
  return result(list, hatCovers(av))
}

// ---------- 상의 ----------
function shell(B, color, seg = [12, 7]) {
  B.ell(TORSO_SHELL.c, TORSO_SHELL.r, color, { seg })
}

function topTee(av) {
  const list = []
  const B = itemKit('tee')
  shell(B, '#FFFFFF')
  B.decal(TORSO_SHELL, SHAPES.star(0.09), '#FFC73A', { at: [0, 0.68], lift: 0.007 })
  mount(list, av.userData.parts.torso, B.build())
  sleeves(av, list, { t: 0.5, r: 0.094, color: '#FFFFFF', cuff: '#8FC5FF', cuffR: 0.088 })
  return result(list, ['underTop'])
}

function topHoodie(av) {
  const list = []
  const B = itemKit('hoodie')
  const C1 = '#F2866C', C2 = '#FFF1DC'
  shell(B, C1)
  B.bands(TORSO_SHELL.c, TORSO_SHELL.r, stripes(TORSO_SHELL, [[0.80, 0.755], [0.69, 0.645], [0.58, 0.535], [0.47, 0.425]], C2), { seg: [12, 1], scale: 1.005 })
  B.decal(TORSO_SHELL, SHAPES.roundRect(0.11, 0.055), '#DB6A52', { at: [0, 0.4], lift: 0.007, rings: 1 }) // 배 주머니
  // 등 뒤로 내린 모자
  B.ell([0, 0.9, -0.2], [0.2, 0.1, 0.13], C1, { rot: [-0.45, 0, 0], seg: [10, 6] })
  mount(list, av.userData.parts.torso, B.build())
  sleeves(av, list, { t: 0.88, r: 0.092, color: C1, cuff: '#DB6A52', cuffR: 0.085 })
  return result(list, ['underTop'])
}

function topSweat(av) {
  const list = []
  const B = itemKit('sweat')
  const P1 = '#FFD3DF', P2 = '#F4A6BC'
  shell(B, P1)
  B.bands(TORSO_SHELL.c, TORSO_SHELL.r, [{ a: fy(TORSO_SHELL, 0.375), b: 1, color: P2 }], { seg: [14, 2], scale: 1.005 }) // 아랫단 골지
  B.decal(TORSO_SHELL, SHAPES.heart(0.105), '#FF4D6D', { at: [0, 0.665], lift: 0.007 })
  mount(list, av.userData.parts.torso, B.build())
  sleeves(av, list, { t: 0.88, r: 0.094, color: P1, cuff: P2, cuffR: 0.087 })
  return result(list, ['underTop'])
}

// ---------- 하의 ----------
function legLimb(B, a, b, r, color) {
  B.limb(a, b, r, color)
}

function bottomJeans(av) {
  const list = []
  const J = '#4C7DD0', JD = '#3A63AE', JL = '#7FA6E8'
  const B = itemKit('jeans')
  B.ell(WAIST.c, WAIST.r, J, { seg: [10, 6] })
  B.bands(WAIST.c, WAIST.r, [{ a: 0, b: fy(WAIST, 0.47), color: JD }], { seg: [10, 2], scale: 1.004 }) // 허리띠
  for (const x of [-0.085, 0.085]) B.decal(WAIST, SHAPES.roundRect(0.045, 0.04), JD, { at: [x, 0.395], lift: 0.006, side: -1, rings: 1 }) // 뒷주머니
  mount(list, av.userData.parts.torso, B.build())
  for (const [s, side] of SIDES) {
    const L = itemKit(`jeansLeg${side}`)
    legLimb(L, [0, 0, 0], [0, -0.2, 0.005], 0.118, J)
    L.torus([0, -0.2, 0.006], 0.09, 0.02, JL, { seg: [3, 12] }) // 접어 올린 밑단
    mount(list, av.userData.parts[`leg${side}`], L.build())
  }
  return result(list, ['underBottom'])
}

function plaid(B, c, r, base, line, hs, vs, scale = 1.006) {
  // 가로줄(hs: y 목록, 줄 폭 0.016)과 세로줄(vs: 각도 목록)
  B.ell(c, r, base, { seg: [10, 6] })
  B.bands(c, r, hs.map((y) => ({ a: Math.acos(Math.max(-1, Math.min(1, (y + 0.011 - c[1]) / r[1]))) / Math.PI, b: Math.acos(Math.max(-1, Math.min(1, (y - 0.011 - c[1]) / r[1]))) / Math.PI, color: line })), { seg: [10, 1], scale })
  B.vbands(c, r, vs.map((a) => ({ a: a - 0.07, b: a + 0.07, color: line })), { seg: [2, 5], scale: scale + 0.001 })
}

function bottomShorts(av) {
  const list = []
  const RED = '#E8574A', LINE = '#FFE9B8'
  const B = itemKit('shorts')
  plaid(B, WAIST.c, WAIST.r, RED, LINE, [0.38, 0.44], [-1.1, -0.4, 0.4, 1.1])
  B.bands(WAIST.c, WAIST.r, [{ a: 0, b: fy(WAIST, 0.49), color: '#C93E36' }], { seg: [10, 1], scale: 1.012 }) // 허리 단
  mount(list, av.userData.parts.torso, B.build())
  for (const [s, side] of SIDES) {
    const L = itemKit(`shortsLeg${side}`)
    plaid(L, [0, -0.045, 0.003], [0.13, 0.1, 0.13], RED, LINE, [-0.08], [-0.5, 0.1])
    mount(list, av.userData.parts[`leg${side}`], L.build())
  }
  return result(list, ['underBottom'])
}

function bottomSkirt(av) {
  const list = []
  const L1 = '#B9A3F0', L2 = '#8F75D6'
  const B = itemKit('skirt')
  B.lathe([0, 0, 0], [[0.375, 0.26], [0.35, 0.31], [0.305, 0.4], [0.28, 0.47], [0.245, 0.505]], L1, { pleat: [12, 0.05], scale: [1, 1, 0.9], segs: 24 })
  B.torus([0, 0.49, 0], 0.255, 0.03, L2, { scale: [1.0, 1, 0.9], seg: [4, 18] })
  mount(list, av.userData.parts.torso, B.build())
  return result(list, ['underBottom'])
}

// ---------- 신발 ----------
// 발은 다리 그룹의 자식(footL/footR 와 같은 자리). 맨발(foot)은 가린다.
function shoePair(av, make) {
  const list = []
  for (const [s, side] of SIDES) {
    const B = itemKit(`shoe${side}`)
    make(B, s)
    mount(list, av.userData.parts[`leg${side}`], B.build())
  }
  return result(list, ['footL', 'footR'])
}
function shoeSneakers(av) {
  return shoePair(av, (B, s) => {
    B.ell([0, -0.325, 0.05], [0.127, 0.082, 0.168], '#FFFFFF', { seg: [10, 6] })
    B.ell([0, -0.372, 0.056], [0.132, 0.036, 0.18], '#E9DCC4', { seg: [10, 5] }) // 밑창
    B.ell([0, -0.27, 0.085], [0.06, 0.03, 0.07], '#8FC5FF', { seg: [7, 4], outline: false }) // 끈 부분
    B.ell([s * 0.118, -0.325, 0.03], [0.012, 0.035, 0.07], '#4A86F0', { seg: [5, 4], outline: false }) // 옆 줄무늬
  })
}
function shoeBoots(av) {
  return shoePair(av, (B, s) => {
    const R = '#E8433F'
    B.ell([0, -0.325, 0.05], [0.128, 0.082, 0.17], R, { seg: [8, 5] })
    B.ell([0, -0.372, 0.056], [0.133, 0.036, 0.182], '#7A2F2B', { seg: [8, 4] })
    B.limb([0, -0.1, 0.01], [0, -0.27, 0.025], 0.128, R, { seg: [10, 6] }) // 장화 목
    B.torus([0, -0.085, 0.01], 0.125, 0.026, '#FFD84A', { seg: [3, 12] }) // 노란 가장자리
  })
}

// ---------- 액세서리 ----------
function accBackpack(av) {
  const list = []
  const B = itemKit('backpack')
  const Y = '#FFD23F', YD = '#F2B51F', BR = '#7A5A3A'
  B.ell([0, 0.66, -0.3], [0.19, 0.22, 0.11], Y, { seg: [10, 7] })
  B.ell([0, 0.76, -0.33], [0.18, 0.1, 0.1], YD, { seg: [10, 6], rot: [0.3, 0, 0] }) // 덮개
  B.ell([0, 0.58, -0.395], [0.1, 0.07, 0.03], YD, { seg: [8, 5], outline: false }) // 주머니
  B.ell([0, 0.735, -0.415], [0.03, 0.03, 0.014], BR, { seg: [6, 4], outline: false }) // 단추
  straps(B, YD)
  mount(list, av.userData.parts.torso, B.build())
  return result(list, [])
}

// 가방끈: 어깨 위에서 가슴 앞으로 내려오는 납작한 띠(옷 껍데기 표면에 붙인다)
function straps(B, color) {
  for (const s of [-1, 1]) {
    B.decal(TORSO_SHELL, SHAPES.roundRect(0.03, 0.17), color, { at: [s * 0.135, 0.73], lift: 0.012, rings: 2 })
    B.decal(TORSO_SHELL, SHAPES.roundRect(0.03, 0.03), color, { at: [s * 0.13, 0.575], lift: 0.012 }) // 끝 고리
  }
}

function accGlasses(av) {
  const list = []
  const B = itemKit('glasses')
  const F = '#1F7F8A'
  const HE = { c: [0, 1.22, 0], r: [0.36, 0.345, 0.33] }
  for (const s of [-1, 1]) {
    const yaw = s * 0.42, pitch = -0.02, lift = 0.12
    const d = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]
    const p = [0, 1, 2].map((i) => HE.c[i] + d[i] * HE.r[i] * (1 + lift))
    const n = new THREE.Vector3(d[0] / HE.r[0], d[1] / HE.r[1], d[2] / HE.r[2]).normalize()
    B.torus(p, 0.105, 0.014, F, { quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), seg: [5, 18], outline: false })
    B.limb([s * 0.26, 1.22, 0.3], [s * 0.355, 1.22, 0.03], 0.011, F, { seg: [6, 4], outline: false }) // 다리
  }
  B.limb([-0.07, 1.23, 0.355], [0.07, 1.23, 0.355], 0.011, F, { seg: [6, 4], outline: false }) // 코다리
  mount(list, av.userData.parts.faceFront, B.build())
  return result(list, [])
}

function accMongleBag(av) {
  const list = []
  const B = itemKit('mongle_bag')
  const FUR = '#F2D3A6', FD = '#E2BC86', PINK = '#FF9FBF', EYE = '#2B1E4A'
  const z = -0.34
  B.ell([0, 0.63, z], [0.18, 0.2, 0.12], FUR, { seg: [9, 6] }) // 몸
  B.decal({ c: [0, 0.62, z], r: [0.18, 0.2, 0.12] }, SHAPES.heart(0.05), PINK, { at: [0, 0.62], lift: 0.007, side: -1, rings: 1 })
  B.ell([0, 0.84, z - 0.01], [0.17, 0.15, 0.115], FUR, { seg: [10, 6] }) // 머리
  for (const s of [-1, 1]) {
    B.ell([s * 0.12, 0.95, z], [0.06, 0.06, 0.04], FUR, { seg: [7, 5] }) // 귀
    B.ell([s * 0.12, 0.95, z - 0.025], [0.035, 0.035, 0.015], PINK, { seg: [5, 4], outline: false })
    B.ell([s * 0.07, 0.86, z - 0.112], [0.017, 0.022, 0.01], EYE, { seg: [5, 4], outline: false }) // 눈
    B.ell([s * 0.11, 0.81, z - 0.1], [0.025, 0.017, 0.01], '#FFB3BF', { seg: [5, 4], outline: false }) // 볼
    B.ell([s * 0.19, 0.67, z - 0.015], [0.05, 0.085, 0.05], FUR, { rot: [0, 0, -s * 0.35], seg: [7, 5] }) // 팔
    B.ell([s * 0.085, 0.47, z - 0.01], [0.065, 0.06, 0.07], FD, { seg: [7, 5] }) // 다리
  }
  B.ell([0, 0.81, z - 0.122], [0.05, 0.036, 0.02], '#FFE7BC', { seg: [7, 4], outline: false }) // 주둥이
  B.ell([0, 0.825, z - 0.14], [0.017, 0.012, 0.01], '#6B3A2A', { seg: [5, 4], outline: false }) // 코
  straps(B, PINK)
  mount(list, av.userData.parts.torso, B.build())
  return result(list, [])
}

export const ITEM_VISUALS = {
  hat_free_cap: hatCap,
  top_free_tee: topTee,
  bottom_free_jeans: bottomJeans,
  shoes_free_sneakers: shoeSneakers,
  acc_free_backpack: accBackpack,
  hat_basic_beanie: hatBeanie,
  hat_event_santa: hatSanta,
  top_event_santa: topSanta,
  bottom_event_santa: bottomSanta,
  hat_basic_straw: hatStraw,
  top_basic_hoodie: topHoodie,
  top_basic_sweat: topSweat,
  bottom_basic_shorts: bottomShorts,
  bottom_basic_skirt: bottomSkirt,
  shoes_basic_boots: shoeBoots,
  acc_basic_glasses: accGlasses,
  hat_doll_mongle: hatMongle,
  acc_doll_mongle_bag: accMongleBag,
}
export { triCount }
