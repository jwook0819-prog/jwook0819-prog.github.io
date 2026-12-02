// 웃음 의상·악세서리 50종 (모자·상의·하의·신발·악세서리 각 10). 기획: docs/planning/PLAN_fun_costumes_2026-11.md
// 계약은 avatarItems_basic.js 와 같다: ITEM_VISUALS[id] = (av) => ({ covers, dispose, update? }). 텍스처 0장, 도형 조합만 쓴다.
import * as THREE from 'three'
import { itemKit, SHAPES } from './avatarItemKit.js?v=14'

const SIDES = [[1, 'L'], [-1, 'R']]
const TORSO_SHELL = { c: [0, 0.62, 0], r: [0.28, 0.318, 0.262] }
const WAIST = { c: [0, 0.405, 0], r: [0.25, 0.14, 0.23] }
const POKY_FRINGE = new Set(['hair_m1', 'hair_m3', 'hair_m4', 'hair_f2', 'hair_f4'])

function mount(list, parent, obj) {
  parent.add(obj)
  list.push(obj)
  return obj
}
function result(list, covers, extra = {}) {
  return {
    covers,
    ...extra,
    dispose() {
      for (const o of list) {
        o.removeFromParent()
        o.traverse((m) => m.isMesh && m.geometry?.dispose())
      }
    },
  }
}
const fy = (E, y) => Math.acos(Math.max(-1, Math.min(1, (y - E.c[1]) / E.r[1]))) / Math.PI
const armPt = (s, t) => [s * 0.03 * t, -0.27 * t, 0.025 * t]
const sleeves = (av, list, { t, r, color, cuff = null, cuffR = 0.085 }) => {
  for (const [s, side] of SIDES) {
    const B = itemKit(`fsleeve${side}`)
    B.limb([0, 0.045, -0.003], armPt(s, t), r, color, { seg: [9, 5] })
    B.ell([s * 0.004, 0.03, 0], [r * 1.06, r, r * 1.06], color, { seg: [8, 5], outline: false })
    if (cuff) {
      const d = new THREE.Vector3(...armPt(s, 1)).normalize()
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d)
      B.torus(armPt(s, t - 0.02), cuffR, 0.02, cuff, { quat: q, seg: [4, 10] })
    }
    mount(list, av.userData.parts[`arm${side}`], B.build())
  }
}
const stripes = (E, ranges, color) => ranges.map(([y0, y1]) => ({ a: fy(E, y0), b: fy(E, y1), color }))
// 모자: 머리 위 기준 좌표(+y 위, +z 앞). 다른 모자와 같은 위치·기울기
function hat(av, B, extra = [], pos = [0, 1.345, -0.04], tilt = 0) {
  const list = []
  mount(list, av.userData.parts.head, B.build({ position: pos, rotation: [-0.17 - tilt, 0, 0] }))
  return result(list, extra)
}
const GREEN = '#58B65B'

// ================= 모자 10 =================
function hatOnigiri(av) {
  // 둥글둥글한 삼각김밥(앞뒤로 납작): 닫힌 회전체 + 김 띠 + 귀여운 얼굴
  const B = itemKit('onigiri')
  const RICE = '#FFFFFF'
  B.lathe([0, 0, 0], [[0.0, -0.04], [0.5, -0.04], [0.5, 0.02], [0.45, 0.17], [0.37, 0.32], [0.27, 0.48], [0.15, 0.62], [0.05, 0.71], [0.0, 0.73]], RICE, { segs: 28, scale: [1, 1, 0.82] })
  // 김: 아래쪽 앞뒤를 감싸는 띠(회전체 일부) + 앞 가운데 큰 판
  B.lathe([0, 0, 0], [[0.512, -0.05], [0.512, 0.03], [0.48, 0.12], [0.455, 0.17]], '#26362E', { segs: 28, scale: [1, 1, 0.84] })
  B.ell([0, 0.07, 0.41], [0.2, 0.12, 0.03], '#26362E', { rot: [-0.32, 0, 0], seg: [10, 6], outline: false })
  // 얼굴
  for (const s of [-1, 1]) {
    B.ell([s * 0.1, 0.42, 0.268], [0.038, 0.05, 0.02], '#2B2B2B', { rot: [-0.25, 0, 0], seg: [6, 5], outline: false })
    B.ell([s * 0.19, 0.35, 0.265], [0.05, 0.03, 0.015], '#FFA5B5', { rot: [-0.25, 0, 0], seg: [6, 4], outline: false })
  }
  B.ell([0, 0.37, 0.292], [0.035, 0.014, 0.012], '#2B2B2B', { rot: [-0.25, 0, 0], seg: [6, 4], outline: false })
  // 밥알 몇 개
  for (const [x, y, z] of [[0.22, 0.3, 0.2], [-0.25, 0.22, 0.2], [0.08, 0.58, 0.1]]) B.ell([x, y, z], [0.035, 0.022, 0.022], '#F3EBDD', { seg: [5, 4], outline: false })
  return hat(av, B)
}
function hatChicken(av) {
  const B = itemKit('chicken')
  const RED = '#E6393B'
  B.lathe([0, 0, 0], [[0.44, 0.0], [0.47, 0.18], [0.51, 0.36]], RED, { segs: 24 })
  B.ell([0, 0.33, 0], [0.5, 0.06, 0.5], '#C42F31', { seg: [14, 4] })
  B.torus([0, 0.34, 0], 0.51, 0.035, '#FFFFFF', { seg: [4, 20] })
  for (const a of [-1.05, -0.5, 0, 0.5, 1.05]) {
    const x = Math.sin(a) * 0.485, z = Math.cos(a) * 0.485
    B.ell([x, 0.15, z], [0.035, 0.17, 0.02], '#FFFFFF', { rot: [0, a, 0], seg: [5, 5], outline: false })
  }
  for (const [x, z, y, rz] of [[0, 0.1, 0.5, 0.2], [-0.24, -0.08, 0.46, -0.5], [0.24, -0.04, 0.47, 0.45], [0.02, -0.22, 0.45, 0.1]]) {
    B.ell([x, y, z], [0.14, 0.17, 0.13], '#E39B33', { rot: [0.3, 0, rz], seg: [8, 6] })
    B.ell([x, y + 0.05, z + 0.02], [0.1, 0.08, 0.08], '#F2B554', { seg: [6, 4], outline: false })
    B.limb([x + Math.sin(-rz) * 0.1, y + 0.1, z], [x + Math.sin(-rz) * 0.2, y + 0.26, z], 0.028, '#FFF4E0', { seg: [5, 4], outline: false })
    B.ell([x + Math.sin(-rz) * 0.2, y + 0.28, z], [0.05, 0.045, 0.045], '#FFF4E0', { seg: [5, 4], outline: false })
  }
  return hat(av, B)
}
function hatWatermelon(av) {
  const B = itemKit('melon')
  const R = [0.45, 0.42, 0.46]
  B.dome([0, 0, 0], R, '#4CAE5B', { cut: 0.1, seg: [16, 9] })
  const ribs = []
  for (let i = -3; i <= 3; i++) ribs.push({ a: i * 0.45 - 0.1, b: i * 0.45 + 0.1, color: '#2F7D3F', ta: 0.03, tb: 0.58 })
  B.vbands([0, 0, 0], R, ribs, { scale: 1.006, seg: [2, 6] })
  B.torus([0, -0.04, 0], 0.425, 0.045, '#F7F2D6', { scale: [1.04, 1, 1.06], seg: [4, 18] })
  B.torus([0, -0.075, 0], 0.4, 0.04, '#F24B59', { scale: [1.04, 1, 1.06], seg: [4, 18] })
  for (const a of [-0.9, -0.3, 0.3, 0.9]) B.ell([Math.sin(a) * 0.42, -0.09, Math.cos(a) * 0.43], [0.022, 0.03, 0.022], '#2A2A2A', { seg: [5, 4], outline: false })
  B.limb([0, 0.4, 0], [0.03, 0.52, 0.02], 0.035, '#7B8A3C', { seg: [6, 4] })
  return hat(av, B)
}
function hatEgg(av) {
  const B = itemKit('egg')
  B.dome([0, 0, 0], [0.425, 0.4, 0.43], '#FFFFFF', { cut: 0.17, seg: [16, 9] })
  B.ell([0, 0.04, 0], [0.62, 0.07, 0.62], '#FFFFFF', { seg: [14, 5] })
  for (const [x, z, r] of [[0.46, 0.2, 0.17], [-0.42, 0.28, 0.17], [-0.3, -0.42, 0.18], [0.33, -0.4, 0.17], [0.0, 0.52, 0.16], [-0.55, -0.1, 0.14]]) B.ell([x, 0.03, z], [r, 0.06, r], '#FFFFFF', { seg: [8, 4] })
  B.ell([0.03, 0.24, 0.03], [0.3, 0.24, 0.3], '#FFC21A', { seg: [14, 9] })
  B.ell([-0.08, 0.36, 0.12], [0.09, 0.06, 0.07], '#FFE88A', { rot: [0.4, 0, 0], seg: [6, 4], outline: false })
  return hat(av, B)
}
function hatPizza(av) {
  const B = itemKit('pizza')
  // 접시처럼 뒤로 살짝 기울여 얹은 피자: 앞에서 치즈와 토핑이 보인다
  B.dome([0, 0, 0], [0.425, 0.36, 0.43], '#F0B24A', { cut: 0.17, seg: [16, 9] })
  B.ell([0, 0.12, 0.395], [0.07, 0.04, 0.03], '#D83A36', { seg: [6, 4], outline: false }) // 이마 쪽 페퍼로니
  const C = [0, 0.2, 0]
  B.ell(C, [0.62, 0.075, 0.62], '#FFD04F', { seg: [18, 5] })
  B.torus(C, 0.6, 0.075, '#E3A04A', { seg: [5, 24], rot: [Math.PI / 2, 0, 0] })
  for (const [x, z, k] of [[0.18, 0.22, 1], [-0.25, 0.14, 1.1], [0.02, -0.18, 1], [-0.22, -0.3, 0.9], [0.32, -0.12, 1], [0.0, 0.44, 0.95], [0.42, 0.28, 0.8], [-0.4, -0.05, 0.9]]) {
    B.ell([x, 0.278, z], [0.1 * k, 0.02, 0.1 * k], '#D83A36', { seg: [9, 4] })
    B.ell([x - 0.02, 0.289, z - 0.02], [0.04 * k, 0.01, 0.04 * k], '#F26A5E', { seg: [6, 3], outline: false })
  }
  for (const [x, z, r] of [[-0.06, 0.1, 0.4], [0.22, 0.0, 1.2], [-0.35, -0.02, 2], [0.14, -0.38, 0.2], [0.3, 0.4, 0.8]]) B.ell([x, 0.28, z], [0.06, 0.018, 0.025], '#4FA64F', { rot: [0, r, 0], seg: [5, 4], outline: false })
  for (const [x, z] of [[0.1, 0.32], [-0.14, -0.1], [0.3, -0.3]]) B.ell([x, 0.28, z], [0.03, 0.015, 0.03], '#2B2B2B', { seg: [5, 3], outline: false })
  return hat(av, B, [], [0, 1.4, -0.04], -0.42)
}
function hatPropeller(av) {
  const B = itemKit('prop')
  const C = [['#E8433F', -2.356, -0.785], ['#FFD23F', -0.785, 0.785], ['#3E8EE8', 0.785, 2.356], ['#58B65B', 2.356, 3.927]]
  B.dome([0, 0, 0], [0.425, 0.4, 0.43], '#FFFFFF', { cut: -0.25, seg: [16, 8] }) // 흰 선 아래는 없앰(얼굴 가림 방지)
  B.vbands([0, 0, 0], [0.425, 0.4, 0.43], C.map(([color, a, b]) => ({ a, b, color, ta: 0, tb: 0.42 })), { scale: 1.004, seg: [4, 8] })
  // 챙: 앞으로 살짝 내려온 둥근 타원 판(도톰) + 밝은 윗면 + 모자와 만나는 이음 띠
  B.ell([0, 0.1, 0.42], [0.2, 0.03, 0.14], '#E8433F', { rot: [0.15, 0, 0], seg: [14, 6] })
  B.ell([0, 0.4, 0], [0.07, 0.06, 0.07], '#FFD23F', { seg: [7, 5] })
  B.limb([0, 0.42, 0], [0, 0.58, 0], 0.028, '#C9CED6', { seg: [6, 4], outline: false })
  const list = []
  mount(list, av.userData.parts.head, B.build({ position: [0, 1.37, -0.04], rotation: [-0.17, 0, 0] }))
  const P = itemKit('propblade')
  P.ell([0.22, 0, 0], [0.24, 0.022, 0.075], '#E8433F', { seg: [8, 4] })
  P.ell([-0.22, 0, 0], [0.24, 0.022, 0.075], '#3E8EE8', { seg: [8, 4] })
  P.ell([0, 0.01, 0], [0.05, 0.04, 0.05], '#FFD23F', { seg: [6, 4] })
  const blade = P.build({ position: [0, 0.6, 0] })
  const holder = new THREE.Group()
  holder.position.set(0, 1.37, -0.04)
  holder.rotation.x = -0.17
  holder.add(blade)
  av.userData.parts.head.add(holder)
  list.push(holder)
  return result(list, [], { update: (t) => { blade.rotation.y = t * 14 } })
}
function hatUnicorn(av) {
  const B = itemKit('unicorn')
  B.dome([0, 0, 0], [0.425, 0.4, 0.43], '#FFE4F1', { cut: 0.17, seg: [16, 9] })
  // 나선 뿔: 점점 가늘어지는 마디가 분홍·하양으로 번갈아 쌓이고 끝은 금색
  const n = 9
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), r = 0.115 - 0.09 * t
    const c = i === n - 1 ? '#FFD86B' : i % 2 ? '#FFB3D6' : '#FFFFFF'
    B.ell([0, 0.34 + t * 0.52, 0.2 + t * 0.12], [r, 0.085, r], c, { seg: [9, 5] })
  }
  for (const s of [-1, 1]) {
    B.ell([s * 0.29, 0.26, 0.02], [0.08, 0.17, 0.06], '#FFE4F1', { rot: [0, 0, -s * 0.4], seg: [6, 5] })
    B.ell([s * 0.29, 0.25, 0.04], [0.045, 0.11, 0.035], '#FFA3CB', { rot: [0, 0, -s * 0.4], seg: [6, 4], outline: false })
  }
  // 무지개 갈기: 머리 뒤쪽으로 늘어지는 곡선
  const mane = ['#FF7BAC', '#FFC857', '#7BDB8F', '#6FD3F2', '#B58CFF']
  mane.forEach((c, i) => {
    const x = (i - 2) * 0.1
    B.ell([x, 0.12, -0.42], [0.075, 0.2, 0.07], c, { rot: [0.35, 0, (i - 2) * 0.12], seg: [7, 5] })
    B.ell([x * 1.1, -0.08, -0.5], [0.07, 0.12, 0.06], c, { rot: [0.5, 0, (i - 2) * 0.15], seg: [7, 5] })
  })
  B.ell([0, 0.3, 0.38], [0.1, 0.06, 0.06], '#FFB3D6', { seg: [7, 5] }) // 앞머리 리본
  B.ell([0.1, 0.3, 0.36], [0.05, 0.05, 0.04], '#FF7BAC', { seg: [6, 5] })
  B.ell([-0.1, 0.3, 0.36], [0.05, 0.05, 0.04], '#FF7BAC', { seg: [6, 5] })
  return hat(av, B)
}
function hatShark(av) {
  const B = itemKit('shark')
  const R = [0.43, 0.41, 0.44]
  B.dome([0, 0, 0], R, '#6F9BC6', { cut: 0.17, seg: [16, 9] })
  B.ell([0, 0.42, -0.1], [0.045, 0.34, 0.2], '#5C86B1', { rot: [0.5, 0, 0], seg: [6, 6] })
  B.ell([0, 0.36, -0.03], [0.05, 0.22, 0.12], '#7FAAD2', { rot: [0.5, 0, 0], seg: [6, 5], outline: false })
  for (const s of [-1, 1]) {
    B.ell([s * 0.15, 0.2, 0.37], [0.06, 0.07, 0.03], '#FFFFFF', { seg: [6, 5], outline: false })
    B.ell([s * 0.15, 0.2, 0.395], [0.025, 0.03, 0.015], '#222222', { seg: [5, 4], outline: false })
  }
  for (let i = -3; i <= 3; i++) B.ell([i * 0.085, -0.03, 0.41 - Math.abs(i) * 0.02], [0.034, 0.04, 0.025], '#FFFFFF', { seg: [4, 4], outline: false })
  return hat(av, B)
}
function hatFrog(av) {
  const B = itemKit('frogcap')
  B.dome([0, 0, 0], [0.425, 0.4, 0.43], GREEN, { cut: 0.17, seg: [16, 9] })
  for (const s of [-1, 1]) {
    B.ell([s * 0.19, 0.4, 0.12], [0.15, 0.15, 0.15], GREEN, { seg: [9, 7] })
    B.ell([s * 0.19, 0.44, 0.21], [0.11, 0.11, 0.08], '#FFFFFF', { seg: [8, 6] })
    B.ell([s * 0.19, 0.44, 0.275], [0.05, 0.05, 0.03], '#1E1E1E', { seg: [6, 5], outline: false })
    B.ell([s * 0.2, 0.0, 0.4], [0.05, 0.03, 0.02], '#F2879B', { seg: [5, 4], outline: false })
  }
  for (const [x, z] of [[-0.3, -0.1], [0.28, -0.12], [0, -0.3]]) B.ell([x, 0.2, z], [0.05, 0.03, 0.05], '#3E8A44', { seg: [6, 4], outline: false })
  return hat(av, B)
}
function hatDuck(av) {
  const B = itemKit('duck')
  const Y = '#FFD93B', O = '#FF9A2E'
  B.ell([0, 0.2, -0.02], [0.42, 0.24, 0.45], Y, { seg: [14, 8] })
  B.ell([-0.3, 0.2, -0.08], [0.1, 0.16, 0.22], '#F2C52A', { rot: [0, 0, 0.3], seg: [6, 6], outline: false })
  B.ell([0.3, 0.2, -0.08], [0.1, 0.16, 0.22], '#F2C52A', { rot: [0, 0, -0.3], seg: [6, 6], outline: false })
  B.ell([0, 0.52, 0.2], [0.21, 0.2, 0.2], Y, { seg: [10, 7] })
  B.ell([0, 0.47, 0.42], [0.11, 0.045, 0.1], O, { seg: [8, 5] })
  B.ell([0, 0.44, 0.42], [0.1, 0.03, 0.09], '#E5801E', { seg: [8, 4], outline: false })
  for (const s of [-1, 1]) B.ell([s * 0.09, 0.57, 0.38], [0.03, 0.04, 0.02], '#222222', { seg: [5, 4], outline: false })
  B.ell([0, 0.1, -0.44], [0.08, 0.08, 0.1], Y, { rot: [0.6, 0, 0], seg: [6, 5] })
  return hat(av, B)
}

// ================= 상의 10 =================
const TS = TORSO_SHELL
const shell = (B, color) => B.ell(TS.c, TS.r, color, { seg: [12, 7] })
const blob = (k = 1, seed = 0) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; const r = 0.032 * k * (1 + 0.28 * Math.sin(3 * a + seed) + 0.14 * Math.sin(5 * a + seed * 2)); return [Math.cos(a) * r * 1.15, Math.sin(a) * r] })
function topFor(av, B, sl, extra = {}) {
  const list = []
  mount(list, av.userData.parts.torso, B.build())
  if (sl) sleeves(av, list, sl)
  return result(list, ['underTop'], extra)
}
function topFrog(av) {
  const B = itemKit('frogtop')
  const L = '#E4F4B4'
  shell(B, GREEN)
  B.decal(TS, SHAPES.roundRect(0.16, 0.2), L, { at: [0, 0.55], lift: 0.007, rings: 2 })
  // 큼직한 웃는 입 한 줄 + 볼
  B.decal(TS, [[-0.13, 0.012], [0, -0.03], [0.13, 0.012], [0.13, 0.032], [0, -0.008], [-0.13, 0.032]], '#2F7D3F', { at: [0, 0.76], lift: 0.012, rings: 1 })
  for (const s of [-1, 1]) B.decal(TS, SHAPES.disc(0.028, 8), '#FFA5B5', { at: [s * 0.17, 0.7], lift: 0.01, rings: 1 })
  // 어깨 위로 불쑥 솟은 눈 두 개
  for (const s of [-1, 1]) {
    B.ell([s * 0.15, 0.95, 0.04], [0.095, 0.095, 0.095], GREEN, { seg: [9, 7] })
    B.ell([s * 0.15, 0.975, 0.11], [0.07, 0.07, 0.05], '#FFFFFF', { seg: [8, 6], outline: false })
    B.ell([s * 0.15, 0.975, 0.152], [0.032, 0.032, 0.02], '#1E1E1E', { seg: [6, 5], outline: false })
  }
  B.ell([0, 0.92, -0.2], [0.22, 0.12, 0.14], GREEN, { rot: [-0.45, 0, 0], seg: [10, 6] })
  for (const [x, y] of [[-0.14, 0.4], [0.16, 0.42], [-0.2, 0.55], [0.22, 0.6]]) B.decal(TS, SHAPES.disc(0.03, 8), '#3E8A44', { at: [x, y], lift: 0.007, rings: 1 })
  return topFor(av, B, { t: 0.88, r: 0.092, color: GREEN, cuff: L })
}
function topPenguin(av) {
  const B = itemKit('pengtop')
  shell(B, '#2B3142')
  B.decal(TS, SHAPES.roundRect(0.2, 0.25), '#FFFFFF', { at: [0, 0.6], lift: 0.007, rings: 2 })
  B.ell([-0.045, 0.84, 0.25], [0.05, 0.035, 0.03], '#E8433F', { rot: [0, 0, 0.3], seg: [6, 4] })
  B.ell([0.045, 0.84, 0.25], [0.05, 0.035, 0.03], '#E8433F', { rot: [0, 0, -0.3], seg: [6, 4] })
  B.ell([0, 0.84, 0.265], [0.025, 0.025, 0.02], '#C42F31', { seg: [5, 4], outline: false })
  for (const y of [0.64, 0.54]) B.ell([0, y, 0.26], [0.022, 0.022, 0.012], '#2B3142', { seg: [5, 4], outline: false })
  B.ell([0, 0.45, -0.27], [0.06, 0.08, 0.05], '#2B3142', { rot: [-0.6, 0, 0], seg: [6, 5] })
  return topFor(av, B, { t: 0.95, r: 0.095, color: '#2B3142', cuff: '#FFB84A' })
}
function topWatermelon(av) {
  const B = itemKit('melontop')
  shell(B, '#F24B59')
  B.bands(TS.c, TS.r, [{ a: fy(TS, 0.56), b: fy(TS, 0.5), color: '#F7F2D6' }, { a: fy(TS, 0.5), b: fy(TS, 0.4), color: '#3E9A4D' }], { seg: [12, 1], scale: 1.006 })
  for (const [x, y] of [[-0.1, 0.8], [0.08, 0.72], [-0.02, 0.62], [0.16, 0.58], [-0.14, 0.66]]) B.decal(TS, [[-0.026, 0], [0, -0.03], [0.026, 0], [0, 0.05]], '#2A2A2A', { at: [x, y], lift: 0.008, rings: 1 })
  return topFor(av, B, { t: 0.72, r: 0.092, color: '#F24B59', cuff: '#3E9A4D' })
}
function topBurger(av) {
  const B = itemKit('burgertop')
  shell(B, '#E7A84E')
  const band = (y0, y1, color) => ({ a: fy(TS, y0), b: fy(TS, y1), color })
  B.bands(TS.c, TS.r, [band(0.72, 0.665, '#6DBE4A'), band(0.665, 0.6, '#E8433F'), band(0.6, 0.5, '#7A4A2A'), band(0.5, 0.45, '#FFC83A'), band(0.45, 0.3, '#D99A44')], { seg: [12, 1], scale: 1.012 })
  for (const [x, y] of [[-0.12, 0.86], [0, 0.9], [0.12, 0.86], [-0.06, 0.8], [0.07, 0.78], [-0.16, 0.77], [0.17, 0.77]]) B.decal(TS, SHAPES.disc(0.018, 6), '#FFF1C8', { at: [x, y], lift: 0.012, rings: 1 })
  return topFor(av, B, { t: 0.5, r: 0.096, color: '#E7A84E' })
}
function topBee(av) {
  const B = itemKit('beetop')
  shell(B, '#FFD23F')
  B.bands(TS.c, TS.r, stripes(TS, [[0.84, 0.78], [0.7, 0.64], [0.56, 0.5], [0.42, 0.36]], '#2B2B2B'), { seg: [12, 1], scale: 1.008 })
  for (const s of [-1, 1]) B.ell([s * 0.14, 0.82, -0.31], [0.1, 0.19, 0.02], '#EAF6FF', { rot: [0.2, 0, s * 0.5], seg: [8, 6] })
  return topFor(av, B, { t: 0.85, r: 0.092, color: '#FFD23F', cuff: '#2B2B2B' })
}
function topCow(av) {
  const B = itemKit('cowtop')
  shell(B, '#FFFFFF')
  ;[[-0.13, 0.82, 2.2], [0.12, 0.7, 2.6], [-0.12, 0.54, 2.4], [0.15, 0.46, 1.7], [0.0, 0.64, 1.2], [-0.2, 0.66, 1.0], [0.04, 0.9, 1.0]].forEach(([x, y, k], i) => B.decal(TS, blob(k, i * 1.7), '#2B2B2B', { at: [x, y], lift: 0.008, rings: 2 }))
  // 뒤쪽 얼룩
  ;[[-0.1, 0.7, 2.6], [0.12, 0.52, 2.2], [0.1, 0.85, 1.4]].forEach(([x, y, k], i) => B.decal(TS, blob(k, i * 2.3 + 1), '#2B2B2B', { at: [x, y], lift: 0.008, side: -1, rings: 2 }))
  B.torus([0, 0.9, 0.02], 0.15, 0.025, '#7A4A2A', { scale: [1, 1, 0.9], seg: [4, 14] })
  B.ell([0, 0.84, 0.2], [0.05, 0.055, 0.04], '#FFD23F', { seg: [7, 5] })
  B.ell([0, 0.795, 0.205], [0.016, 0.016, 0.012], '#8A6A18', { seg: [4, 4], outline: false })
  return topFor(av, B, { t: 0.7, r: 0.092, color: '#FFFFFF', cuff: '#F3A9B8' })
}
function topBox(av) {
  const B = itemKit('boxtop')
  const BR = '#C99A5F', E = { c: TS.c, r: [TS.r[0] * 1.14, TS.r[1] * 1.02, TS.r[2] * 1.2] }
  B.ell(E.c, E.r, BR, { seg: [6, 4] }) // 각진 상자
  B.ell([0, 0.94, 0], [E.r[0] * 0.98, 0.03, E.r[2] * 0.98], '#B58848', { seg: [8, 3], outline: false }) // 윗 뚜껑
  B.decal(E, SHAPES.roundRect(0.03, 0.4), '#E9D9B5', { at: [0, 0.64], lift: 0.012, rings: 1 }) // 테이프
  B.decal(E, SHAPES.roundRect(0.2, 0.15), '#8E9AAA', { at: [0, 0.68], lift: 0.02, rings: 2 }) // 얼굴 화면
  for (const s of [-1, 1]) B.decal(E, SHAPES.roundRect(0.04, 0.045), '#7CF0FF', { at: [s * 0.075, 0.7], lift: 0.03, rings: 1 })
  B.decal(E, SHAPES.roundRect(0.1, 0.016), '#2B2B2B', { at: [0, 0.63], lift: 0.03, rings: 1 })
  for (const [x, c] of [[-0.09, '#E8433F'], [0, '#FFD23F'], [0.09, '#58B65B']]) B.decal(E, SHAPES.disc(0.022, 8), c, { at: [x, 0.5], lift: 0.02, rings: 1 })
  // 안테나와 볼트
  B.limb([-0.14, 0.97, 0.02], [-0.14, 1.12, 0.02], 0.012, '#9BA6B5', { seg: [5, 4], outline: false })
  B.ell([-0.14, 1.14, 0.02], [0.035, 0.035, 0.035], '#E8433F', { seg: [6, 5] })
  for (const s of [-1, 1]) B.ell([s * 0.33, 0.74, 0], [0.05, 0.05, 0.05], '#9BA6B5', { seg: [6, 5] })
  return topFor(av, B, { t: 0.8, r: 0.1, color: BR, cuff: '#9BA6B5', cuffR: 0.092 })
}
function topArmor(av) {
  const B = itemKit('armortop')
  const S = '#B9C4D2', G = '#FFC83A'
  shell(B, S)
  B.decal(TS, SHAPES.roundRect(0.17, 0.2), '#D9E1EA', { at: [0, 0.64], lift: 0.007, rings: 2 })
  B.decal(TS, [[0, 0.1], [0.075, 0.06], [0.075, -0.03], [0, -0.1], [-0.075, -0.03], [-0.075, 0.06]], '#D8453F', { at: [0, 0.65], lift: 0.016, rings: 1 })
  B.decal(TS, SHAPES.star(0.045), G, { at: [0, 0.655], lift: 0.024, rings: 1 })
  B.bands(TS.c, TS.r, [{ a: fy(TS, 0.47), b: fy(TS, 0.4), color: '#8895A6' }, { a: fy(TS, 0.405), b: fy(TS, 0.39), color: G }], { seg: [12, 1], scale: 1.01 })
  for (const x of [-0.19, -0.1, 0.1, 0.19]) B.ell([x, 0.43, 0.25], [0.018, 0.018, 0.012], G, { seg: [5, 4], outline: false })
  for (const s of [-1, 1]) {
    B.ell([s * 0.31, 0.88, 0], [0.15, 0.09, 0.15], '#9DAABA', { seg: [8, 6] })
    B.ell([s * 0.31, 0.92, 0], [0.1, 0.05, 0.1], G, { seg: [7, 5], outline: false })
  }
  B.torus([0, 0.93, 0.02], 0.15, 0.03, '#8895A6', { scale: [1, 1, 0.9], seg: [4, 16] }) // 목 보호대
  return topFor(av, B, { t: 0.7, r: 0.092, color: S, cuff: '#8895A6' })
}
function topRainbow(av) {
  const B = itemKit('rainbowtop')
  shell(B, '#FFFFFF')
  const cols = ['#EF4B4B', '#FF9A3C', '#FFD23F', '#58B65B', '#4D9BE8', '#9A6FE0']
  const ys = [0.92, 0.84, 0.76, 0.68, 0.6, 0.52, 0.44]
  B.bands(TS.c, TS.r, cols.map((c, i) => ({ a: fy(TS, ys[i]), b: fy(TS, ys[i + 1]), color: c })), { seg: [12, 1], scale: 1.006 })
  return topFor(av, B, { t: 0.9, r: 0.092, color: '#FFFFFF', cuff: '#9A6FE0' })
}
function topDuckCoat(av) {
  const B = itemKit('duckcoat')
  const Y = '#FFD93B', O = '#FF9A2E'
  shell(B, Y)
  B.bands(TS.c, TS.r, [{ a: fy(TS, 0.42), b: fy(TS, 0.3), color: '#F2C52A' }], { seg: [12, 1], scale: 1.012 })
  // 앞 가운데 지퍼 + 큼직한 오리 주둥이 주머니
  B.decal(TS, SHAPES.roundRect(0.012, 0.3), '#F2C52A', { at: [0, 0.62], lift: 0.008, rings: 1 })
  B.ell([0, 0.5, 0.27], [0.14, 0.05, 0.07], O, { rot: [0.2, 0, 0], seg: [9, 5] })
  B.ell([0, 0.47, 0.27], [0.12, 0.02, 0.06], '#E5801E', { rot: [0.2, 0, 0], seg: [8, 4], outline: false })
  for (const s of [-1, 1]) {
    B.ell([s * 0.07, 0.78, 0.25], [0.04, 0.05, 0.02], '#FFFFFF', { seg: [6, 5], outline: false })
    B.ell([s * 0.07, 0.775, 0.268], [0.018, 0.024, 0.01], '#222222', { seg: [5, 4], outline: false })
  }
  B.ell([0, 0.715, 0.27], [0.06, 0.03, 0.03], O, { seg: [7, 4] })
  B.ell([0, 0.93, -0.2], [0.22, 0.13, 0.14], Y, { rot: [-0.45, 0, 0], seg: [10, 6] })
  B.ell([0, 0.98, -0.09], [0.07, 0.03, 0.05], O, { seg: [6, 4] })
  return topFor(av, B, { t: 0.9, r: 0.096, color: Y, cuff: O })
}
// ================= 하의 10 =================
const waistBand = (B, color, h = 0.49) => B.bands(WAIST.c, WAIST.r, [{ a: 0, b: fy(WAIST, h), color }], { seg: [10, 1], scale: 1.012 })
function legPair(av, list, make) {
  for (const [s, side] of SIDES) {
    const L = itemKit(`flegs${side}`)
    make(L, s)
    mount(list, av.userData.parts[`leg${side}`], L.build())
  }
}
function botFor(av, waistFn, legFn) {
  const list = []
  if (waistFn) {
    const B = itemKit('fwaist')
    waistFn(B)
    mount(list, av.userData.parts.torso, B.build())
  }
  if (legFn) legPair(av, list, legFn)
  return result(list, ['underBottom'])
}
const pantLeg = (L, color, ry = 0.165, r = 0.122, cy = -0.115) => L.ell([0, cy, 0.008], [r, ry, r], color, { seg: [10, 6] })
function botTutu(av) {
  return botFor(av, (B) => {
    B.ell(WAIST.c, WAIST.r, '#FF8FBE', { seg: [10, 6] })
    B.lathe([0, 0, 0], [[0.62, 0.3], [0.55, 0.38], [0.4, 0.46], [0.26, 0.5]], '#FFB3D4', { pleat: [16, 0.07], scale: [1, 1, 0.95], segs: 28 })
    B.lathe([0, 0, 0], [[0.5, 0.33], [0.46, 0.4], [0.3, 0.47]], '#FF8FBE', { pleat: [16, 0.07], scale: [1, 1, 0.95], segs: 28 })
    B.torus([0, 0.49, 0], 0.255, 0.03, '#FFFFFF', { scale: [1, 1, 0.9], seg: [4, 18] })
    B.ell([0.22, 0.5, 0.15], [0.07, 0.05, 0.04], '#FFFFFF', { rot: [0, 0, 0.5], seg: [6, 4] })
  }, (L) => pantLeg(L, '#FFE4EE'))
}
function botTube(av) {
  return botFor(av, (B) => {
    B.ell(WAIST.c, WAIST.r, '#3E8EE8', { seg: [10, 6] })
    B.torus([0, 0.42, 0], 0.31, 0.105, '#FFD93B', { scale: [1.02, 1, 0.92], seg: [8, 20] })
    B.torus([0, 0.42, 0], 0.31, 0.04, '#FFFFFF', { scale: [1.02, 1, 0.92], seg: [4, 20], rot: [Math.PI / 2, 0, 0] })
    B.ell([0, 0.5, 0.36], [0.14, 0.13, 0.13], '#FFD93B', { seg: [9, 7] })
    B.ell([0, 0.47, 0.5], [0.07, 0.03, 0.06], '#FF9A2E', { seg: [7, 4] })
    for (const s of [-1, 1]) B.ell([s * 0.06, 0.53, 0.47], [0.02, 0.025, 0.015], '#222222', { seg: [5, 4], outline: false })
  }, (L) => L.ell([0, -0.045, 0.003], [0.13, 0.1, 0.13], '#3E8EE8', { seg: [10, 6] }))
}
function botHero(av) {
  return botFor(av, (B) => {
    B.ell(WAIST.c, WAIST.r, '#E8433F', { seg: [10, 6] })
    waistBand(B, '#FFD23F', 0.47)
    B.decal(WAIST, SHAPES.star(0.055), '#FFD23F', { at: [0, 0.37], lift: 0.012, rings: 1 })
  }, (L) => {
    pantLeg(L, '#2F5FD0')
    L.ell([0, -0.045, 0.003], [0.132, 0.1, 0.132], '#E8433F', { seg: [10, 6] })
  })
}
function botAloha(av) {
  const base = '#3EC1C8'
  const flowers = (B, E, pts) => pts.forEach(([x, y, c]) => B.decal(E, SHAPES.star(0.05, 0.55, 5), c, { at: [x, y], lift: 0.01, rings: 1 }))
  return botFor(av, (B) => {
    B.ell(WAIST.c, WAIST.r, base, { seg: [10, 6] })
    waistBand(B, '#2AA3AA')
    flowers(B, WAIST, [[-0.12, 0.36, '#FF6F91'], [0.1, 0.34, '#FFD23F'], [0, 0.42, '#FFFFFF'], [-0.05, 0.3, '#FFD23F'], [0.17, 0.4, '#FF6F91']])
  }, (L) => {
    L.ell([0, -0.06, 0.003], [0.135, 0.13, 0.135], base, { seg: [10, 6] })
    flowers(L, { c: [0, -0.06, 0.003], r: [0.135, 0.13, 0.135] }, [[0.0, -0.04, '#FF6F91'], [-0.03, -0.09, '#FFD23F']])
  })
}
function botGrass(av) {
  return botFor(av, (B) => {
    B.ell(WAIST.c, WAIST.r, '#7A5A3A', { seg: [10, 6] })
    B.lathe([0, 0, 0], [[0.4, 0.16], [0.37, 0.28], [0.31, 0.42], [0.26, 0.5]], '#7CC243', { pleat: [22, 0.12], scale: [1, 1, 0.92], segs: 30 })
    B.lathe([0, 0, 0], [[0.36, 0.2], [0.33, 0.3], [0.28, 0.44]], '#5FA634', { pleat: [18, 0.1], scale: [1, 1, 0.92], segs: 26 })
    const cols = ['#FF6F91', '#FFD23F', '#FFFFFF', '#FF9A3C']
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2
      B.ell([Math.sin(a) * 0.28, 0.5, Math.cos(a) * 0.26], [0.04, 0.035, 0.04], cols[i % 4], { seg: [5, 4], outline: false })
    }
  }, null)
}
function botTiger(av) {
  const O = '#FF9F3A', K = '#2B2B2B'
  return botFor(av, (B) => {
    B.ell(WAIST.c, WAIST.r, O, { seg: [10, 6] })
    B.vbands(WAIST.c, WAIST.r, [-1.6, -0.9, -0.3, 0.3, 0.9, 1.6].map((a) => ({ a: a - 0.1, b: a + 0.1, color: K })), { seg: [2, 6], scale: 1.006 })
  }, (L) => {
    const E = { c: [0, -0.115, 0.008], r: [0.122, 0.165, 0.122] }
    L.ell(E.c, E.r, O, { seg: [10, 6] })
    L.bands(E.c, E.r, [0.18, 0.38, 0.58, 0.78].map((a) => ({ a, b: a + 0.07, color: K })), { seg: [10, 1], scale: 1.008 })
  })
}
function botClown(av) {
  const P = '#8F5BE0'
  return botFor(av, (B) => {
    B.ell(WAIST.c, [WAIST.r[0] * 1.08, WAIST.r[1], WAIST.r[2] * 1.1], '#FFD23F', { seg: [10, 6] })
    B.torus([0, 0.38, 0], 0.27, 0.03, '#E8433F', { scale: [1, 1, 0.9], seg: [4, 16] })
  }, (L) => {
    L.ell([0, -0.1, 0.005], [0.2, 0.19, 0.2], P, { seg: [10, 7] })
    for (const [x, y, z] of [[0.0, -0.05, 0.19], [0.12, -0.14, 0.15], [-0.12, -0.12, 0.15], [0.0, -0.18, 0.17], [0.17, -0.04, 0.1], [-0.16, -0.05, 0.1]]) L.ell([x, y, z], [0.035, 0.035, 0.02], '#FFD23F', { seg: [6, 4], outline: false })
    L.torus([0, -0.27, 0.01], 0.125, 0.03, '#E8433F', { seg: [4, 12] })
  })
}
function botDisco(av) {
  const M = '#B24BE8'
  const sp = (L, c, pts) => pts.forEach(([x, y, z, k]) => L.ell([x, y, z], [0.02 * k, 0.02 * k, 0.012], c, { seg: [5, 4], outline: false }))
  return botFor(av, (B) => {
    B.ell(WAIST.c, WAIST.r, M, { seg: [10, 6] })
    waistBand(B, '#FFD23F', 0.47)
    for (const [x, y, k] of [[-0.12, 0.34, 1.3], [0.1, 0.4, 1], [0.0, 0.3, 1.1], [0.17, 0.32, 1]]) B.decal(WAIST, SHAPES.star(0.05 * k, 0.4, 4), '#FFFFFF', { at: [x, y], lift: 0.01, rings: 1 })
  }, (L) => {
    L.ell([0, -0.08, 0.008], [0.118, 0.12, 0.118], M, { seg: [10, 6] })
    L.ell([0, -0.2, 0.01], [0.15, 0.1, 0.15], '#9438C9', { seg: [10, 6] }) // 나팔 끝
    sp(L, '#FFFFFF', [[0.0, -0.04, 0.12, 2], [0.05, -0.12, 0.115, 1.6], [-0.05, -0.2, 0.15, 2], [0.07, -0.22, 0.14, 1.6], [-0.06, -0.08, 0.11, 1.4]])
  })
}
function botPajama(av) {
  const E = { c: [0, -0.115, 0.008], r: [0.122, 0.165, 0.122] }
  const cand = (B, c, r, a0 = -3.1) => B.vbands(c, r, Array.from({ length: 8 }, (_, i) => ({ a: a0 + i * 0.8 - 0.2, b: a0 + i * 0.8 + 0.2, color: '#E8433F' })), { seg: [2, 6], scale: 1.006 })
  return botFor(av, (B) => {
    B.ell(WAIST.c, WAIST.r, '#FFFFFF', { seg: [10, 6] })
    cand(B, WAIST.c, WAIST.r)
    B.ell([0, 0.43, 0.23], [0.04, 0.03, 0.025], '#E8433F', { seg: [5, 4], outline: false })
  }, (L) => {
    L.ell(E.c, E.r, '#FFFFFF', { seg: [10, 6] })
    cand(L, E.c, E.r)
  })
}
function botPirate(av) {
  return botFor(av, (B) => {
    B.ell(WAIST.c, WAIST.r, '#5B4636', { seg: [10, 6] })
    B.torus([0, 0.4, 0], 0.27, 0.055, '#E8433F', { scale: [1, 1, 0.92], seg: [4, 18] })
    B.ell([0.2, 0.36, 0.19], [0.05, 0.1, 0.03], '#E8433F', { rot: [0, 0, 0.3], seg: [6, 4] })
    B.decal(WAIST, SHAPES.disc(0.03, 8), '#F5E9C8', { at: [-0.1, 0.4], lift: 0.016, rings: 1 })
  }, (L) => {
    const E = { c: [0, -0.06, 0.008], r: [0.128, 0.15, 0.128] }
    L.ell(E.c, E.r, '#5B4636', { seg: [10, 6] })
    L.bands(E.c, E.r, [{ a: 0.72, b: 0.8, color: '#3A2C22' }, { a: 0.9, b: 0.96, color: '#3A2C22' }], { seg: [10, 1], scale: 1.008 })
    L.ell([0, -0.2, 0.01], [0.105, 0.075, 0.105], '#F2E9D4', { seg: [10, 5] })
    L.bands([0, -0.2, 0.01], [0.105, 0.075, 0.105], [{ a: 0.35, b: 0.55, color: '#2B2B2B' }], { seg: [10, 1], scale: 1.008 })
  })
}
// ================= 신발 10 =================
function shoePair(av, make) {
  const list = []
  for (const [s, side] of SIDES) {
    const B = itemKit(`fshoe${side}`)
    make(B, s)
    mount(list, av.userData.parts[`leg${side}`], B.build())
  }
  return result(list, ['footL', 'footR'])
}
const foot = (B, c1, c2, k = 1) => {
  B.ell([0, -0.325, 0.05], [0.128 * k, 0.082, 0.17], c1, { seg: [8, 5] })
  B.ell([0, -0.372, 0.056], [0.133 * k, 0.036, 0.182], c2, { seg: [8, 4] })
}
const shoeFlippers = (av) => shoePair(av, (B) => {
  B.ell([0, -0.33, 0.04], [0.115, 0.07, 0.13], '#1E8FB5', { seg: [8, 5] })
  B.ell([0, -0.375, 0.22], [0.2, 0.022, 0.26], '#2FC1E8', { seg: [10, 4] })
  B.ell([0, -0.37, 0.4], [0.24, 0.022, 0.12], '#2FC1E8', { seg: [10, 4] })
  for (const x of [-0.07, 0, 0.07]) B.ell([x, -0.352, 0.36], [0.012, 0.01, 0.12], '#1E8FB5', { seg: [4, 3], outline: false })
})
const shoeBunny = (av) => shoePair(av, (B) => {
  const P = '#FFD0E4', W = '#FFFFFF'
  B.ell([0, -0.325, 0.07], [0.145, 0.095, 0.2], P, { seg: [9, 6] })
  B.ell([0, -0.376, 0.07], [0.15, 0.036, 0.21], W, { seg: [9, 4] })
  B.ell([0, -0.27, 0.215], [0.1, 0.075, 0.07], W, { seg: [8, 6] }) // 주둥이 볼
  B.ell([0, -0.265, 0.268], [0.032, 0.026, 0.02], '#FF6F9C', { seg: [6, 4], outline: false })
  for (const x of [-0.065, 0.065]) {
    B.ell([x, -0.205, 0.2], [0.028, 0.034, 0.016], '#2B2B2B', { seg: [5, 4], outline: false })
    B.ell([x * 1.9, -0.255, 0.19], [0.03, 0.02, 0.012], '#FFA5C4', { seg: [5, 4], outline: false })
    // 귀: 길고 도톰한 바깥(분홍)과 안쪽(진분홍)
    B.ell([x * 1.3, -0.17, 0.13], [0.04, 0.095, 0.034], P, { rot: [-0.15, 0, x * 2.2], seg: [7, 6] })
    B.ell([x * 1.3, -0.17, 0.148], [0.021, 0.065, 0.012], '#FF8FB3', { rot: [-0.15, 0, x * 2.2], seg: [6, 5], outline: false })
  }
  B.ell([0, -0.31, -0.13], [0.06, 0.06, 0.06], W, { seg: [7, 5] }) // 솜 꼬리
})
const shoeBear = (av) => shoePair(av, (B) => {
  foot(B, '#9A6A43', '#6E4A2D', 1.06)
  for (const x of [-0.07, 0, 0.07]) {
    B.ell([x, -0.33, 0.215], [0.035, 0.032, 0.03], '#F0D2B0', { seg: [6, 5], outline: false })
    B.ell([x, -0.34, 0.235], [0.017, 0.017, 0.022], '#FFFFFF', { seg: [5, 4], outline: false })
  }
  B.ell([0, -0.376, 0.05], [0.07, 0.01, 0.09], '#F0D2B0', { seg: [6, 4], outline: false })
})
const shoeRocket = (av) => shoePair(av, (B) => {
  foot(B, '#F4F4F8', '#E8433F')
  B.limb([0, -0.1, 0.01], [0, -0.27, 0.025], 0.126, '#F4F4F8', { seg: [10, 6] })
  B.torus([0, -0.09, 0.01], 0.124, 0.024, '#E8433F', { seg: [3, 12] })
  B.ell([0, -0.3, -0.09], [0.07, 0.07, 0.06], '#9AA3B2', { seg: [7, 5] })
  B.ell([0, -0.33, -0.24], [0.085, 0.085, 0.2], '#FF8A1F', { rot: [0.3, 0, 0], seg: [7, 5], outline: false })
  B.ell([0, -0.34, -0.2], [0.055, 0.055, 0.14], '#FFE24A', { rot: [0.3, 0, 0], seg: [6, 4], outline: false })
})
const shoeRoller = (av) => shoePair(av, (B) => {
  foot(B, '#FFFFFF', '#FF6FA5')
  B.ell([0, -0.3, 0.04], [0.115, 0.06, 0.12], '#FF9FC4', { seg: [8, 4], outline: false })
  B.limb([0, -0.14, 0.01], [0, -0.27, 0.025], 0.118, '#FFFFFF', { seg: [10, 6] })
  B.torus([0, -0.13, 0.01], 0.118, 0.022, '#FF6FA5', { seg: [3, 12] })
  for (const z of [-0.06, 0.16]) for (const x of [-0.06, 0.06]) B.ell([x, -0.41, 0.05 + z * 0.9], [0.032, 0.036, 0.036], '#FFD23F', { seg: [7, 5] })
  B.ell([0, -0.395, 0.05], [0.015, 0.012, 0.19], '#7A5AF0', { seg: [4, 3], outline: false })
})
const shoeWings = (av) => shoePair(av, (B, s) => {
  foot(B, '#FFFFFF', '#FFD23F')
  B.limb([0, -0.14, 0.01], [0, -0.27, 0.025], 0.115, '#FFFFFF', { seg: [10, 6] })
  for (const [dy, k, rz] of [[0, 1, 0.9], [-0.05, 0.8, 0.5], [-0.1, 0.6, 0.15]]) {
    B.ell([s * (0.17 + k * 0.05), -0.2 + dy, -0.04], [0.03 + k * 0.1, 0.045, 0.02], '#FFFFFF', { rot: [0, 0, s * rz], seg: [7, 4] })
  }
  B.ell([s * 0.13, -0.27, -0.04], [0.035, 0.035, 0.03], '#FFD23F', { seg: [6, 4], outline: false })
})
const shoeFrog = (av) => shoePair(av, (B) => {
  foot(B, GREEN, '#3E8A44')
  B.limb([0, -0.1, 0.01], [0, -0.27, 0.025], 0.125, GREEN, { seg: [10, 6] })
  B.torus([0, -0.085, 0.01], 0.123, 0.024, '#E4F4B4', { seg: [3, 12] })
  for (const x of [-0.06, 0.06]) {
    B.ell([x, -0.25, 0.15], [0.05, 0.055, 0.05], GREEN, { seg: [7, 5] })
    B.ell([x, -0.245, 0.185], [0.036, 0.04, 0.025], '#FFFFFF', { seg: [6, 5], outline: false })
    B.ell([x, -0.245, 0.205], [0.016, 0.018, 0.01], '#1E1E1E', { seg: [4, 4], outline: false })
  }
})
const shoeClown = (av) => shoePair(av, (B) => {
  B.ell([0, -0.335, 0.14], [0.15, 0.1, 0.3], '#E8433F', { seg: [10, 6] })
  B.ell([0, -0.384, 0.14], [0.155, 0.032, 0.31], '#F6F0E0', { seg: [10, 4] })
  B.ell([0, -0.3, 0.38], [0.1, 0.09, 0.1], '#E8433F', { seg: [8, 6] })
  for (const [x, z] of [[-0.06, 0.1], [0.06, 0.22], [0, 0.0]]) B.ell([x, -0.265, z + 0.1], [0.032, 0.015, 0.032], '#FFD23F', { seg: [6, 4], outline: false })
  B.ell([0, -0.25, 0.0], [0.06, 0.045, 0.03], '#3E8EE8', { rot: [0, 0, 0.5], seg: [6, 4] })
})
const shoeChickFoot = (av) => shoePair(av, (B) => {
  // 병아리 얼굴 신발: 둥글둥글 노란 얼굴 + 작은 부리 + 동글 눈 + 볼터치 + 머리 깃
  const Y = '#FFE04A', YL = '#FFF08A', O = '#FF9A2E'
  B.ell([0, -0.325, 0.07], [0.148, 0.095, 0.2], Y, { seg: [10, 7] })
  B.ell([0, -0.376, 0.07], [0.152, 0.036, 0.21], '#F2C52A', { seg: [9, 4] })
  B.ell([0, -0.3, 0.255], [0.036, 0.022, 0.034], O, { seg: [6, 4] }) // 부리 위
  B.ell([0, -0.328, 0.255], [0.03, 0.016, 0.03], '#E5801E', { seg: [6, 4], outline: false }) // 부리 아래
  for (const x of [-0.07, 0.07]) {
    B.ell([x, -0.245, 0.215], [0.026, 0.034, 0.016], '#222222', { seg: [6, 5], outline: false })
    B.ell([x - 0.007, -0.235, 0.228], [0.008, 0.01, 0.006], '#FFFFFF', { seg: [4, 3], outline: false })
    B.ell([x * 1.75, -0.29, 0.2], [0.03, 0.02, 0.012], '#FFA5B5', { seg: [5, 4], outline: false })
    B.ell([x * 1.3, -0.205, 0.0], [0.05, 0.034, 0.05], YL, { seg: [6, 4], outline: false }) // 솜털 날개 깃
  }
  for (const [x, z, k] of [[0, 0.01, 1], [-0.03, 0.0, 0.8], [0.03, 0.0, 0.8]]) B.ell([x * 1.3, -0.215, z + 0.04], [0.016 * k, 0.05 * k, 0.016 * k], Y, { rot: [0, 0, x * 8], seg: [5, 4] }) // 머리 깃
})
const shoeDonut = (av) => shoePair(av, (B) => {
  const D = '#E3B27A', F = '#FF8FBE'
  B.ell([0, -0.345, 0.07], [0.11, 0.045, 0.16], D, { seg: [9, 5] })
  B.torus([0, -0.33, 0.07], 0.115, 0.095, D, { scale: [1.1, 1, 1.5], seg: [8, 22] })
  B.torus([0, -0.29, 0.07], 0.115, 0.088, F, { scale: [1.1, 1, 1.5], seg: [8, 22] })
  const cols = ['#FFFFFF', '#FFD23F', '#3E8EE8', '#58B65B', '#E8433F']
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    B.ell([Math.sin(a) * 0.126 * 1.1, -0.212, 0.07 + Math.cos(a) * 0.115 * 1.5], [0.018, 0.014, 0.04], cols[i % 5], { rot: [0, a * 1.7, 0.3], seg: [4, 3], outline: false })
  }
})
// ================= 악세서리 10 =================
const HE = { c: [0, 1.22, 0], r: [0.36, 0.345, 0.33] }
const faceOnly = (av, B) => {
  const list = []
  mount(list, av.userData.parts.faceFront, B.build())
  return result(list, [])
}
const backOnly = (av, B, extra = {}) => {
  const list = []
  mount(list, av.userData.parts.torso, B.build())
  return result(list, [], extra)
}
function frontRing(B, s, color, { R = 0.105, tube = 0.014, yaw = 0.42, lift = 0.12, scale = [1, 1, 1] } = {}) {
  const pitch = -0.02
  const d = [Math.sin(yaw * s) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw * s) * Math.cos(pitch)]
  const p = [0, 1, 2].map((i) => HE.c[i] + d[i] * HE.r[i] * (1 + lift))
  const n = new THREE.Vector3(d[0] / HE.r[0], d[1] / HE.r[1], d[2] / HE.r[2]).normalize()
  B.torus(p, R, tube, color, { quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), scale, seg: [5, 18], outline: false })
  return p
}
function accMustache(av) {
  const B = itemKit('mustache')
  for (const s of [-1, 1]) {
    frontRing(B, s, '#222222', { R: 0.1, tube: 0.016 })
    B.limb([s * 0.26, 1.22, 0.3], [s * 0.355, 1.22, 0.03], 0.011, '#222222', { seg: [6, 4], outline: false })
  }
  B.limb([-0.07, 1.23, 0.355], [0.07, 1.23, 0.355], 0.011, '#222222', { seg: [6, 4], outline: false })
  B.ell([0, 1.15, 0.37], [0.055, 0.05, 0.05], '#F2A58E', { seg: [7, 5] })
  for (const s of [-1, 1]) {
    B.ell([s * 0.085, 1.1, 0.365], [0.1, 0.04, 0.035], '#4A3226', { rot: [0, 0, -s * 0.28], seg: [8, 5] })
    B.ell([s * 0.17, 1.12, 0.34], [0.045, 0.03, 0.03], '#4A3226', { rot: [0, 0, s * 0.6], seg: [6, 4] })
  }
  return faceOnly(av, B)
}
function accClownNose(av) {
  const B = itemKit('clownnose')
  B.ell([0, 1.165, 0.385], [0.075, 0.075, 0.07], '#E8433F', { seg: [9, 7] })
  B.ell([-0.025, 1.19, 0.445], [0.022, 0.018, 0.012], '#FFFFFF', { seg: [5, 4], outline: false })
  return faceOnly(av, B)
}
function accHeartShades(av) {
  const B = itemKit('heartshades')
  for (const s of [-1, 1]) {
    B.decal(HE, SHAPES.heart(0.115), '#FF4F8A', { at: [s * 0.13, 1.235], lift: 0.05, rings: 2 })
    B.decal(HE, SHAPES.heart(0.06), '#FF9CBD', { at: [s * 0.13 - s * 0.02, 1.26], lift: 0.062, rings: 1 })
    B.limb([s * 0.255, 1.25, 0.3], [s * 0.355, 1.25, 0.03], 0.011, '#FF4F8A', { seg: [6, 4], outline: false })
  }
  B.limb([-0.03, 1.25, 0.39], [0.03, 1.25, 0.39], 0.012, '#FF4F8A', { seg: [6, 4], outline: false })
  return faceOnly(av, B)
}
function accSnorkel(av) {
  const B = itemKit('snorkel')
  const F = '#2F6FD0'
  for (const s of [-1, 1]) frontRing(B, s, F, { R: 0.12, tube: 0.03, yaw: 0.34, lift: 0.1 })
  B.limb([-0.04, 1.23, 0.372], [0.04, 1.23, 0.372], 0.026, F, { seg: [6, 4], outline: false })
  B.ell([0, 1.23, 0.37], [0.27, 0.11, 0.02], '#BFE6FF', { seg: [10, 5], outline: false })
  B.torus([0, 1.25, 0], 0.355, 0.022, '#1E4FA3', { scale: [1.0, 1, 0.93], seg: [4, 20] })
  B.limb([0.31, 1.22, 0.25], [0.36, 1.62, 0.1], 0.032, '#FFD23F', { seg: [7, 5] })
  B.ell([0.36, 1.64, 0.1], [0.05, 0.03, 0.05], '#E8433F', { seg: [6, 4] })
  B.ell([0.3, 1.2, 0.27], [0.05, 0.05, 0.05], '#E8433F', { seg: [6, 4] })
  return faceOnly(av, B)
}
function accShell(av) {
  const B = itemKit('turtle')
  const E = { c: [0, 0.65, -0.3], r: [0.25, 0.28, 0.13] }
  B.ell([0, 0.65, -0.27], [0.27, 0.3, 0.1], '#D9B56A', { seg: [10, 7] })
  B.ell(E.c, E.r, '#4C9A4A', { seg: [12, 8] })
  const hex = SHAPES.disc(0.075, 6)
  for (const [x, y] of [[0, 0.68], [-0.13, 0.58], [0.13, 0.58], [0, 0.5], [-0.1, 0.8], [0.1, 0.8]]) B.decal(E, hex, '#7FCB6A', { at: [x, y], lift: 0.012, side: -1, rings: 1 })
  B.ell([0, 0.37, -0.2], [0.06, 0.04, 0.06], '#4C9A4A', { seg: [6, 4] })
  return backOnly(av, B)
}
function accDino(av) {
  const G = '#6CC24A', O = '#FF9A3C', GL = '#8ED86B'
  const list = []
  // 등지느러미: 목 뒤에서 허리까지 점점 작아지는 둥근 삼각 판
  const B = itemKit('dinoback')
  const plates = [[0.92, 0.12], [0.8, 0.14], [0.67, 0.13], [0.54, 0.105], [0.43, 0.08]]
  plates.forEach(([y, h], i) => {
    B.ell([0, y, -0.285 - i * 0.004], [0.035, h, 0.1 + h * 0.2], O, { rot: [-0.25, 0, 0], seg: [5, 5] })
    B.ell([0, y - h * 0.5, -0.27], [0.055, 0.03, 0.06], GL, { seg: [5, 4], outline: false })
  })
  mount(list, av.userData.parts.torso, B.build())
  // 꼬리: 굵게 시작해 가늘어지는 초록 사슬 + 등에 작은 판
  const T = itemKit('dinotail')
  const P0 = [0, 0.42, -0.22], P1 = [0, 0.36, -0.5], P2 = [0, 0.2, -0.72]
  const N = 8
  for (let k = 0; k < N; k++) {
    const t = k / (N - 1), u = 1 - t
    const pt = [0, 1, 2].map((i) => u * u * P0[i] + 2 * u * t * P1[i] + t * t * P2[i])
    const r = 0.15 - 0.1 * t
    T.ell(pt, [r, r * 0.92, r * 1.1], G, { seg: [8, 6] })
    if (k > 0 && k < N - 1) T.ell([pt[0], pt[1] + r * 0.95, pt[2]], [0.03, r * 0.9, r * 0.9], O, { rot: [-0.3, 0, 0], seg: [5, 4] })
  }
  T.ell([0, 0.19, -0.77], [0.05, 0.05, 0.08], GL, { seg: [5, 4] })
  const tail = new THREE.Group()
  tail.add(T.build())
  av.userData.parts.torso.add(tail)
  list.push(tail)
  return result(list, [], { update: (t) => { tail.rotation.y = Math.sin(t * 3.2) * 0.22 } })
}
function accDevilTail(av) {
  const B = itemKit('devtail')
  const R = '#D83A4A'
  const P0 = [0, 0.38, -0.25], P1 = [0, 0.02, -0.7], P2 = [0.26, 0.42, -0.6]
  const N = 14
  for (let k = 0; k < N; k++) {
    const t = k / (N - 1), u = 1 - t
    const pt = [0, 1, 2].map((i) => u * u * P0[i] + 2 * u * t * P1[i] + t * t * P2[i])
    const r = 0.07 - 0.032 * t
    B.ell(pt, [r, r, r], R, { seg: [7, 5] })
  }
  // 하트 모양에 가까운 뾰족 끝(작은 화살촉): 가운데 + 양옆 두 덩어리 + 앞 뾰족
  const t = P2
  B.ell([t[0] + 0.02, t[1] + 0.08, t[2]], [0.06, 0.1, 0.03], R, { seg: [7, 5] })
  for (const s of [-1, 1]) B.ell([t[0] + 0.02 + s * 0.065, t[1] + 0.07, t[2]], [0.06, 0.09, 0.03], R, { rot: [0, 0, -s * 0.5], seg: [7, 5] })
  B.ell([t[0] + 0.02, t[1] + 0.2, t[2]], [0.04, 0.07, 0.03], R, { seg: [6, 5] })
  return backOnly(av, B)
}
function accBalloons(av) {
  const list = []
  const holder = new THREE.Group()
  const B = itemKit('balloons')
  const cols = ['#E8433F', '#FFD23F', '#3E8EE8', '#58B65B', '#FF6FA5']
  const spots = [[-0.36, 1.86, -0.4], [0.02, 2.02, -0.5], [0.38, 1.86, -0.4], [-0.12, 1.74, -0.62], [0.2, 1.76, -0.6]]
  spots.forEach((p, i) => {
    B.ell(p, [0.14, 0.17, 0.14], cols[i], { seg: [9, 7] })
    B.ell([p[0] - 0.05, p[1] + 0.07, p[2] + 0.08], [0.03, 0.04, 0.02], '#FFFFFF', { seg: [5, 4], outline: false })
    B.ell([p[0], p[1] - 0.18, p[2]], [0.025, 0.02, 0.025], cols[i], { seg: [5, 4], outline: false })
    B.limb([0, 0.72, -0.3], [p[0], p[1] - 0.19, p[2]], 0.005, '#E6E6E6', { seg: [4, 3], outline: false })
  })
  B.ell([0, 0.72, -0.3], [0.03, 0.03, 0.03], '#E6E6E6', { seg: [5, 4], outline: false })
  holder.add(B.build())
  av.userData.parts.torso.add(holder)
  list.push(holder)
  return result(list, [], { update: (t) => { holder.position.y = Math.sin(t * 2) * 0.03; holder.rotation.z = Math.sin(t * 1.3) * 0.04 } })
}
function accScallion(av) {
  const B = itemKit('scallion')
  const W = '#F6FAEA'
  // 등에 비스듬히 둘러멘 큰 대파: 흰 뿌리 → 연두 → 초록 잎, 뿌리 수염
  B.limb([-0.17, 0.26, -0.32], [0.0, 0.76, -0.34], 0.085, W, { seg: [8, 5] })
  B.limb([0.0, 0.76, -0.34], [0.22, 1.2, -0.32], 0.09, '#B8DE7A', { seg: [8, 5] })
  B.limb([0.22, 1.2, -0.32], [0.3, 1.46, -0.3], 0.07, '#4FA94D', { seg: [8, 5] })
  for (const [dx, dz] of [[-0.06, 0], [0.0, -0.05], [0.07, 0.05], [0.12, -0.02]]) B.limb([0.3, 1.44, -0.3], [0.3 + dx * 2.4, 1.82, -0.3 + dz * 2], 0.03, '#3E9A4D', { seg: [5, 4] })
  for (const dx of [-0.05, 0, 0.05]) B.limb([-0.17 + dx, 0.26, -0.32], [-0.2 + dx * 2, 0.16, -0.32], 0.01, '#E9E2C8', { seg: [4, 3], outline: false })
  B.torus([-0.04, 0.6, -0.33], 0.085, 0.012, '#C9D6A0', { quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0.28, 0.96, 0.05).normalize()), seg: [3, 10], outline: false })
  return backOnly(av, B)
}
function accChick(av) {
  const B = itemKit('chick')
  const Y = '#FFE04A'
  B.ell([0.37, 0.95, 0.03], [0.16, 0.145, 0.15], Y, { seg: [10, 8] })
  B.ell([0.38, 1.08, 0.08], [0.115, 0.105, 0.105], Y, { seg: [9, 7] })
  B.ell([0.385, 1.065, 0.195], [0.045, 0.028, 0.045], '#FF9A2E', { seg: [6, 4] })
  for (const dx of [-0.04, 0.04]) {
    B.ell([0.38 + dx, 1.1, 0.178], [0.022, 0.026, 0.014], '#222222', { seg: [5, 4], outline: false })
    B.ell([0.38 + dx * 1.7, 1.065, 0.17], [0.025, 0.016, 0.01], '#FFA5B5', { seg: [5, 4], outline: false })
  }
  B.ell([0.38, 1.185, 0.08], [0.03, 0.04, 0.03], '#FF5A5A', { seg: [5, 4], outline: false })
  B.ell([0.5, 0.96, 0.03], [0.04, 0.09, 0.07], '#F2C52A', { rot: [0, 0, -0.3], seg: [6, 5] })
  B.ell([0.37, 0.85, 0.02], [0.05, 0.03, 0.06], '#FF9A2E', { seg: [5, 4], outline: false })
  return backOnly(av, B)
}

export const ITEM_VISUALS = {
  hat_fun_onigiri: hatOnigiri,
  hat_fun_chicken: hatChicken,
  hat_fun_watermelon: hatWatermelon,
  hat_fun_egg: hatEgg,
  hat_fun_pizza: hatPizza,
  hat_fun_propeller: hatPropeller,
  hat_fun_unicorn: hatUnicorn,
  hat_fun_shark: hatShark,
  hat_fun_frog: hatFrog,
  hat_fun_duck: hatDuck,
  top_fun_frog: topFrog,
  top_fun_penguin: topPenguin,
  top_fun_watermelon: topWatermelon,
  top_fun_burger: topBurger,
  top_fun_bee: topBee,
  top_fun_cow: topCow,
  top_fun_box: topBox,
  top_fun_armor: topArmor,
  top_fun_rainbow: topRainbow,
  top_fun_duckcoat: topDuckCoat,
  bottom_fun_tutu: botTutu,
  bottom_fun_tube: botTube,
  bottom_fun_hero: botHero,
  bottom_fun_aloha: botAloha,
  bottom_fun_grass: botGrass,
  bottom_fun_tiger: botTiger,
  bottom_fun_clown: botClown,
  bottom_fun_disco: botDisco,
  bottom_fun_pajama: botPajama,
  bottom_fun_pirate: botPirate,
  shoes_fun_flippers: shoeFlippers,
  shoes_fun_bunny: shoeBunny,
  shoes_fun_bear: shoeBear,
  shoes_fun_rocket: shoeRocket,
  shoes_fun_roller: shoeRoller,
  shoes_fun_wings: shoeWings,
  shoes_fun_frog: shoeFrog,
  shoes_fun_clown: shoeClown,
  shoes_fun_chickfoot: shoeChickFoot,
  shoes_fun_donut: shoeDonut,
  acc_fun_mustache: accMustache,
  acc_fun_nose: accClownNose,
  acc_fun_heartshade: accHeartShades,
  acc_fun_snorkel: accSnorkel,
  acc_fun_shell: accShell,
  acc_fun_dino: accDino,
  acc_fun_tail: accDevilTail,
  acc_fun_balloons: accBalloons,
  acc_fun_scallion: accScallion,
  acc_fun_chick: accChick,
}
