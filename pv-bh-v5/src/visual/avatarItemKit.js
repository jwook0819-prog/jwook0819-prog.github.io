// 캐릭터 아이템 조립 도구 (M7~M9 디자이너 공용). avatarItems_*.js 가 이것으로 옷·모자·가방 메시를 만든다.
// 몸(avatarBody.js)과 같은 방식: 코드로만 만들고(텍스처 0장) 정점 색 + 후광 외곽선, 재질은 몸과 같은 공용 재질(avatarMaterials).
// 좌표는 avatarBody 와 같다(발바닥 y=0, 정면 +z, 캐릭터의 왼쪽이 +x). 아이템을 붙이는 부모는 av.userData.parts 의 그룹이다.
//   head/headTop/faceFront: 머리(좌표는 월드와 같다)   torso: 몸통(숨쉬기로 늘어남)   armL/armR: 원점 = 어깨   legL/legR: 원점 = 엉덩이 관절
//
//   const B = itemKit('cap')
//   B.ell(c, r, color, { rot, seg, outline })               타원체(기본 분할 10x6)
//   B.dome(c, r, color, { cut, rot, seg })                  타원체 윗부분만(아래가 열린 모자 껍데기. cut = 적도에서 더 내려가는 각도)
//   B.bands(c, r, [{ a, b, color }], { rot, seg })          위→아래 각도 비율(0~1)로 띠 색을 나눈 타원체(줄무늬·체크)
//   B.vbands(c, r, [{ a, b, color }], { rot, seg, scale })  세로(경도) 띠 조각: 체크의 세로줄 등
//   B.torus(c, R, tube, color, { rot, scale, seg })         고리(모자 띠·소매 끝)
//   B.limb(a, b, r, color, { w })                           두 점을 잇는 둥근 막대(소매·바짓가랑이)
//   B.lathe(c, profile, color, { pleat, scale })            회전체(치마): profile = [[반지름, y], ...]
//   B.decal(E, pts, color, { at, lift, side })              타원체 표면에 붙는 납작한 무늬(별·하트): pts = 2D 다각형(반시계)
//   B.build({ position, rotation, scale }) → THREE.Group   (본체 메시 + 외곽선 메시)
//
// 색: '#RRGGBB' 문자열. 아래쪽을 어둡게 하는 음영은 몸과 같다.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { avatarMaterials } from './avatarBody.js?v=32'

const _c = new THREE.Color()
const V = (a) => new THREE.Vector3(...a)
const Y = new THREE.Vector3(0, 1, 0)

export function itemKit(name, { metal = false } = {}) {
  const all = []
  const lines = []
  const mat = (pos, quat, scale) => new THREE.Matrix4().compose(pos, quat, scale)
  const eul = (rot) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))

  function push(geo, color, m, outline = true) {
    const g = geo.clone()
    g.deleteAttribute('uv')
    if (!g.attributes.normal) g.computeVertexNormals()
    g.applyMatrix4(m)
    _c.set(color)
    const n = g.attributes.position.count
    const col = new Float32Array(n * 3)
    const nor = g.attributes.normal
    for (let i = 0; i < n; i++) {
      const ny = nor.getY(i)
      const f = ny < 0 ? 1 + 0.14 * ny : 1 + 0.04 * ny
      col[i * 3] = Math.min(1, _c.r * f)
      col[i * 3 + 1] = Math.min(1, _c.g * f)
      col[i * 3 + 2] = Math.min(1, _c.b * f)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    all.push(g)
    if (outline) lines.push(g)
    return g
  }
  const sph = {}
  const sphere = (w, h, t0 = 0, tl = Math.PI, p0 = 0, pl = Math.PI * 2) => {
    const k = [w, h, t0, tl, p0, pl].join('_')
    return (sph[k] ||= new THREE.SphereGeometry(1, w, h, p0, pl, t0, tl))
  }

  const B = {
    ell(c, r, color, { rot = [0, 0, 0], quat = null, seg = [10, 6], outline = true } = {}) {
      push(sphere(seg[0], seg[1]), color, mat(V(c), quat || eul(rot), V(r)), outline)
    },
    dome(c, r, color, { cut = 0.15, rot = [0, 0, 0], seg = [16, 9], outline = true } = {}) {
      const tl = Math.PI / 2 + cut
      push(sphere(seg[0], Math.max(3, Math.round(seg[1] * (tl / Math.PI))), 0, tl), color, mat(V(c), eul(rot), V(r)), outline)
    },
    // 위 극(0)에서 아래 극(1)까지의 비율로 띠를 나눈다. 띠마다 정점을 따로 둬 경계가 또렷하다
    bands(c, r, list, { rot = [0, 0, 0], seg = [14, 1], outline = false, scale = 1 } = {}) {
      for (const b of list) push(sphere(seg[0], seg[1], b.a * Math.PI, (b.b - b.a) * Math.PI), b.color, mat(V(c), eul(rot), V(r).multiplyScalar(scale)), outline)
    },
    // 세로 조각: a, b = 정면(+z)에서 오른쪽(+x)으로 도는 각도(라디안). 조각의 위아래 범위는 ta~tb (0~1)
    vbands(c, r, list, { rot = [0, 0, 0], seg = [3, 6], outline = false, scale = 1 } = {}) {
      for (const b of list) {
        const t0 = (b.ta ?? 0) * Math.PI, t1 = (b.tb ?? 1) * Math.PI
        // SphereGeometry: x = -cos(phi) sin(theta), z = sin(phi) sin(theta) → 정면(+z)은 phi=π/2, +x 쪽으로 갈수록 phi 증가
        push(sphere(seg[0], seg[1], t0, t1 - t0, Math.PI / 2 + b.a, b.b - b.a), b.color, mat(V(c), eul(rot), V(r).multiplyScalar(scale)), outline)
      }
    },
    torus(c, R, tube, color, { rot = [Math.PI / 2, 0, 0], quat = null, scale = [1, 1, 1], seg = [5, 18], outline = true } = {}) {
      push(new THREE.TorusGeometry(R, tube, seg[0], seg[1]), color, mat(V(c), quat || eul(rot), V(scale)), outline)
    },
    limb(a, b, r, color, { w = r, seg = [10, 6], outline = true } = {}) {
      const A = V(a), Bv = V(b)
      const len = A.distanceTo(Bv)
      const q = new THREE.Quaternion().setFromUnitVectors(Y, Bv.clone().sub(A).normalize())
      push(sphere(seg[0], seg[1]), color, mat(A.clone().add(Bv).multiplyScalar(0.5), q, new THREE.Vector3(w, len / 2 + r * 0.5, r)), outline)
    },
    // 회전체: profile 점은 [반지름, y] (아래→위 순서). pleat = [주름 수, 깊이] 주름 치마. scale = [x, 1, z] 타원 비율
    lathe(c, profile, color, { pleat = null, scale = [1, 1, 1], segs = 24, flip = false, outline = true } = {}) {
      const pts = profile.map((p) => new THREE.Vector2(p[0], p[1]))
      const g = new THREE.LatheGeometry(pts, segs)
      if (pleat) {
        const p = g.attributes.position
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), z = p.getZ(i)
          const k = 1 + pleat[1] * Math.cos(Math.atan2(z, x) * pleat[0])
          p.setXYZ(i, x * k, p.getY(i), z * k)
        }
      }
      g.deleteAttribute('normal')
      if (flip) { const ix = g.index; for (let i = 0; i < ix.count; i += 3) { const t = ix.getY(i); ix.setY(i, ix.getZ(i)); ix.setZ(i, t) } }
      g.computeVertexNormals()
      push(g, color, mat(V(c), new THREE.Quaternion(), V(scale)), outline)
    },
    // 타원체 E({c,r}) 표면(앞면 side=1, 뒷면 -1)에 붙이는 무늬. at = [dx, dy] 표면 위 위치(중심 기준), pts = 2D 다각형(반시계, 중심 0,0 기준 별 모양)
    decal(E, pts, color, { at = [0, 0], lift = 0.008, side = 1, rings = 2 } = {}) {
      const [cx, cy, cz] = E.c, [rx, ry, rz] = E.r
      const surf = (x, y) => {
        const t = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2
        const z = cz + side * rz * Math.sqrt(Math.max(t, 0.0004))
        const n = new THREE.Vector3((x - cx) / (rx * rx), (y - cy) / (ry * ry), (z - cz) / (rz * rz)).normalize()
        return { p: new THREE.Vector3(x, y, z).addScaledVector(n, lift), n }
      }
      const pos = [], nor = [], idx = []
      const add = (x, y) => { const s = surf(x, y); pos.push(s.p.x, s.p.y, s.p.z); nor.push(s.n.x, s.n.y, s.n.z); return pos.length / 3 - 1 }
      const ctr = add(at[0], at[1])
      const ringIdx = []
      for (let k = 1; k <= rings; k++) {
        const f = k / rings
        ringIdx.push(pts.map((q) => add(at[0] + q[0] * f, at[1] + q[1] * f)))
      }
      const n = pts.length
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        const r0 = ringIdx[0]
        idx.push(...(side > 0 ? [ctr, r0[i], r0[j]] : [ctr, r0[j], r0[i]]))
        for (let k = 0; k < rings - 1; k++) {
          const a0 = ringIdx[k][i], a1 = ringIdx[k][j], b0 = ringIdx[k + 1][i], b1 = ringIdx[k + 1][j]
          idx.push(...(side > 0 ? [a0, b0, b1, a0, b1, a1] : [a0, b1, b0, a0, a1, b1]))
        }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
      g.setIndex(idx)
      push(g, color, new THREE.Matrix4(), false)
    },
    build({ position = null, rotation = null, scale = null } = {}) {
      const M = avatarMaterials()
      const g = new THREE.Group()
      g.name = name
      const geo = mergeGeometries(all)
      const body = new THREE.Mesh(geo, M.body)
      body.name = `${name}:body`
      g.add(body)
      if (lines.length) {
        const o = new THREE.Mesh(mergeGeometries(lines), M.outline)
        o.name = `${name}:line`
        g.add(o)
      }
      if (position) g.position.set(...position)
      if (rotation) g.rotation.set(...rotation)
      if (scale) g.scale.setScalar(scale)
      for (const x of all) x.dispose()
      return g
    },
  }
  return B
}

// 별·하트 같은 2D 무늬 모양 (decal 용, 반시계 순서, 반폭 = R)
export const SHAPES = {
  star(R = 0.09, inner = 0.45, n = 5) {
    const pts = []
    for (let i = 0; i < n * 2; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / n
      const r = i % 2 ? R * inner : R
      pts.push([Math.cos(a) * r, Math.sin(a) * r - R * 0.06])
    }
    return pts
  },
  heart(R = 0.1, n = 26) {
    const pts = []
    for (let i = 0; i < n; i++) {
      const t = -(i / n) * Math.PI * 2 // 반시계
      pts.push([(R * 16 * Math.sin(t) ** 3) / 16, ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16) * R + R * 0.1])
    }
    return pts
  },
  disc(R = 0.05, n = 12) {
    return Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * R, Math.sin((i / n) * Math.PI * 2) * R])
  },
  roundRect(w = 0.08, h = 0.08) {
    const pts = []
    const k = 0.4
    for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI], [1, -1, (Math.PI * 3) / 2]]) {
      for (let i = 0; i <= 3; i++) {
        const a = a0 + (i / 3) * (Math.PI / 2)
        pts.push([sx * (w * (1 - k)) + Math.cos(a) * w * k, sy * (h * (1 - k)) + Math.sin(a) * h * k])
      }
    }
    return pts
  },
}

// 부모에 메시를 붙이고 해제 함수를 돌려준다
export function attach(parent, obj) {
  parent.add(obj)
  return () => {
    obj.removeFromParent()
    obj.traverse((o) => o.isMesh && o.geometry?.dispose())
  }
}
export function triCount(obj) {
  let n = 0
  obj.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 })
  return n
}
export const ARM_DIR = (s) => new THREE.Vector3(s * 0.03, -0.27, 0.025) // 팔 방향(어깨→손끝)
// 타원체 E 의 표면 z (앞면 side=1 / 뒷면 -1) — 표면에 작은 부품을 얹을 때
export const ellZ = (E, x, y, side = 1) => E.c[2] + side * E.r[2] * Math.sqrt(Math.max(0, 1 - ((x - E.c[0]) / E.r[0]) ** 2 - ((y - E.c[1]) / E.r[1]) ** 2))
