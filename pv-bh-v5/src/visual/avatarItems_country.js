// 캐릭터 아이템: 나라 테마 8개 (M8). 아이템 id 는 avatar/avatarData.js 의 CATALOG 와 같다.
// 계약은 avatarItems_basic.js 와 같다: ITEM_VISUALS[id] = (av) => ({ covers, dispose }).
// 정중한 표현 원칙(PLAN 3-8): 실제 이름·실물 모양을 귀엽게 옮기되, 희화화·고정관념 소품·종교/의례 물품은 쓰지 않는다.
//  - 일본 유카타·한국 저고리: 여밈은 왼쪽 앞자락이 위(오른쪽 앞자락이 안쪽). 반대는 장례 형식이라 금지.
import * as THREE from 'three'
import { itemKit, SHAPES, ellZ } from './avatarItemKit.js?v=35'
import { avatarMaterials } from './avatarBody.js?v=35'

// ---------- 공용 (avatarItems_basic.js 와 같은 값. 그 파일은 고치지 않으므로 여기에 둔다) ----------
const SIDES = [[1, 'L'], [-1, 'R']]
const TORSO_SHELL = { c: [0, 0.62, 0], r: [0.28, 0.318, 0.262] }
const V3 = THREE.Vector3
const YAXIS = new V3(0, 1, 0)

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
const fy = (E, y) => Math.acos(Math.max(-1, Math.min(1, (y - E.c[1]) / E.r[1]))) / Math.PI
const armPt = (s, t) => [s * 0.03 * t, -0.27 * t, 0.025 * t]

const POKY_FRINGE = new Set(['hair_m1', 'hair_m3', 'hair_m4', 'hair_f2', 'hair_f4'])
const hatCovers = (av, extra = []) => ['hairCrown', ...(POKY_FRINGE.has(av.userData.hair) ? ['hairFringe'] : []), ...extra]

function shell(B, color, seg = [12, 7]) {
  B.ell(TORSO_SHELL.c, TORSO_SHELL.r, color, { seg })
}

// 소매: 어깨에서 팔 방향으로 t 만큼 가는 타원체. make(B, g) 에서 g = { c, r:[x,y,z], rot, len, hl } 로 색 띠·무늬를 올린다.
// 타원체의 +y 극은 손목 쪽을 향한다(bands 의 a=0 이 손목 쪽).
function sleeveEll(av, list, { t, r, make }) {
  for (const [s, side] of SIDES) {
    const A = new V3(0, 0.045, -0.003)
    const Bp = new V3(...armPt(s, t))
    const d = Bp.clone().sub(A)
    const len = d.length()
    const q = new THREE.Quaternion().setFromUnitVectors(YAXIS, d.clone().normalize())
    const e = new THREE.Euler().setFromQuaternion(q)
    const hl = len / 2 + r * 0.5
    const B = itemKit(`sleeve${side}`)
    make(B, { c: A.clone().add(Bp).multiplyScalar(0.5).toArray(), r: [r, hl, r], rot: [e.x, e.y, e.z], len, hl, s, q, end: Bp, start: A })
    mount(list, av.userData.parts[`arm${side}`], B.build())
  }
}
// 팔 축 방향 u(-1 어깨쪽 ~ 1 손목쪽)를 같은 간격 띠로 나눈다. colors 는 손목 쪽부터. 양 끝 띠는 극까지 이어진다.
function axisBands(colors, lo = -0.9, hi = 0.9) {
  const n = colors.length
  const ang = (u) => Math.acos(Math.max(-1, Math.min(1, u))) / Math.PI
  return colors.map((color, i) => {
    const u0 = hi - ((hi - lo) * i) / n
    const u1 = hi - ((hi - lo) * (i + 1)) / n
    return { a: i === 0 ? 0 : ang(u0), b: i === n - 1 ? 1 : ang(u1), color }
  })
}

// 타원체 표면에 붙일 납작한 띠(옷깃): p0→p1 을 폭 w 로. 긴 변을 잘게 나눠 표면을 따라간다.
function strip(p0, p1, w, step = 0.05) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1]
  const L = Math.hypot(dx, dy)
  const nx = -dy / L, ny = dx / L
  const k = Math.max(1, Math.round(L / step))
  const at = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2]
  const pt = (t, sg) => [p0[0] + dx * t + nx * (w / 2) * sg - at[0], p0[1] + dy * t + ny * (w / 2) * sg - at[1]]
  const pts = []
  for (let i = 0; i <= k; i++) pts.push(pt(i / k, -1))
  for (let i = k; i >= 0; i--) pts.push(pt(i / k, 1))
  return { at, pts }
}
// 여밈 옷깃: 캐릭터의 왼쪽(+x, 보는 사람 기준 오른쪽) 앞자락이 위. 위쪽 띠는 보는 사람 기준 오른쪽 위에서 왼쪽 아래로("/") 길게,
// 안쪽 띠는 왼쪽 위에서 오른쪽 아래로("\") 내려와 위쪽 띠 밑으로 들어간다.
function vCollar(B, E, { under, top, w = 0.05, yTop = 0.9, yEnd = 0.6 }) {
  const slope = 0.175 / 0.315 // x 변화 / y 변화
  const xTop = 0.075
  const xEnd = xTop - (yTop - yEnd) * slope
  const crossY = yTop - 0.15
  const xCross = xTop - (yTop - crossY) * slope
  const u = strip([-xTop, yTop], [xCross + 0.012, crossY - 0.012], w)
  B.decal(E, u.pts, under, { at: u.at, lift: 0.009, rings: 2 })
  const t = strip([xTop, yTop], [xEnd, yEnd], w)
  B.decal(E, t.pts, top, { at: t.at, lift: 0.013, rings: 2 })
}

// 둥근 가장자리를 가진 챙(회전체를 휘어 만든다). 키트에 없는 모양이라 이 파일에서 직접 만든다. 색·외곽선은 키트와 같은 방식.
// deform(x, y, z) → [x, y, z] 로 위로 말리거나 처지게 한다.
const BRIM_PROFILE = [[0.3, -0.012], [0.45, -0.022], [0.55, -0.012], [0.6, 0.014], [0.55, 0.038], [0.45, 0.042], [0.3, 0.034]] // 아랫면 안쪽 → 가장자리 → 윗면 안쪽
function addShaped(group, g, color, name) {
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  g.computeVertexNormals()
  const p = g.attributes.position
  const c = new THREE.Color(color)
  const col = new Float32Array(p.count * 3)
  const nor = g.attributes.normal
  for (let i = 0; i < p.count; i++) {
    const ny = nor.getY(i)
    const f = ny < 0 ? 1 + 0.14 * ny : 1 + 0.04 * ny
    col[i * 3] = Math.min(1, c.r * f)
    col[i * 3 + 1] = Math.min(1, c.g * f)
    col[i * 3 + 2] = Math.min(1, c.b * f)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const M = avatarMaterials()
  const body = new THREE.Mesh(g, M.body)
  body.name = name + ':body'
  const line = new THREE.Mesh(g, M.outline)
  line.name = name + ':line'
  group.add(body, line)
}
function addBrim(group, color, deform, { segs = 24, name = 'brim' } = {}) {
  const g = new THREE.LatheGeometry(BRIM_PROFILE.map((p) => new THREE.Vector2(p[0], p[1])), segs)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...deform(p.getX(i), p.getY(i), p.getZ(i)))
  addShaped(group, g, color, name)
}

// ============ 한국: 색동 한복 저고리 ============
function topJeogori(av) {
  const list = []
  const B = itemKit('jeogori')
  const BODY = '#FFE07C', HEM = '#FFD05A'
  const RED = '#E8574A', YEL = '#FFCB3D', GRN = '#4DB26B', WHT = '#FFFFFF', BLU = '#3F7FD6'
  shell(B, BODY)
  B.bands(TORSO_SHELL.c, TORSO_SHELL.r, [{ a: fy(TORSO_SHELL, 0.375), b: 1, color: HEM }], { seg: [12, 2], scale: 1.005 }) // 짧은 아랫단
  vCollar(B, TORSO_SHELL, { under: '#F2EDE0', top: '#FFFFFF', w: 0.058, yEnd: 0.62 })
  // 고름(옷고름 매듭): 가슴 앞 매듭과 늘어진 두 가닥
  const kx = -0.045, ky = 0.7
  const gz = (x, y) => ellZ(TORSO_SHELL, x, y)
  B.ell([kx, ky, gz(kx, ky) + 0.006], [0.034, 0.026, 0.02], RED, { seg: [8, 5] })
  B.ell([kx - 0.014, ky - 0.075, gz(kx - 0.014, ky - 0.075) + 0.004], [0.02, 0.07, 0.01], RED, { rot: [0, 0, -0.18], seg: [6, 4] })
  B.ell([kx + 0.025, ky - 0.08, gz(kx + 0.025, ky - 0.08) + 0.004], [0.02, 0.07, 0.01], BLU, { rot: [0, 0, 0.2], seg: [6, 4] })
  mount(list, av.userData.parts.torso, B.build())
  // 색동 소매 (어깨쪽 빨강 → 노랑 → 초록 → 하양 → 손목쪽 파랑)
  sleeveEll(av, list, {
    t: 0.9, r: 0.1,
    make(S, g) {
      S.ell(g.c, g.r.map((v) => v * 0.9), RED, { rot: g.rot, seg: [7, 4] }) // 외곽선용 속 껍데기
      S.bands(g.c, g.r, axisBands([BLU, WHT, GRN, YEL, RED]), { rot: g.rot, seg: [10, 2] })
    },
  })
  return result(list, ['underTop'])
}

// ============ 일본: 유카타 ============
const YK_SKIRT = [[0.245, 0.15], [0.256, 0.22], [0.268, 0.31], [0.28, 0.4], [0.276, 0.47]]
const YK_SKIRT_ZS = 0.93
const skirtR = (y) => {
  const P = YK_SKIRT
  for (let i = 0; i < P.length - 1; i++) {
    if (y >= P[i][1] && y <= P[i + 1][1]) {
      const f = (y - P[i][1]) / (P[i + 1][1] - P[i][1])
      return P[i][0] + (P[i + 1][0] - P[i][0]) * f
    }
  }
  return P[P.length - 1][0]
}
function topYukata(av) {
  const list = []
  const B = itemKit('yukata')
  const NAVY = '#5877C4', DEEP = '#3F5AA6', WHITE = '#FFFFFF', OBI = '#F28BA3', OBID = '#D96A86'
  shell(B, NAVY)
  vCollar(B, TORSO_SHELL, { under: '#E9EDF7', top: '#FFFFFF', yEnd: 0.585 })
  // 가슴의 하얀 작은 꽃 점무늬
  const dots = [[-0.17, 0.72, 0.034], [-0.13, 0.63, 0.026], [-0.2, 0.62, 0.022], [0.14, 0.78, 0.03], [0.2, 0.7, 0.024], [0.12, 0.63, 0.034], [0.19, 0.6, 0.02]]
  for (const [x, y, R] of dots) B.decal(TORSO_SHELL, SHAPES.disc(R, 10), WHITE, { at: [x, y], lift: 0.007, rings: 1 })
  // 오비(허리띠)
  B.lathe([0, 0, 0], [[0.292, 0.42], [0.302, 0.44], [0.302, 0.52], [0.296, 0.575], [0.287, 0.585]], OBI, { scale: [1, 1, 0.93], segs: 18 })
  // 등 뒤 오비 리본(나비 모양 매듭)
  const bz = -0.3
  B.ell([0, 0.505, bz - 0.01], [0.05, 0.06, 0.035], OBID, { seg: [7, 4] })
  for (const s of [-1, 1]) {
    B.ell([s * 0.13, 0.515, bz - 0.005], [0.12, 0.07, 0.028], OBI, { rot: [0, 0, s * 0.3], seg: [7, 4] })
    B.ell([s * 0.05, 0.37, bz - 0.01], [0.045, 0.12, 0.018], OBI, { rot: [0, 0, s * 0.16], seg: [5, 3] })
  }
  // 치마 부분(발목 위까지). 왼쪽 앞자락이 위가 되도록 겹친 줄이 보는 사람 기준 왼쪽에 보인다
  B.lathe([0, 0, 0], YK_SKIRT, NAVY, { scale: [1, 1, YK_SKIRT_ZS], segs: 20 })
  B.lathe([0, 0, 0], [[0.2465, 0.15], [0.2545, 0.19]], WHITE, { scale: [1.02, 1, YK_SKIRT_ZS * 1.02], segs: 20, outline: false }) // 아랫단 하얀 선
  const seam = [0.46, 0.38, 0.3, 0.22, 0.155].map((y, i) => {
    const x = -0.05 - i * 0.012
    const R = skirtR(y)
    const z = YK_SKIRT_ZS * Math.sqrt(Math.max(0.0004, R * R - x * x)) + 0.004
    return [x, y, z]
  })
  for (let i = 0; i < seam.length - 1; i++) B.limb(seam[i], seam[i + 1], 0.007, DEEP, { seg: [5, 3], outline: false })
  // 치마 위 작은 꽃무늬
  for (const [ph, y] of [[0.5, 0.42], [0.95, 0.33], [-0.05, 0.3], [0.35, 0.2], [0.8, 0.19], [-0.45, 0.25], [-0.85, 0.36], [0.05, 0.4]]) {
    const R = skirtR(y)
    const p = [R * Math.sin(ph) + 0, y, YK_SKIRT_ZS * R * Math.cos(ph) + 0.003]
    const n = new V3(Math.sin(ph), 0.12, Math.cos(ph) / YK_SKIRT_ZS).normalize()
    // 이음선 오른쪽 아래에 겹치지 않게 이음선 근처(x -0.05~-0.1)는 건너뛴다
    if (Math.abs(p[0] + 0.07) < 0.045 && p[2] > 0) continue
    B.ell(p, [0.026, 0.026, 0.008], WHITE, { quat: new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), n), seg: [8, 2], outline: false })
  }
  mount(list, av.userData.parts.torso, B.build())
  // 넓은 소매
  sleeveEll(av, list, {
    t: 0.78, r: 0.108,
    make(S, g) {
      S.ell(g.c, g.r, NAVY, { rot: g.rot, seg: [10, 6] })
      S.bands(g.c, g.r, [{ a: 0, b: 0.16, color: DEEP }], { rot: g.rot, seg: [10, 1], scale: 1.004 }) // 손목 끝 짙은 단
    },
  })
  return result(list, ['underTop', 'underBottom'])
}

// ============ 프랑스: 베레모 ============
function hatBeret(av) {
  const list = []
  const B = itemKit('beret')
  const RED = '#D04545', BAND = '#8F2F36', STEM = '#6E2229'
  B.dome([0, 0, 0], [0.405, 0.24, 0.415], BAND, { cut: 0.22, seg: [14, 8] }) // 머리를 덮는 속(안감)
  B.ell([0.02, 0.075, 0.0], [0.47, 0.2, 0.465], RED, { rot: [0, 0, -0.1], seg: [16, 8] }) // 납작하게 부푼 베레
  B.torus([0, -0.045, 0], 0.4, 0.034, BAND, { scale: [1.0, 1.0, 1.04], seg: [4, 18] }) // 이마에 닿는 가죽 띠
  B.ell([0.015, 0.275, 0], [0.03, 0.036, 0.03], STEM, { seg: [7, 5] }) // 꼭지
  mount(list, av.userData.parts.head, B.build({ position: [0.01, 1.33, -0.03], rotation: [-0.2, 0, -0.17] }))
  return result(list, hatCovers(av))
}

// ============ 미국: 카우보이 모자 ============
function hatCowboy(av) {
  const list = []
  const B = itemKit('cowboy')
  const TAN = '#C98B4E', TAND = '#B57A41', BAND = '#6B4426', GOLD = '#F2C34B'
  B.dome([0, 0, 0], [0.37, 0.3, 0.38], TAN, { cut: 0.08, seg: [16, 9] })
  // 윗면 앞에서 뒤로 가는 오목한 주름
  for (let i = 0; i < 6; i++) {
    const a0 = -1.0 + i * 0.4, a1 = a0 + 0.4
    B.limb([0, 0.3 * Math.cos(a0) * 0.99 + 0.004, 0.38 * Math.sin(a0) * 0.99], [0, 0.3 * Math.cos(a1) * 0.99 + 0.004, 0.38 * Math.sin(a1) * 0.99], 0.016, TAND, { seg: [5, 3], outline: false })
  }
  B.torus([0, 0.035, 0], 0.376, 0.034, BAND, { scale: [1, 1, 1.03], seg: [4, 18] })
  B.ell([0, 0.035, 0.405], [0.034, 0.03, 0.012], GOLD, { seg: [7, 4], outline: false }) // 작은 버클
  const hat = B.build({ position: [0, av.userData.hair === 'hair_f2' ? 1.5 : 1.37, -0.02] })
  // 챙: 좌우가 위로 말려 올라가고 앞뒤는 살짝 처진다
  addBrim(hat, TAND, (x, y, z) => [x * 1.02, y + 0.17 * (x / 0.6) ** 2 - 0.045 * (z / 0.6) ** 2 - 0.04, z * 0.93], { name: 'cowboy_brim' })
  mount(list, av.userData.parts.head, hat)
  return result(list, hatCovers(av))
}

// ============ 브라질: 노랑 축구 유니폼 ============
function topJersey(av) {
  const list = []
  const B = itemKit('jersey')
  const Y = '#FFD93B', G = '#2E9B57'
  shell(B, Y)
  B.bands(TORSO_SHELL.c, TORSO_SHELL.r, [{ a: 0, b: fy(TORSO_SHELL, 0.885), color: G }], { seg: [12, 1], scale: 1.004 }) // 목둘레 초록 깃
  // 앞 V 목 초록 깃
  const L = strip([-0.085, 0.915], [0.0, 0.775], 0.04, 0.04)
  const R = strip([0.0, 0.775], [0.085, 0.915], 0.04, 0.04)
  B.decal(TORSO_SHELL, L.pts, G, { at: L.at, lift: 0.008, rings: 2 })
  B.decal(TORSO_SHELL, R.pts, G, { at: R.at, lift: 0.008, rings: 2 })
  // 가슴 오른쪽에 작은 둥근 배지(초록 바탕에 노란 별). 번호는 넣지 않는다
  B.decal(TORSO_SHELL, SHAPES.disc(0.052, 14), G, { at: [0.115, 0.75], lift: 0.007, rings: 1 })
  B.decal(TORSO_SHELL, SHAPES.star(0.034), '#FFE86B', { at: [0.115, 0.75], lift: 0.011, rings: 1 })
  mount(list, av.userData.parts.torso, B.build())
  sleeveEll(av, list, {
    t: 0.5, r: 0.097,
    make(S, g) {
      S.ell(g.c, g.r, Y, { rot: g.rot, seg: [9, 5] })
      S.torus(armPt(g.s, 0.5), 0.098, 0.03, G, { quat: new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), new V3(...armPt(g.s, 1)).normalize()), seg: [4, 12] }) // 초록 소매 단
    },
  })
  return result(list, ['underTop'])
}

// ============ 호주: 부시 모자 ============
function hatBush(av) {
  const list = []
  const B = itemKit('bush')
  const KH = '#C9AC6E', KHD = '#B89A5A', BAND = '#5A3D26', CORD = '#7A5A3A'
  B.dome([0, 0, 0], [0.4, 0.31, 0.405], KH, { cut: 0.08, seg: [16, 9] })
  for (let i = 0; i < 5; i++) { // 윗면 앞뒤로 가는 부드러운 주름
    const a0 = -0.8 + i * 0.4, a1 = a0 + 0.4
    B.limb([0, 0.31 * Math.cos(a0) * 0.99 + 0.004, 0.405 * Math.sin(a0) * 0.99], [0, 0.31 * Math.cos(a1) * 0.99 + 0.004, 0.405 * Math.sin(a1) * 0.99], 0.014, KHD, { seg: [5, 3], outline: false })
  }
  B.torus([0, 0.035, 0], 0.4, 0.04, BAND, { scale: [1, 1, 1.02], seg: [4, 18] })
  // 챙: 넓은 챙, 캐릭터 왼쪽(+x) 한쪽이 위로 젖혀짐
  // 턱끈: 양 옆으로 흘러내리는 끈과 작은 나무 구슬
  for (const s of [-1, 1]) {
    const pts = [[0.37, -0.05, 0.06], [0.35, -0.2, 0.08], [0.28, -0.36, 0.1], [0.2, -0.46, 0.14]]
    for (let i = 0; i < pts.length - 1; i++) B.limb([s * pts[i][0], pts[i][1], pts[i][2]], [s * pts[i + 1][0], pts[i + 1][1], pts[i + 1][2]], 0.012, CORD, { seg: [5, 3], outline: false })
    B.ell([s * 0.3, -0.33, 0.1], [0.022, 0.026, 0.022], BAND, { seg: [6, 4], outline: false })
  }
  const hat = B.build({ position: [0, av.userData.hair === 'hair_f2' ? 1.5 : 1.37, -0.02] })
  // 챙: 넓고 둥글게, 캐릭터 왼쪽(+x)만 위로 접혀 올라간다
  addBrim(hat, KHD, (x, y, z) => {
    const t = Math.max(0, (x - 0.15) / 0.45)
    return [(x - 0.1 * t * t) * 0.97, y - 0.04 + 0.24 * t * t - 0.025 * (z / 0.6) ** 2, z * 0.97]
  }, { name: 'bush_brim' })
  mount(list, av.userData.parts.head, hat)
  return result(list, hatCovers(av))
}

// ============ 뉴질랜드: 양털 비니 ============
// 구름 같은 몽실한 털: 매끈한 반구·고리·방울의 표면을 물결처럼 부풀려 만든다(작은 덩어리를 따로 붙이지 않아 삼각형이 적다)
function wavy(g, k, f1, f2, taper = null) {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const l = Math.hypot(x, y, z) || 1
    const ph = Math.atan2(x, z), th = Math.acos(Math.max(-1, Math.min(1, y / l)))
    const t = taper ? taper(th) : 1
    const m = 1 + t * k * (Math.sin(f1 * ph) * Math.cos(f2 * th) + 0.6 * Math.sin((f1 + 3) * ph + 2) * Math.sin((f2 + 1) * th))
    p.setXYZ(i, x * m, y * m, z * m)
  }
}
function hatWool(av) {
  const list = []
  const C1 = '#FFF3DC', C3 = '#FFF9EA', C2 = '#F4E1BE'
  const hat = new THREE.Group() // 키트 없이 직접 만든 메시만 담는다
  hat.name = 'wool_beanie'
  hat.position.set(0, 1.405, -0.04)
  hat.rotation.set(-0.12, 0, 0)
  // 몸통: 크림색 물결 반구
  const dome = new THREE.SphereGeometry(1, 16, 9, 0, Math.PI * 2, 0, Math.PI / 2 + 0.17)
  wavy(dome, 0.085, 5, 3, (th) => Math.max(0, Math.min(1, (1.75 - th) / 0.4)))
  dome.scale(0.425, 0.4, 0.43)
  addShaped(hat, dome, C1, 'wool_dome')
  // 접어 올린 털 단: 부푼 고리
  const cuff = new THREE.TorusGeometry(0.4, 0.062, 7, 20)
  cuff.rotateX(Math.PI / 2)
  {
    const p = cuff.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const u = Math.atan2(x, z)
      const cx = Math.sin(u) * 0.4, cz = Math.cos(u) * 0.4
      const v = Math.atan2(y, Math.hypot(x, z) - 0.4)
      const m = 1 + 0.22 * Math.sin(8 * u) * Math.cos(3 * v)
      p.setXYZ(i, cx + (x - cx) * m, y * m, cz + (z - cz) * m)
    }
  }
  cuff.scale(1.04, 1, 1.04)
  cuff.translate(0, -0.03, 0)
  addShaped(hat, cuff, C3, 'wool_cuff')
  // 꼭대기 큰 방울
  const pom = new THREE.SphereGeometry(1, 10, 7)
  wavy(pom, 0.14, 4, 3)
  pom.scale(0.12, 0.11, 0.12)
  pom.translate(0, 0.43, 0)
  addShaped(hat, pom, C3, 'wool_pom')
  void C2
  mount(list, av.userData.parts.head, hat)
  return result(list, hatCovers(av))
}

// ============ 캐나다: 빨간 체크 셔츠 ============
function topPlaid(av) {
  const list = []
  const B = itemKit('plaid_shirt')
  const RED = '#DC3A32', DARK = '#2E2626', REDD = '#B22A24'
  const E = TORSO_SHELL
  shell(B, RED)
  // 빨강 바탕에 검정 가로·세로 굵은 줄
  const rows = [0.84, 0.69, 0.54, 0.39].map((y) => ({ a: fy(E, y + 0.022), b: fy(E, y - 0.022), color: DARK }))
  B.bands(E.c, E.r, rows, { seg: [14, 1], scale: 1.005 })
  const cols = []
  for (let k = 0; k < 8; k++) {
    const c = -Math.PI + (k + 0.5) * ((Math.PI * 2) / 8)
    cols.push({ a: c - 0.11, b: c + 0.11, ta: fy(E, 0.925), tb: fy(E, 0.33), color: DARK })
  }
  B.vbands(E.c, E.r, cols, { seg: [2, 4], scale: 1.006 })
  // 앞 단추 줄과 단추 3개
  B.decal(E, SHAPES.roundRect(0.011, 0.285), REDD, { at: [0, 0.62], lift: 0.013, rings: 1 })
  for (const y of [0.8, 0.65, 0.5]) B.decal(E, SHAPES.disc(0.019, 8), '#FFF0D2', { at: [0, y], lift: 0.018, rings: 1 })
  // 접힌 깃
  for (const s of [-1, 1]) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, s * 0.2, s * 0.65))
    B.ell([s * 0.075, 0.905, ellZ(E, s * 0.075, 0.905) + 0.012], [0.075, 0.032, 0.026], REDD, { quat: q, seg: [7, 4] })
  }
  mount(list, av.userData.parts.torso, B.build())
  // 걷어 올린 소매: 체크 소매 + 접은 단
  sleeveEll(av, list, {
    t: 0.55, r: 0.097,
    make(S, g) {
      S.ell(g.c, g.r, RED, { rot: g.rot, seg: [9, 5] })
      S.bands(g.c, g.r, [{ a: 0.3, b: 0.4, color: DARK }, { a: 0.62, b: 0.72, color: DARK }], { rot: g.rot, seg: [9, 1], scale: 1.005 })
      const cl = []
      for (let k = 0; k < 4; k++) {
        const c = -Math.PI + (k + 0.5) * ((Math.PI * 2) / 4)
        cl.push({ a: c - 0.12, b: c + 0.12, ta: 0.2, tb: 0.85, color: DARK })
      }
      S.vbands(g.c, g.r, cl, { rot: g.rot, seg: [2, 2], scale: 1.006 })
      const d = new V3(...armPt(g.s, 1)).normalize()
      const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), d)
      S.torus(armPt(g.s, 0.53), 0.088, 0.03, REDD, { quat: q, seg: [4, 10] }) // 접은 소매 단
    },
  })
  return result(list, ['underTop'])
}

export const ITEM_VISUALS = {
  top_kr_jeogori: topJeogori,
  top_jp_yukata: topYukata,
  hat_fr_beret: hatBeret,
  hat_us_cowboy: hatCowboy,
  top_br_jersey: topJersey,
  hat_au_bush: hatBush,
  hat_nz_wool: hatWool,
  top_ca_plaid: topPlaid,
}
