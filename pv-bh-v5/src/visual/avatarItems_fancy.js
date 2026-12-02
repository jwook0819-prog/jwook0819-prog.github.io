// 캐릭터 아이템 M9: 화려 4 + 희귀 3 (총 7개). 아이템 id 는 avatar/avatarData.js 의 CATALOG 와 같다.
// 계약은 avatarItems_basic.js 와 같다: ITEM_VISUALS[id] = (av, helpers) => ({ covers, dispose, update? })
//   update(t) 는 선택: 요정 날개가 가볍게 팔랑거릴 때 호출하면 된다(t = 초). 안 불러도 정지 상태로 예쁘다.
// 도구: avatarItemKit.js 위에, 이 파일 안에 만든 작은 도구(휘어진 관 · 통통한 별 · 얇은 천 · 금속/발광 재질)를 얹었다.
//   - 일반 부품은 기본 키트로 만들고, 같은 파일의 커스텀 부품을 한 메시로 합친다(그리기 호출 최소화).
//   - 금속/발광(왕관·단추·별·보석)은 가벼운 공용 재질 2개(GOLD, GEM) — 추가 광원·텍스처·셰이더 없음.
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { avatarMaterials } from './avatarBody.js?v=21'
import { itemKit, SHAPES, ellZ, triCount } from './avatarItemKit.js?v=21'

// ---------- 공용 (basic 과 같은 방식) ----------
const SIDES = [[1, 'L'], [-1, 'R']]
const TORSO_SHELL = { c: [0, 0.62, 0], r: [0.28, 0.318, 0.262] }
const V = (a) => new THREE.Vector3(...a)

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
function sleeves(av, list, { t, r, color, cuff = null, cuffR = 0.085 }) {
  for (const [s, side] of SIDES) {
    const B = itemKit(`sleeve${side}`)
    B.limb([0, 0.045, -0.003], armPt(s, t), r, color, { seg: [9, 5] })
    B.ell([s * 0.004, 0.03, 0], [r * 1.06, r * 1.0, r * 1.06], color, { seg: [8, 5], outline: false }) // 어깨 덮개(팔 살이 어깨 위로 삐져나오지 않게)
    if (cuff) {
      const d = new THREE.Vector3(...armPt(s, 1)).normalize()
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d)
      B.torus(armPt(s, t - 0.02), cuffR, 0.02, cuff, { quat: q, seg: [4, 10] })
    }
    mount(list, av.userData.parts[`arm${side}`], B.build())
  }
}
const POKY_FRINGE = new Set(['hair_m1', 'hair_m3', 'hair_m4', 'hair_f2', 'hair_f4'])
const hatCovers = (av, extra = []) => ['hairCrown', ...(POKY_FRINGE.has(av.userData.hair) ? ['hairFringe'] : []), ...extra]
function straps(B, color) {
  for (const s of [-1, 1]) {
    B.decal(TORSO_SHELL, SHAPES.roundRect(0.03, 0.17), color, { at: [s * 0.135, 0.73], lift: 0.012, rings: 2 })
    B.decal(TORSO_SHELL, SHAPES.roundRect(0.03, 0.03), color, { at: [s * 0.13, 0.575], lift: 0.012 })
  }
}

// ---------- 재질 (공용, 가볍게) ----------
// GOLD: 약한 금속 광택 + 은은한 발광. 환경맵이 없어도 어둡지 않게 emissive 를 둔다.
// GEM : 보석·별빛용. 발광이 더 세고 매끈하다.   GLASS: 날개 막(반투명).
const MATS = {}
function fxMat(kind) {
  if (MATS[kind]) return MATS[kind]
  if (kind === 'gold') MATS.gold = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.28, emissive: new THREE.Color('#8A5E00'), emissiveIntensity: 0.55 })
  else if (kind === 'gem') MATS.gem = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.18, emissive: new THREE.Color('#FFFFFF'), emissiveIntensity: 0.42 })
  else if (kind === 'glass') MATS.glass = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false, roughness: 0.4, metalness: 0, emissive: new THREE.Color('#FFFFFF'), emissiveIntensity: 0.2 })
  return MATS[kind]
}
export function disposeFancyMaterials() {
  for (const k of Object.keys(MATS)) { MATS[k].dispose(); delete MATS[k] }
}

// ---------- 기하 도구 ----------
const _col = new THREE.Color()
// 정점 색 입히기 (키트와 같은 아래쪽 음영). color = '#RRGGBB' | THREE.Color | (x,y,z)=>색
function paint(g, color) {
  if (!g.attributes.normal) g.computeVertexNormals()
  const pos = g.attributes.position, nor = g.attributes.normal, n = pos.count
  const col = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    _col.set(typeof color === 'function' ? color(pos.getX(i), pos.getY(i), pos.getZ(i)) : color)
    const ny = nor.getY(i)
    const f = ny < 0 ? 1 + 0.14 * ny : 1 + 0.04 * ny
    col[i * 3] = Math.min(1, _col.r * f)
    col[i * 3 + 1] = Math.min(1, _col.g * f)
    col[i * 3 + 2] = Math.min(1, _col.b * f)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}
const eulQ = (rot) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))
function ellG(c, r, color, { rot = [0, 0, 0], quat = null, seg = [8, 5] } = {}) {
  const g = new THREE.SphereGeometry(1, seg[0], seg[1])
  g.deleteAttribute('uv')
  g.applyMatrix4(new THREE.Matrix4().compose(V(c), quat || eulQ(rot), V(r)))
  return paint(g, color)
}
function torusG(c, R, tube, color, { scale = [1, 1, 1], rot = [Math.PI / 2, 0, 0], seg = [4, 16] } = {}) {
  const g = new THREE.TorusGeometry(R, tube, seg[0], seg[1])
  g.deleteAttribute('uv')
  g.applyMatrix4(new THREE.Matrix4().compose(V(c), eulQ(rot), V(scale)))
  return paint(g, color)
}
function latheG(c, profile, color, { scale = [1, 1, 1], segs = 24 } = {}) {
  const g = new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(p[0], p[1])), segs)
  g.deleteAttribute('uv')
  g.applyMatrix4(new THREE.Matrix4().compose(V(c), new THREE.Quaternion(), V(scale)))
  return paint(g, color)
}
// 통통한 별(밋밋한 납작 별이 아니라 가장자리가 둥근 쿠션 별). 정면 +z, 중심 원점
function puffyStar(R, depth, { n = 5, inner = 0.5, color = '#FFD93D' } = {}) {
  const pts = SHAPES.star(R, inner, n).map((p) => new THREE.Vector2(p[0], p[1] + R * 0.06))
  let g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth, bevelEnabled: false, curveSegments: 1 })
  g.translate(0, 0, -depth / 2)
  g.deleteAttribute('uv')
  g.deleteAttribute('normal')
  g = mergeVertices(g, 1e-4)
  g.computeVertexNormals()
  return { g, color }
}
// 점 p 에 놓고 z 축이 nrm 을 향하게(위쪽은 up 근처) 돌려서 색까지 입힌 별 기하를 돌려준다
function starAt(star, p, nrm, up = [0, 1, 0], s = 1) {
  const z = V(nrm).normalize()
  const x = new THREE.Vector3().crossVectors(V(up), z)
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0)
  x.normalize()
  const y = new THREE.Vector3().crossVectors(z, x)
  const m = new THREE.Matrix4().makeBasis(x, y, z).multiply(new THREE.Matrix4().makeScale(s, s, s)).setPosition(V(p))
  const g = star.g.clone()
  g.applyMatrix4(m)
  return paint(g, star.color)
}
// 휘어진 관: rows = [{t0,t1,color}] 로 색 띠를 또렷하게 나눈다. 경로는 x=0 평면(yz)에 있다. 법선은 식으로 정확히 구해 이음새가 안 갈라진다.
function tubeRows(rows, pathFn, radiusFn, { radial = 12 } = {}) {
  const pos = [], nor = [], col = [], idx = []
  const A = new THREE.Vector3(1, 0, 0)
  const frame = (t) => {
    const e = 0.004
    const p1 = V(pathFn(Math.min(1, t + e))), p0 = V(pathFn(Math.max(0, t - e)))
    const T = p1.clone().sub(p0).normalize()
    const ds = p1.distanceTo(p0)
    const drds = (radiusFn(Math.min(1, t + e)) - radiusFn(Math.max(0, t - e))) / ds
    return { p: V(pathFn(t)), T, B: new THREE.Vector3(0, T.z, -T.y), r: radiusFn(t), drds }
  }
  let flip = null
  for (const row of rows) {
    const base = pos.length / 3
    _col.set(row.color)
    for (const t of [row.t0, row.t1]) {
      const f = frame(t)
      for (let j = 0; j < radial; j++) {
        const a = (j / radial) * Math.PI * 2
        const dir = A.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.B, Math.sin(a))
        const p = f.p.clone().addScaledVector(dir, f.r)
        const n = dir.clone().addScaledVector(f.T, -f.drds).normalize()
        pos.push(p.x, p.y, p.z)
        nor.push(n.x, n.y, n.z)
        const sh = n.y < 0 ? 1 + 0.14 * n.y : 1 + 0.04 * n.y
        col.push(Math.min(1, _col.r * sh), Math.min(1, _col.g * sh), Math.min(1, _col.b * sh))
      }
    }
    if (flip === null) { // 첫 삼각형의 방향이 법선과 같은지 한 번만 확인
      const P = (i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
      const a = base, b = base + 1, c = base + radial
      const fn = new THREE.Vector3().crossVectors(P(c).sub(P(a)), P(b).sub(P(a)))
      flip = fn.dot(new THREE.Vector3(nor[a * 3], nor[a * 3 + 1], nor[a * 3 + 2])) < 0
    }
    for (let j = 0; j < radial; j++) {
      const a = base + j, b = base + ((j + 1) % radial), c = base + radial + j, d = base + radial + ((j + 1) % radial)
      if (!flip) idx.push(a, c, b, b, c, d)
      else idx.push(a, b, c, b, d, c)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}

// 키트 + 커스텀 부품을 한 몸으로: kind 별로 메시 하나(+외곽선 하나)로 합친다.
//   body = 기본 옷 재질에 합침 / gold, gem, glass = 공용 효과 재질 / rim = 기본 재질이지만 따로(팔랑거릴 날개 테두리)
function xKit(name) {
  const kit = itemKit(name)
  const L = {}
  const put = (kind, g, outline = true) => {
    ;(L[kind] ||= []).push(g)
    if (outline) (L[kind + 'Line'] ||= []).push(g)
    return g
  }
  return {
    kit,
    body: (g, o = true) => put('body', g, o),
    rim: (g, o = false) => put('rim', g, o),
    gold: (g, o = true) => put('gold', g, o),
    gem: (g, o = false) => put('gem', g, o),
    glass: (g) => put('glass', g, false),
    build(opts) {
      const M = avatarMaterials()
      const grp = kit.build(opts)
      const bodyMesh = grp.getObjectByName(`${name}:body`)
      const lineMesh = grp.getObjectByName(`${name}:line`)
      const done = new Set()
      if (L.body) {
        const old = bodyMesh.geometry
        bodyMesh.geometry = mergeGeometries([old, ...L.body])
        old.dispose()
      }
      if (L.bodyLine) {
        if (lineMesh) {
          const old = lineMesh.geometry
          lineMesh.geometry = mergeGeometries([old, ...L.bodyLine])
          old.dispose()
        } else {
          const o = new THREE.Mesh(mergeGeometries(L.bodyLine), M.outline)
          o.name = `${name}:line`
          grp.add(o)
        }
      }
      const extra = { rim: () => M.body, gold: () => fxMat('gold'), gem: () => fxMat('gem'), glass: () => fxMat('glass') }
      for (const kind of Object.keys(extra)) {
        if (!L[kind]) continue
        const m = new THREE.Mesh(mergeGeometries(L[kind]), extra[kind]())
        m.name = `${name}:${kind}`
        grp.add(m)
        if (L[kind + 'Line']) {
          const o = new THREE.Mesh(mergeGeometries(L[kind + 'Line']), M.outline)
          o.name = `${name}:${kind}:line`
          grp.add(o)
        }
      }
      for (const arr of Object.values(L)) for (const g of arr) done.add(g)
      for (const g of done) g.dispose()
      return grp
    },
  }
}

// ======================= 화려 =======================

// ---------- 무지개 마법사 모자 ----------
function hatWizard(av) {
  const list = []
  const X = xKit('wizard')
  const K = X.kit
  const P1 = '#7357E3', P2 = '#5A41C6', YEL = '#FFD93D'
  K.dome([0, 0, 0], [0.425, 0.4, 0.43], P1, { cut: 0, seg: [16, 9] }) // 머리를 덮는 둥근 부분(비니와 같은 크기)
  K.ell([0, -0.012, 0], [0.53, 0.04, 0.54], P2, { seg: [16, 4] }) // 넓은 챙
  K.torus([0, 0.05, 0], 0.422, 0.032, YEL, { scale: [1, 1, 1.012], seg: [4, 16] }) // 노란 모자 띠
  const path = (t) => [0, 0.2 + 0.66 * t - 0.34 * t ** 3, -0.5 * t * t] // 위로 솟다가 뒤로 휘며 끝이 아래로 처진다
  const rad = (t) => Math.max(0.014, 0.36 * Math.pow(1 - t, 1.0))
  const RAINBOW = ['#FF5C5C', '#FF9F43', '#FFD93D', '#5BD66F', '#4DABF7', '#9B6BFF']
  const rows = RAINBOW.map((color, i) => ({ t0: (i * 0.3) / 6, t1: ((i + 1) * 0.3) / 6, color }))
  for (let i = 0; i < 5; i++) rows.push({ t0: 0.3 + i * 0.14, t1: 0.3 + (i + 1) * 0.14, color: P1 })
  X.body(tubeRows(rows, path, rad, { radial: 14 }))
  K.ell(path(1), [0.035, 0.035, 0.035], YEL, { seg: [6, 4] }) // 끝의 노란 방울
  // 별: 띠 앞의 큰 별 + 뿔에 흩뿌린 별
  const star = (R) => puffyStar(R, R * 0.4, { color: YEL })
  X.body(starAt(star(0.062), [0, 0.06, 0.445], [0, 0.05, 1], [0, 1, 0]))
  const spots = [[0.5, 270, 0.056], [0.66, 214, 0.05], [0.79, 326, 0.046], [0.9, 262, 0.04]]
  for (const [t, deg, R] of spots) {
    const e = 0.004
    const p = V(path(t)), T = V(path(t + e)).sub(V(path(t - e))).normalize()
    const B = new THREE.Vector3(0, T.z, -T.y)
    const a = (deg * Math.PI) / 180
    const dir = new THREE.Vector3(1, 0, 0).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a))
    X.body(starAt(star(R), p.addScaledVector(dir, rad(t) + 0.004).toArray(), dir.toArray(), T.toArray()))
  }
  mount(list, av.userData.parts.head, X.build({ position: [0, av.userData.hair === 'hair_f2' ? 1.5 : 1.31, -0.04], rotation: [-0.17, 0, 0] }))
  return result(list, hatCovers(av))
}

// ---------- 공룡 점퍼 ----------
function topDino(av) {
  const list = []
  const X = xKit('dino')
  const K = X.kit
  const G1 = '#5CC76F', G2 = '#3FA956', GL = '#D4F5B0', GS = '#A6DE82', OR = '#FFB547', EYEW = '#FFFFFF', EYE = '#2B1E4A'
  K.ell(TORSO_SHELL.c, TORSO_SHELL.r, G1, { seg: [12, 7] })
  K.bands(TORSO_SHELL.c, TORSO_SHELL.r, [{ a: fy(TORSO_SHELL, 0.4), b: 1, color: G2 }], { seg: [14, 2], scale: 1.005 }) // 아랫단
  K.decal(TORSO_SHELL, SHAPES.roundRect(0.115, 0.17), GL, { at: [0, 0.57], lift: 0.007, rings: 1 }) // 밝은 배
  for (const y of [0.64, 0.57, 0.5]) K.decal(TORSO_SHELL, SHAPES.roundRect(0.085, 0.009), GS, { at: [0, y], lift: 0.011, rings: 1 }) // 배 줄무늬
  for (const [x, y, R] of [[-0.19, 0.74, 0.03], [0.2, 0.66, 0.026], [-0.2, 0.55, 0.024], [0.17, 0.78, 0.022]]) K.decal(TORSO_SHELL, SHAPES.disc(R, 9), G2, { at: [x, y], lift: 0.007, rings: 1 }) // 점무늬
  // 목 뒤로 내린 공룡 머리 후드 + 눈
  K.ell([0, 0.92, -0.2], [0.23, 0.12, 0.16], G1, { rot: [-0.45, 0, 0], seg: [9, 5] })
  for (const s of [-1, 1]) {
    K.ell([s * 0.115, 0.985, -0.215], [0.05, 0.055, 0.03], EYEW, { rot: [-0.45, s * 0.35, 0], seg: [7, 5] })
    K.ell([s * 0.118, 0.99, -0.238], [0.028, 0.034, 0.02], EYE, { rot: [-0.45, s * 0.35, 0], seg: [6, 4], outline: false })
    K.ell([s * 0.108, 1.0, -0.246], [0.01, 0.012, 0.01], EYEW, { seg: [4, 3], outline: false })
  }
  // 등판 뿔(둥근 판): 등 표면에서 뒤-위로 솟는다
  const ys = [0.84, 0.76, 0.68, 0.6, 0.52], ks = [0.7, 0.9, 1, 0.9, 0.75]
  ys.forEach((y, i) => {
    const d = V([0, 0.55 + i * 0.05, -0.83]).normalize()
    const z = ellZ(TORSO_SHELL, 0, y, -1) + (TORSO_SHELL.r[2] * 0.0)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)
    const c = [0, y, z].map((v, k) => v + [0, 0, 0][k]).map((v, k) => v + d.toArray()[k] * 0.05 * ks[i] * 1.0)
    K.ell(c, [0.032 * ks[i], 0.085 * ks[i], 0.045 * ks[i]], OR, { quat: q, seg: [5, 4] })
  })
  // 꼬리: 등 아래에서 뒤로 뻗어 끝이 살짝 올라간다
  const tp = (t) => [0, 0.44 + 0.16 * t * t, -0.17 - 0.5 * t]
  const tr = (t) => 0.088 * Math.pow(1 - t, 0.9) + 0.016
  const trows = Array.from({ length: 5 }, (_, i) => ({ t0: i / 5, t1: (i + 1) / 5, color: G1 }))
  X.body(tubeRows(trows, tp, tr, { radial: 8 }))
  K.ell(tp(1), [0.02, 0.02, 0.02], G1, { seg: [5, 4] })
  for (const [t, k] of [[0.22, 1], [0.45, 0.8], [0.68, 0.6]]) {
    const p = tp(t)
    K.ell([0, p[1] + tr(t) * 0.95, p[2]], [0.022 * k, 0.04 * k, 0.03 * k], OR, { rot: [0.2, 0, 0], seg: [5, 4] })
  }
  mount(list, av.userData.parts.torso, X.build())
  sleeves(av, list, { t: 0.88, r: 0.094, color: G1, cuff: OR, cuffR: 0.087 })
  return result(list, ['underTop'])
}

// ---------- 고양이 슬리퍼 ----------
function shoeCat(av) {
  const list = []
  for (const [s, side] of SIDES) {
    const X = xKit(`cat${side}`)
    const K = X.kit
    const OG = '#FFB566', OD = '#F2924A', CR = '#FFF1DC', PK = '#FF8FA8', EYE = '#2B1E4A'
    K.ell([0, -0.328, 0.03], [0.13, 0.082, 0.15], OG, { seg: [8, 4] }) // 발등
    K.ell([0, -0.372, 0.04], [0.135, 0.036, 0.168], OD, { seg: [8, 3] }) // 밑창
    const H = { c: [0, -0.288, 0.135], r: [0.122, 0.092, 0.098] } // 고양이 얼굴
    K.ell(H.c, H.r, OG, { seg: [9, 6] })
    for (const e of [-1, 1]) {
      const ez = H.c[2] + H.r[2] * 0.62
      K.ell([e * 0.078, -0.208, 0.125], [0.042, 0.06, 0.024], OG, { rot: [0.12, 0, -e * 0.3], seg: [5, 3] }) // 귀
      K.ell([e * 0.077, -0.215, 0.14], [0.024, 0.036, 0.014], PK, { rot: [0.12, 0, -e * 0.3], seg: [5, 3], outline: false })
      const ex = e * 0.052
      K.ell([ex, -0.275, ellZ(H, ex, -0.275) - 0.003], [0.017, 0.024, 0.012], EYE, { seg: [5, 3], outline: false }) // 눈
      K.ell([ex - 0.004, -0.267, ellZ(H, ex, -0.267) + 0.005], [0.006, 0.007, 0.006], '#FFFFFF', { seg: [4, 3], outline: false })
      void ez
      for (const k of [-1, 1]) { // 수염
        const y = -0.306 + k * 0.011
        K.limb([e * 0.07, y, ellZ(H, e * 0.07, y) + 0.004], [e * 0.15, y + k * 0.016, ellZ(H, e * 0.11, y) - 0.012], 0.0035, '#7A4A2A', { seg: [3, 2], outline: false })
      }
    }
    K.ell([0, -0.31, ellZ(H, 0, -0.31) - 0.012], [0.05, 0.034, 0.03], CR, { seg: [6, 4], outline: false }) // 주둥이
    K.ell([0, -0.296, ellZ(H, 0, -0.296) + 0.002], [0.018, 0.012, 0.012], PK, { seg: [5, 3], outline: false }) // 코
    // 뒤꿈치의 짧은 꼬리
    const tp = (t) => [0, -0.335 + 0.1 * t * t, -0.07 - 0.1 * t]
    X.body(tubeRows(Array.from({ length: 4 }, (_, i) => ({ t0: i / 4, t1: (i + 1) / 4, color: i === 3 ? CR : OG })), tp, (t) => 0.034 * (1 - 0.3 * t), { radial: 6 }))
    mount(list, av.userData.parts[`leg${side}`], X.build())
    void s
  }
  return result(list, ['footL', 'footR'])
}

// ---------- 요정 날개 ----------
function wingGeos(s, root, a, L, W, ku, kd, phi, c0, c1, rimColor) {
  // 날개 윤곽(뾰족한 뿌리 + 둥근 끝의 물방울) → 닫힌 곡선
  const ctrl = []
  const N = 6
  const w = (t) => W * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.85)
  for (let i = 0; i <= N; i++) ctrl.push(new THREE.Vector3((L * i) / N, w(i / N) * ku, 0))
  for (let i = N - 1; i >= 1; i--) ctrl.push(new THREE.Vector3((L * i) / N, -w(i / N) * kd, 0))
  const pts = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal').getPoints(24)
  pts.pop()
  const ca = Math.cos(a), sa = Math.sin(a)
  const place = (px, py, sc) => { // 중심(L*0.45,0) 기준 확대 → a 만큼 회전 → s 로 좌우 반전
    const x0 = L * 0.45 + (px - L * 0.45) * sc, y0 = py * sc
    return new THREE.Vector2(s * (x0 * ca - y0 * sa), x0 * sa + y0 * ca)
  }
  let outer = pts.map((p) => place(p.x, p.y, 1))
  let inner = pts.map((p) => place(p.x, p.y, 0.74))
  if (s < 0) { outer = outer.reverse(); inner = inner.reverse() }
  const sh = new THREE.Shape(outer)
  sh.holes.push(new THREE.Path(inner))
  const m = new THREE.Matrix4().compose(V(root), eulQ([0, s * phi, 0]), V([1, 1, 1]))
  const fin = (g, color) => { g.deleteAttribute('uv'); g.applyMatrix4(m); return paint(g, color) }
  const R0 = V(root)
  const grad = (x, y, z) => _col.clone().set(c0).lerp(new THREE.Color(c1), Math.min(1, V([x, y, z]).distanceTo(R0) / L))
  const rim = fin(new THREE.ShapeGeometry(sh, 1), rimColor)
  const fill = fin(new THREE.ShapeGeometry(new THREE.Shape(inner), 1), grad)
  const tip = place(L * 0.9, 0, 1)
  return { rim, fill, tip: V([tip.x, tip.y, 0]).applyMatrix4(m) }
}
function accWings(av) {
  const list = []
  const X = xKit('wings')
  const K = X.kit
  for (const e of [-1, 1]) K.ell([e * 0.06, 0.74, -0.31], [0.062, 0.048, 0.03], '#FF8FC0', { rot: [0, 0, e * 0.35], seg: [7, 5] }) // 날개 묶음 리본
  K.ell([0, 0.74, -0.315], [0.03, 0.03, 0.026], '#FFD93D', { seg: [6, 4], outline: false })
  straps(K, '#FF8FC0')
  const star = puffyStar(0.045, 0.02, { n: 4, inner: 0.3, color: '#FFF3B0' })
  const defs = [
    // 위쪽 큰 날개, 아래쪽 작은 날개
    { root: [0.05, 0.78, -0.33], a: 0.8, L: 0.66, W: 0.2, ku: 1, kd: 0.75, phi: 0.65, c0: '#FFC4E8', c1: '#B9A6FF', rim: '#F58AD0' },
    { root: [0.05, 0.7, -0.33], a: -0.45, L: 0.5, W: 0.15, ku: 1, kd: 0.7, phi: 0.65, c0: '#FFD3EE', c1: '#9FE0FF', rim: '#7CC4F5' },
  ]
  for (const [s] of SIDES) {
    for (const d of defs) {
      const { rim, fill, tip } = wingGeos(s, [d.root[0] * s, d.root[1], d.root[2]], d.a, d.L, d.W, d.ku, d.kd, d.phi, d.c0, d.c1, d.rim)
      X.rim(rim)
      X.glass(fill)
      X.gem(starAt(star, tip.toArray(), [0, 0.15, -1], [0, 1, 0], d.L > 0.6 ? 1.1 : 0.9))
    }
  }
  const grp = X.build()
  // 날개 막·테두리·반짝이를 한 묶음으로: 이 묶음을 좌우로 살짝 접었다 펴면 팔랑거린다
  const flap = new THREE.Group()
  flap.name = 'wingsFlap'
  for (const n of ['rim', 'glass', 'gem', 'gem:line']) {
    const m = grp.getObjectByName(`wings:${n}`)
    if (m) flap.add(m)
  }
  grp.add(flap)
  mount(list, av.userData.parts.torso, grp)
  return result(list, [], { update: (t) => { flap.scale.x = 1 + 0.07 * Math.sin(t * 6); flap.rotation.z = 0.015 * Math.sin(t * 3) } })
}

// ======================= 희귀 =======================

// ---------- 반짝 별 왕관 ----------
const CROWN_R = { hair_m1: 0.37, hair_m2: 0.375, hair_m3: 0.455, hair_m4: 0.38, hair_f1: 0.39, hair_f2: 0.385, hair_f3: 0.39, hair_f4: 0.375 } // 머리형별 고리 반지름(머리카락 바깥을 감싸도록)
function hatCrown(av) {
  const list = []
  const X = xKit('crown')
  const K = X.kit
  const R = CROWN_R[av.userData.hair] || 0.38
  const Z = 0.93
  const GOLD = '#FFD24A', GOLD2 = '#FFE58A'
  // 최소 하나의 키트 부품이 필요하므로 보이지 않을 만큼 작은 점 하나(모자 띠 안쪽 그림자 역할의 어두운 금색 고리)
  K.torus([0, 0.005, 0], R - 0.012, 0.012, '#C99A1E', { scale: [1, 1, Z], seg: [3, 20], outline: false })
  // 금속 밴드(살짝 위로 벌어진다)
  X.gold(latheG([0, 0, 0], [[R - 0.012, 0], [R + 0.012, 0.0], [R + 0.022, 0.018], [R + 0.022, 0.108], [R + 0.014, 0.13], [R - 0.01, 0.13]], GOLD, { scale: [1, 1, Z], segs: 24 }))
  // 뾰족 장식 4개(둥근 끝) + 끝 진주
  for (const a of [72, -72, 144, -144]) {
    const r = (a * Math.PI) / 180
    const p = [Math.sin(r) * R, 0.175, Math.cos(r) * R * Z]
    X.gold(ellG(p, [0.056, 0.105, 0.042], GOLD, { rot: [0, r, 0], seg: [7, 5] }))
    X.gem(ellG([p[0], 0.285, p[2]], [0.026, 0.026, 0.026], '#FFF4C8', { seg: [6, 4] }))
  }
  // 앞쪽 큰 별
  X.gold(starAt(puffyStar(0.125, 0.055, { color: GOLD2 }), [0, 0.225, R * Z + 0.012], [0, 0.12, 1], [0, 1, 0]))
  X.gem(ellG([0, 0.225, R * Z + 0.052], [0.02, 0.02, 0.02], '#FFFFFF', { seg: [5, 4] }))
  // 밴드 보석
  const gems = [[0, '#FF5C8A', 0.034], [36, '#4DB8FF', 0.026], [-36, '#4DB8FF', 0.026], [108, '#FF5C8A', 0.026], [-108, '#FF5C8A', 0.026], [180, '#5BE0A8', 0.03]]
  for (const [a, color, k] of gems) {
    const r = (a * Math.PI) / 180
    X.gem(ellG([Math.sin(r) * (R + 0.024), 0.062, Math.cos(r) * (R + 0.024) * Z], [k, k * 1.15, k * 0.7], color, { rot: [0, r, 0], seg: [6, 4] }))
  }
  mount(list, av.userData.parts.head, X.build({ position: [0, av.userData.hair === 'hair_f2' ? 1.51 : 1.49, -0.04], rotation: [-0.1, 0, 0] }))
  return result(list, [])
}

// ---------- 별빛 망토 재킷 ----------
function capeGeo({ Th = 0.85, top = 0.88, thick = 0.022 }) {
  const us = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1]
  const vs = [0, 0.22, 0.44, 0.66, 0.84, 0.84, 1] // 0.84 가 두 번 = 금색 테두리 띠가 또렷하게
  const NAVY = '#2A3894', LINING = '#7B4FD6', TRIM = '#FFD24A'
  const surf = (u, v, inset) => {
    const th = u * Th
    const rx = 0.245 + 0.115 * Math.pow(v, 0.8) - inset
    const rz = 0.26 + 0.17 * Math.sqrt(Math.min(v / 0.15, 1)) + 0.06 * v - inset
    const Ln = 0.33 + 0.05 * Math.cos((u * Math.PI) / 2)
    return [rx * Math.sin(th), top - Ln * v, -rz * Math.cos(th)]
  }
  const pos = [], col = [], idx = []
  const nvv = vs.length
  const vi = (layer, i, j) => layer * us.length * nvv + i * nvv + j
  for (const [layer, inset] of [[0, 0], [1, thick]]) {
    us.forEach((u) => vs.forEach((v, j) => {
      pos.push(...surf(u, v, inset))
      _col.set(layer === 0 ? (j >= 5 ? TRIM : NAVY) : j >= 5 ? TRIM : LINING)
      col.push(_col.r, _col.g, _col.b)
    }))
  }
  const P = (i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
  const tri = (a, b, c, dir) => {
    const n = new THREE.Vector3().crossVectors(P(b).sub(P(a)), P(c).sub(P(a)))
    if (n.dot(dir) < 0) idx.push(a, c, b)
    else idx.push(a, b, c)
  }
  const quad = (a, b, c, d, dir) => { tri(a, b, c, dir); tri(b, d, c, dir) }
  for (let i = 0; i < us.length - 1; i++) {
    for (let j = 0; j < nvv - 1; j++) {
      if (vs[j] === vs[j + 1]) continue
      const o = vi(0, i, j), n = vi(0, i + 1, j), o2 = vi(0, i, j + 1), n2 = vi(0, i + 1, j + 1)
      const rad = P(o).add(P(n2)).multiplyScalar(0.5).setY(0)
      quad(o, n, o2, n2, rad)
      const ri = vi(1, i, j), rn = vi(1, i + 1, j), ri2 = vi(1, i, j + 1), rn2 = vi(1, i + 1, j + 1)
      quad(ri, rn, ri2, rn2, rad.clone().negate())
    }
  }
  for (let j = 0; j < nvv - 1; j++) { // 좌우 가장자리
    if (vs[j] === vs[j + 1]) continue
    for (const [i, sg] of [[0, -1], [us.length - 1, 1]]) {
      const dir = V(surf(us[i], vs[j], 0)).sub(V(surf(us[i] - sg * 0.2, vs[j], 0)))
      quad(vi(0, i, j), vi(1, i, j), vi(0, i, j + 1), vi(1, i, j + 1), dir)
    }
  }
  for (const [j, sg] of [[0, -1], [nvv - 1, 1]]) { // 위·아래 가장자리
    for (let i = 0; i < us.length - 1; i++) {
      const dir = V([0, sg === -1 ? 1 : -1, 0])
      quad(vi(0, i, j), vi(0, i + 1, j), vi(1, i, j), vi(1, i + 1, j), dir)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return { g, surf }
}
function topCape(av) {
  const list = []
  const X = xKit('cape')
  const K = X.kit
  const NAVY = '#2A3894', NAVY2 = '#1F2B72', YEL = '#FFD93D'
  K.ell(TORSO_SHELL.c, TORSO_SHELL.r, NAVY, { seg: [12, 7] })
  K.bands(TORSO_SHELL.c, TORSO_SHELL.r, [{ a: fy(TORSO_SHELL, 0.45), b: 1, color: NAVY2 }], { seg: [14, 2], scale: 1.005 }) // 아랫단
  K.decal(TORSO_SHELL, SHAPES.roundRect(0.011, 0.2), YEL, { at: [0, 0.65], lift: 0.007, rings: 1 }) // 앞여밈 금색 줄
  // 별무늬(작은 별 흩뿌리기)
  const sp = [[-0.13, 0.8, 0.03, YEL], [0.14, 0.77, 0.026, '#FFFFFF'], [-0.2, 0.66, 0.022, '#FFFFFF'], [0.2, 0.62, 0.03, YEL], [-0.11, 0.56, 0.028, YEL], [0.09, 0.52, 0.02, '#FFFFFF'], [-0.2, 0.5, 0.019, YEL]]
  for (const [x, y, R, c] of sp) K.decal(TORSO_SHELL, SHAPES.star(R), c, { at: [x, y], lift: 0.008, rings: 1 })
  // 목깃
  K.torus([0, 0.885, 0.0], 0.17, 0.042, NAVY2, { scale: [1, 1, 0.93], seg: [4, 16] })
  // 금색 테두리·단추 (금속 재질)
  X.gold(torusG([0, 0.91, 0], 0.172, 0.013, '#FFD24A', { scale: [1, 1, 0.93], seg: [3, 14] }))
  X.gold(torusG([0, 0.478, 0], 0.252, 0.014, '#FFD24A', { scale: [1, 1, 0.935], seg: [3, 16] }))
  for (const y of [0.77, 0.65, 0.53]) X.gold(ellG([0, y, ellZ(TORSO_SHELL, 0, y) + 0.012], [0.029, 0.029, 0.021], '#FFD24A', { seg: [5, 4] }))
  // 짧은 망토
  const { g: cg, surf } = capeGeo({})
  X.body(cg)
  const sv = (u, v) => { const p = V(surf(u, v, 0)); const pu = V(surf(u + 0.02, v, 0)).sub(p), pv = V(surf(u, v + 0.02, 0)).sub(p); const n = new THREE.Vector3().crossVectors(pu, pv).normalize(); if (n.dot(V([p.x, 0, p.z])) < 0) n.negate(); return { p: p.addScaledVector(n, 0.004), n, up: pv.clone().negate() } }
  for (const [u, v, R, n] of [[0, 0.3, 0.07, 5], [-0.5, 0.55, 0.05, 5], [0.5, 0.5, 0.058, 5], [-0.22, 0.74, 0.04, 4], [0.28, 0.76, 0.036, 4]]) {
    const o = sv(u, v)
    X.gold(starAt(puffyStar(R, R * 0.35, { n, inner: n === 4 ? 0.3 : 0.5, color: '#FFD93D' }), o.p.toArray(), o.n.toArray(), o.up.toArray()), false)
  }
  for (const u of [-1, 1]) { // 망토 윗모서리를 잡아 주는 금색 단추
    const o = sv(u, 0.0)
    X.gold(ellG(o.p.toArray(), [0.03, 0.03, 0.03], '#FFD24A', { seg: [5, 4] }))
  }
  mount(list, av.userData.parts.torso, X.build())
  sleeves(av, list, { t: 0.88, r: 0.094, color: NAVY, cuff: '#FFD24A', cuffR: 0.087 })
  return result(list, ['underTop'])
}

// ---------- 구름 운동화 ----------
function shoeCloud(av) {
  const list = []
  for (const [s, side] of SIDES) {
    const X = xKit(`cloud${side}`)
    const K = X.kit
    const W = '#FFFFFF', W2 = '#D6EBFF', SKY = '#74C3FF'
    K.ell([0, -0.322, 0.05], [0.13, 0.088, 0.17], W, { seg: [10, 6] }) // 발등
    K.ell([0, -0.368, 0.056], [0.14, 0.04, 0.188], W2, { seg: [10, 5] }) // 폭신한 밑창
    for (const e of [-1, 1]) for (const z of [0.0, 0.1]) K.ell([e * 0.128, -0.356, z + 0.01], [0.047, 0.045, 0.054], W2, { seg: [6, 4] }) // 옆 구름 덩어리
    K.ell([0, -0.35, 0.205], [0.065, 0.044, 0.052], W2, { seg: [6, 4] }) // 코 덩어리
    K.ell([0, -0.268, 0.09], [0.062, 0.03, 0.07], SKY, { seg: [7, 4], outline: false }) // 혀/끈 부분
    K.ell([0, -0.31, -0.115], [0.075, 0.055, 0.04], SKY, { seg: [7, 4], outline: false }) // 뒤꿈치 하늘색
    K.ell([0, -0.346, 0.056], [0.143, 0.016, 0.192], SKY, { seg: [10, 3], outline: false }) // 밑창 위 하늘색 선
    // 옆면의 반짝 별(발광) + 코 위 작은 반짝이
    X.gem(starAt(puffyStar(0.058, 0.024, { color: '#FFF0A0' }), [s * 0.145, -0.31, 0.03], [s, 0.05, 0], [0, 1, 0]))
    X.gem(starAt(puffyStar(0.04, 0.018, { n: 4, inner: 0.3, color: '#FFFFFF' }), [s * 0.07, -0.245, 0.18], [s * 0.25, 0.8, 0.5], [0, 1, 0]))
    mount(list, av.userData.parts[`leg${side}`], X.build())
  }
  return result(list, ['footL', 'footR'])
}

export const ITEM_VISUALS = {
  hat_fancy_wizard: hatWizard,
  top_fancy_dino: topDino,
  shoes_fancy_cat: shoeCat,
  acc_fancy_wings: accWings,
  hat_rare_crown: hatCrown,
  top_rare_cape: topCape,
  shoes_rare_cloud: shoeCloud,
}
export { triCount }
