// 인형 시각 모델 공용 조립 도구 (브라질·미국 상품 모델이 함께 쓴다). 타원체·고리·원뿔을 정점 색으로 칠해 하나로 합친다.
// productVisual.js 의 makeParts 와 같은 방식에, 부품을 '이어 붙이는' 도구를 더했다: limb(두 점을 잇는 막대), coneBT(두 점 사이 원뿔), poly(표면에 붙는 다각형 무늬), crown(머리 위 고리를 머리에 붙여 세움)
// globalThis.__PARTS_HOOK 는 tools/check_visual_parts.mjs 가 부품 목록을 받아 가려고 쓰는 검사용 훅이다 (평소엔 undefined).
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { applyBaked } from './partPatches.js?v=11'

const Z = new THREE.Vector3(0, 0, 1)
const Y = new THREE.Vector3(0, 1, 0)

// 타원체 표면의 한 점 [x, y, z] (yaw: 정면에서 좌우, pitch: 위아래, lift: 바깥으로 띄우는 비율)
export function pt(E, yaw, pitch, lift = 0) {
  const d = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]
  return [0, 1, 2].map((i) => E.c[i] + d[i] * E.r[i] * (1 + lift))
}

// 정점 색 음영(정점 색만 사용 — 새 attribute 없음)
//  1) 방향 그라데이션: 아래를 어둡게(-14%), 위를 살짝 밝게(+4%) — 솜이 눌린 느낌
//  2) tint: 부품별 색 번짐 { dir:[x,y,z], color, a, b, k } (법선이 dir 을 향할수록 color 로 번짐: 배 크림 번짐 등), { at:[x,y,z], r, k } (그 점 근처를 어둡게)
//  3) 접합부 그림자(build 에서): 큰 몸 부품에 닿는 작은 부품(outline 부품)의 맞닿는 둘레를 어둡게 — 부품 경계가 줄무늬 대신 눌린 주름처럼 보인다
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
// 점 (x,y,z) 에서 타원체 solid(o) 표면까지 부호 거리 근사 (iq, 바깥이 +)
const _v = new THREE.Vector3()
function ellDist(o, x, y, z) {
  _v.set(x - o.c.x, y - o.c.y, z - o.c.z).applyQuaternion(o.qi)
  const k0 = Math.hypot(_v.x / o.r[0], _v.y / o.r[1], _v.z / o.r[2])
  const k1 = Math.hypot(_v.x / (o.r[0] * o.r[0]), _v.y / (o.r[1] * o.r[1]), _v.z / (o.r[2] * o.r[2]))
  return k1 < 1e-9 ? -Math.min(...o.r) : (k0 * (k0 - 1)) / k1
}

export function makeParts({ hi = true } = {}) {
  const body = []
  const all = []
  const recs = [] // 접합부 그림자 대상: { g, solid, vol }
  const furZones = [] // 털 물들이기 구역
  const faces = [] // 얼굴 부품 위치(로컬좌표)+반지름 — 쉘 퍼가 눈·볼·하이라이트 위에 자라지 않게 제외 구역으로 씀
  const tmpColor = new THREE.Color()
  const tintColor = new THREE.Color()
  function push(geo, color, m, outline, kind = 'ell', tint = null) {
    const g = geo.clone()
    g.deleteAttribute('uv')
    g.applyMatrix4(m)
    tmpColor.set(color)
    const n = g.attributes.position.count
    const col = new Float32Array(n * 3)
    const shaded = kind === 'ell' || kind === 'cone' || kind === 'cyl'
    const nor = g.attributes.normal, pos = g.attributes.position
    for (let i = 0; i < n; i++) {
      let r = tmpColor.r, gg = tmpColor.g, b = tmpColor.b
      if (tint) {
        for (const t of tint) {
          if (t.dir) {
            const k = (t.k ?? 1) * smooth(t.a ?? 0.2, t.b ?? 0.9, nor.getX(i) * t.dir[0] + nor.getY(i) * t.dir[1] + nor.getZ(i) * t.dir[2])
            tintColor.set(t.color)
            r += (tintColor.r - r) * k; gg += (tintColor.g - gg) * k; b += (tintColor.b - b) * k
          } else if (t.paint) { // 몸 표면 무늬 칠하기: paint(x, y, z, nx, ny, nz) → 0..1 (줄무늬·반점 등. 별도 부품 없이 몸 곡면에 정확히 붙는다)
            const k = (t.k ?? 1) * t.paint(pos.getX(i), pos.getY(i), pos.getZ(i), nor.getX(i), nor.getY(i), nor.getZ(i))
            tintColor.set(t.color)
            r += (tintColor.r - r) * k; gg += (tintColor.g - gg) * k; b += (tintColor.b - b) * k
          } else if (t.at) {
            const d = Math.hypot(pos.getX(i) - t.at[0], pos.getY(i) - t.at[1], pos.getZ(i) - t.at[2])
            const k = (t.k ?? 0.25) * (1 - smooth(0, t.r, d))
            r *= 1 - k; gg *= 1 - k * 1.08; b *= 1 - k * 1.2
          }
        }
      }
      if (shaded) {
        const ny = nor.getY(i)
        const f = ny < 0 ? 1 + 0.14 * ny : 1 + 0.04 * ny
        r *= f; gg *= f; b *= f
      }
      col[i * 3] = Math.min(1, r); col[i * 3 + 1] = Math.min(1, gg); col[i * 3 + 2] = Math.min(1, b)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    // 몸통·머리는 풍성하게 유지하되 작은 귀·발·손 같은 파츠는 자동으로 짧게.
    // 균일한 전신 장모가 눈·귀·팔다리 실루엣을 덮는 것을 막고, 명시한 fur.len은 아래 applyFur가 우선한다.
    const size = new THREE.Vector3().setFromMatrixScale(m)
    const autoFurMul = outline && Math.max(size.x, size.y, size.z) < 0.18 ? 0.68 : 1
    g.setAttribute('furMul', new THREE.BufferAttribute(new Float32Array(n).fill(autoFurMul), 1)) // 부품별 털 길이 배율(0=털 없음)
    g.setAttribute('furCol', new THREE.BufferAttribute(col.slice(), 3)) // 털 색(기본은 부품 색, fur:{color} 로 덮어씀. 몸에 칠한 얼룩 무늬가 털 색을 얼룩지게 하지 않게 따로 둔다)
    if (globalThis.__PART_OVERRIDE) g.setAttribute('partIdx', new THREE.BufferAttribute(new Float32Array(n).fill(P._curPart ?? -1), 1)) // 개발 편집기 전용: 정점이 속한 부품 번호(클릭 선택용). 게임에서는 훅이 없어 생기지 않는다
    g.setAttribute('furAtten', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)) // 쉘 퍼가 접합부(귀 밑동 등) 근처에서 서서히 짧아지게(이음새 안 보이게) — 아래 build() 접합부 그림자에서 채운다
    if (P._dz) g.translate(0, 0, P._dz) // 모델 전체를 z 로 옮긴다 (원점을 몸 가운데로: 출구 외접 지름 줄이기). 아래 solids 에도 같은 만큼 반영
    const tag = P._tag || null
    if (tag !== 'chain') all.push(g) // 키링 체인은 본체에 합치지 않는다 (keyringSim.js 가 관절 체인으로 따로 그린다. 검사 훅에는 그대로 전달)
    if (outline && tag !== 'chain') body.push(g)
    if (!tag && kind === 'ell') { // 키링 경로 계산용: 몸 부품(타원체) 기록
      const c = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3()
      m.decompose(c, q, s)
      c.z += P._dz || 0
      const so = { c, qi: q.clone().invert(), r: [s.x, s.y, s.z], col: tmpColor.clone() }
      solids.push(so)
      if (outline) recs.push({ g, solid: so, vol: s.x * s.y * s.z })
      // 쉘 퍼 색 구역: 털 없는 덧칠 부품(발바닥·귀 안쪽·주둥이 등)이 몸 털(다른 색)에 덮이지 않게, 그 자리의 털을 부품 색으로 물들이는 데 쓴다.
      // 작은 부품(코·점)이나 어두운 부품은 제외(털이 안 자라는 편이 자연스럽다)
      if (!outline && Math.max(s.x, s.y, s.z) >= 0.035 && tmpColor.r * 0.3 + tmpColor.g * 0.59 + tmpColor.b * 0.11 > 0.3) {
        furZones.push({ inv: new THREE.Matrix4().compose(c, q, s).invert(), color: tmpColor.clone() })
      }
    } else if (!tag && kind === 'cyl') {
      const gp = geo.parameters
      solids.push({ cyl: true, c: new THREE.Vector3().setFromMatrixPosition(m).add(new THREE.Vector3(0, 0, P._dz || 0)), r: gp.radiusTop, h: gp.height / 2 })
    }
    globalThis.__PARTS_HOOK?.({ kind, geo: g, m: P._dz ? m.clone().premultiply(new THREE.Matrix4().makeTranslation(0, 0, P._dz)) : m, outline, tag })
    return g
  }
  const solids = []
  const deferred = []
  // 부품 옵션 fur: false(털 없음) | { len: 길이 배율, color: 털 색 }
  const applyFur = (g, fur) => {
    if (fur === null || fur === undefined || !g) return g
    if (fur === false) { g.attributes.furMul.array.fill(0); return g }
    if (typeof fur.len === 'number') g.attributes.furMul.array.fill(fur.len)
    if (fur.color) {
      const c = new THREE.Color(fur.color), a = g.attributes.furCol.array
      for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b }
    }
    return g
  }
  const mat = (pos, quat, scale) => new THREE.Matrix4().compose(pos, quat, scale)
  const SPHERE = new THREE.SphereGeometry(1, 16, 12)
  const SPHERE_HI = hi ? new THREE.SphereGeometry(1, 24, 16) : SPHERE // 큰 몸체(반지름 0.25 이상)는 분할을 올려 윤곽·색 번짐을 매끈하게
  const SMALL = new THREE.SphereGeometry(1, 8, 6)
  const POLYS = {}
  const SEGS = {}
  const BUMP = new THREE.ConeGeometry(1, 1, 4, 1)
  const polyGeo = (n) => (POLYS[n] ||= new THREE.CircleGeometry(1, n))
  const V = (a) => new THREE.Vector3(...a)

  const P = {
    ell(c, r, color, { rot = [0, 0, 0], outline = true, small = false, quat = null, tint = null, seg = null, fur = null } = {}) {
      const q = quat || new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))
      const mr = Math.max(...r)
      // 코·발바닥·장식처럼 몸 표면에 얹힌 털 없는 부품 아래에서도
      // 본체 쉘 퍼가 뚫고 나오지 않도록 제외 구역으로 함께 기록한다.
      if (!outline && fur === false) faces.push({ pos: V(c), r: mr })
      // seg: [가로, 세로] 분할 지정 (몸에 정점색 무늬를 칠 때 해상도를 올린다)
      applyFur(push(seg ? (SEGS[seg.join('x')] ||= new THREE.SphereGeometry(1, seg[0], seg[1])) : small || mr < 0.1 ? SMALL : (mr >= 0.25 ? SPHERE_HI : SPHERE), color, mat(V(c), q, V(r)), outline, 'ell', tint), fur)
    },
    // 두 점 a→b 를 잇는 둥근 막대 (끝은 반지름의 절반만큼 더 둥글게 나간다) — 팔다리·꼬리깃·뿔·잎·기둥
    limb(a, b, r, color, { outline = true, w = r, tint = null, small = false, fur = null } = {}) {
      const A = V(a), B = V(b)
      const len = A.distanceTo(B)
      const q = new THREE.Quaternion().setFromUnitVectors(Y, B.clone().sub(A).normalize())
      applyFur(push(small || (len / 2 + r * 0.5 < 0.1 && r < 0.1) ? SMALL : SPHERE, color, mat(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(w, len / 2 + r * 0.5, r)), outline, 'ell', tint), fur)
    },
    // 통통한 팔: 어깨 a(몸에 파묻힘)에서 손끝 b 까지 휘어 내려오는 하나의 매끈한 관 (끝은 둥근 반구). 스케일 눌림 없이 옆면에서도 두께가 있다.
    // r: 어깨 쪽 반지름, rEnd: 손끝 반지름, bend: 중간점을 밀어내는 벡터(앞·바깥으로 휘게), 어깨·손끝 두 구슬 중심이 a, b
    // nS/bS: 단면의 앞뒤(z)·좌우 두께 배율 (날개처럼 납작하되 끝이 둥근 관). RAD/M: 둘레·길이 분할 (기본 14·6)
    arm(a, b, r, color, { rEnd = r * 0.86, bend = [0, 0, 0], outline = true, tint = null, bulge = 0.07, nS = 1, bS = 1, RAD = 14, M = 6, fur = null } = {}) {
      const A = V(a), B = V(b)
      const C = A.clone().add(B).multiplyScalar(0.5).add(V(bend))
      const at = (t) => A.clone().multiplyScalar((1 - t) * (1 - t)).add(C.clone().multiplyScalar(2 * t * (1 - t))).add(B.clone().multiplyScalar(t * t))
      const tan = (t) => A.clone().multiplyScalar(-2 * (1 - t)).add(C.clone().multiplyScalar(2 * (1 - 2 * t))).add(B.clone().multiplyScalar(2 * t)).normalize()
      const rings = [] // { c, T, rad } (rad 0 = 극점)
      const T0 = tan(0), T1 = tan(1)
      for (const j of [0, 1, 2]) { const th = (j * Math.PI) / 6; rings.push({ c: A.clone().addScaledVector(T0, -r * Math.cos(th)), T: T0, rad: r * Math.sin(th) }) }
      for (let k = 0; k <= M; k++) { const t = k / M; rings.push({ c: at(t), T: tan(t), rad: (r + (rEnd - r) * t) * (1 + bulge * Math.sin(Math.PI * t)) }) }
      for (const j of [2, 1, 0]) { const th = (j * Math.PI) / 6; rings.push({ c: B.clone().addScaledVector(T1, rEnd * Math.cos(th)), T: T1, rad: rEnd * Math.sin(th) }) }
      const pos = [], idx = [], ringStart = []
      for (const rg of rings) {
        ringStart.push(pos.length / 3)
        if (rg.rad < 1e-6) { pos.push(rg.c.x, rg.c.y, rg.c.z); continue }
        const ref = Math.abs(rg.T.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)
        const N = ref.clone().addScaledVector(rg.T, -ref.dot(rg.T)).normalize()
        const Bn = new THREE.Vector3().crossVectors(rg.T, N)
        for (let i = 0; i < RAD; i++) {
          const ang = (i / RAD) * Math.PI * 2
          const q = rg.c.clone().addScaledVector(N, Math.cos(ang) * rg.rad * nS).addScaledVector(Bn, Math.sin(ang) * rg.rad * bS)
          pos.push(q.x, q.y, q.z)
        }
      }
      for (let k = 0; k < rings.length - 1; k++) {
        const a0 = ringStart[k], b0 = ringStart[k + 1]
        const pa = rings[k].rad < 1e-6, pb = rings[k + 1].rad < 1e-6
        for (let i = 0; i < RAD; i++) {
          const i2 = (i + 1) % RAD
          if (pa) idx.push(a0, b0 + i, b0 + i2)
          else if (pb) idx.push(a0 + i, b0, a0 + i2)
          else { idx.push(a0 + i, b0 + i, b0 + i2); idx.push(a0 + i, b0 + i2, a0 + i2) }
        }
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      geo.setIndex(idx)
      geo.computeVertexNormals()
      { // 면 방향이 안쪽이면 뒤집는다 (중간 링의 첫 정점 법선이 바깥을 보게)
        const rg = rings[4], v = new THREE.Vector3().fromBufferAttribute(geo.attributes.position, ringStart[4])
        const n = new THREE.Vector3().fromBufferAttribute(geo.attributes.normal, ringStart[4])
        if (n.dot(v.sub(rg.c)) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t } geo.setIndex(idx); geo.computeVertexNormals() }
      }
      const g = applyFur(push(geo, color, new THREE.Matrix4(), outline, 'cone', tint), fur)
      // 키링 체인·접합부 그림자 계산용: 어깨·가운데·손끝을 둥근 근사 타원체로 기록
      const mk = (c, rr) => ({ c: c.clone().add(new THREE.Vector3(0, 0, P._dz || 0)), qi: new THREE.Quaternion(), r: [rr, rr, rr], col: tmpColor.clone() })
      const ap = [mk(A, r * Math.max(nS, bS)), mk(at(0.5), (r + rEnd) * 0.5 * (1 + bulge) * Math.max(nS, bS)), mk(B, rEnd * Math.max(nS, bS))]
      if (!P._tag) solids.push(...ap)
      if (outline && !P._tag) recs.push({ g, solid: ap[1], vol: r * r * (A.distanceTo(B) / 2 + r) })
    },
    // 머리·몸 표면에 붙이는 눈·무늬(납작한 타원)
    face(head, yaw, pitch, r, color, { lift = 0, spin = 0, seg = null } = {}) { // seg: [가로, 세로] 분할 (아바타 얼굴처럼 삼각형을 아낄 때)
      const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      const pos = V(head.c).add(new THREE.Vector3(d.x * head.r[0], d.y * head.r[1], d.z * head.r[2]).multiplyScalar(0.985 + lift))
      const q = new THREE.Quaternion().setFromUnitVectors(Z, d).multiply(new THREE.Quaternion().setFromAxisAngle(Z, spin))
      push(seg ? (SEGS[seg.join('x')] ||= new THREE.SphereGeometry(1, seg[0], seg[1])) : SMALL, color, mat(pos, q, V(r)), false, 'face')
      faces.push({ pos: pos.clone(), r: Math.max(...r) })
    },
    // 표면에서 솟은 작은 피라미드형 돌기 (파인애플 비늘 등): 몸 표면 점에서 법선 방향으로 h 만큼 솟고, 밑면 rx × ry 마름모는 표면에 sink 만큼 파묻힌다
    bump(head, yaw, pitch, rx, ry, h, color, { sink = 0.012 } = {}) {
      const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      const n = new THREE.Vector3(d.x / head.r[0], d.y / head.r[1], d.z / head.r[2]).normalize() // 타원체 법선
      const p = V(head.c).add(new THREE.Vector3(d.x * head.r[0], d.y * head.r[1], d.z * head.r[2]))
      const e = new THREE.Vector3().crossVectors(Y, n)
      if (e.lengthSq() < 1e-6) e.set(1, 0, 0)
      e.normalize()
      const u = new THREE.Vector3().crossVectors(n, e)
      const m = new THREE.Matrix4().makeBasis(e.clone().multiplyScalar(rx), n.clone().multiplyScalar(h), u.clone().multiplyScalar(-ry))
      m.setPosition(p.clone().addScaledVector(n, h / 2 - sink))
      push(BUMP, color, m, false, 'cone')
    },
    // 표면에 붙는 납작한 다각형 무늬 (sides 4 = 마름모, 5 = 오각형)
    poly(head, yaw, pitch, rx, ry, sides, color, { lift = 0.03, spin = 0 } = {}) {
      const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      const pos = V(head.c).add(new THREE.Vector3(d.x * head.r[0], d.y * head.r[1], d.z * head.r[2]).multiplyScalar(1 + lift))
      const q = new THREE.Quaternion().setFromUnitVectors(Z, d).multiply(new THREE.Quaternion().setFromAxisAngle(Z, spin))
      push(polyGeo(sides), color, mat(pos, q, new THREE.Vector3(rx, ry, 1)), false, 'face')
    },
    arc(c, R, tube, arcLen, color, { rot = [0, 0, 0], spin = 0, scale = [1, 1, 1], deco = false, seg = [6, 18] } = {}) { // seg: [단면, 호 분할]
      const g = new THREE.TorusGeometry(R, tube, seg[0], seg[1], arcLen)
      g.rotateZ(spin)
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))
      push(g, color, mat(V(c), q, V(scale)), false, deco ? 'face' : 'arc')
    },
    // 구 표면(중심 c, 반지름 R)의 두 방향 a→b 를 잇는 짧은 대원 호: 공의 봉제선·경계선용 (얇은 토러스 조각, 분할은 호 길이에 비례)
    arcOn(c, R, tube, a, b, color) {
      const va = V(a).normalize(), vb = V(b).normalize()
      const ang = va.angleTo(vb)
      const nz = va.clone().cross(vb).normalize()
      const ny = nz.clone().cross(va)
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(va, ny, nz))
      push(new THREE.TorusGeometry(R, tube, 4, Math.max(2, Math.ceil((ang / (Math.PI * 2)) * 24)), ang), color, mat(V(c), q, new THREE.Vector3(1, 1, 1)), false, 'face')
    },
    cone(c, r, h, color, rot, { outline = true, fur = null } = {}) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))
      applyFur(push(new THREE.ConeGeometry(r, h, 10), color, mat(V(c), q, new THREE.Vector3(1, 1, 1)), outline, 'cone'), fur)
    },
    // 밑면 중심 b, 꼭짓점 t 인 원뿔
    coneBT(b, t, r, color, { outline = true, fur = null } = {}) {
      const B = V(b), T = V(t)
      const q = new THREE.Quaternion().setFromUnitVectors(Y, T.clone().sub(B).normalize())
      applyFur(push(new THREE.ConeGeometry(r, B.distanceTo(T), 10), color, mat(B.clone().add(T).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), outline, 'cone'), fur)
    },
    // 세운 원통 (c: 중심, r: 반지름, h: 전체 높이)
    cyl(c, r, h, color, { seg = [20, 1], tint = null, rBot = r, outline = true, fur = null } = {}) { // rBot: 아랫면 반지름 (위가 넓은 컵 모양)
      applyFur(push(new THREE.CylinderGeometry(r, rBot, h, seg[0], seg[1]), color, new THREE.Matrix4().makeTranslation(...c), outline, 'cyl', tint), fur)
    },
    // 둥근 모서리 직사각 덩어리(병·상자): c 중심, r 반 치수, n 네모진 정도(2 = 타원체, 클수록 각짐). 정점색 음영·접합부 그림자는 타원체와 같이 처리된다
    slab(c, r, color, { n = 3.4, tint = null, outline = true, fur = null } = {}) {
      const key = 'slab' + n
      if (!SEGS[key]) {
        const g0 = new THREE.SphereGeometry(1, 28, 20)
        g0.deleteAttribute('uv'); g0.deleteAttribute('normal')
        const p = g0.attributes.position, e = 2 / n
        for (let i = 0; i < p.count; i++) p.setXYZ(i, Math.sign(p.getX(i)) * Math.abs(p.getX(i)) ** e, Math.sign(p.getY(i)) * Math.abs(p.getY(i)) ** e, Math.sign(p.getZ(i)) * Math.abs(p.getZ(i)) ** e)
        const g1 = mergeVertices(g0, 1e-4)
        g1.computeVertexNormals()
        SEGS[key] = g1
      }
      applyFur(push(SEGS[key], color, mat(V(c), new THREE.Quaternion(), V(r)), outline, 'ell', tint), fur)
    },
    solids,
    defer(fn) { deferred.push(fn) }, // build 때(모든 몸 부품이 모인 뒤) 실행
    build() {
      while (deferred.length) deferred.shift()()
      // 접합부 그림자: 자기보다 부피가 1.5배 넘게 큰 몸 부품 표면 둘레 0.05 안쪽의 정점을 어둡게 (몸-머리 목선, 팔·귀·꼬리 밑동)
      const W = 0.05
      const WF = 0.06 // 쉘 퍼 감쇠는 더 넓게 — 이음새에서 털이 겹쳐 보이는 걸 막으려면 색 그림자보다 넓은 구간이 필요
      for (const a of recs) {
        const big = recs.filter((b) => b !== a && b.vol > a.vol * 1.5)
        if (!big.length) continue
        const pos = a.g.attributes.position, col = a.g.attributes.color, fa = a.g.attributes.furAtten
        for (let i = 0; i < pos.count; i++) {
          let d = Infinity
          for (const b of big) { const k = ellDist(b.solid, pos.getX(i), pos.getY(i), pos.getZ(i)); if (k < d) d = k }
          if (fa) fa.setX(i, Math.min(fa.getX(i), 0.6 + 0.4 * smooth(0, WF, Math.max(0, d)))) // 접합부에서도 털이 완전히 사라지지 않게 바닥값 0.6
          if (d >= W) continue
          const k = 0.2 * (1 - smooth(0, W, Math.max(0, d)))
          col.setXYZ(i, col.getX(i) * (1 - k), col.getY(i) * (1 - k * 1.08), col.getZ(i) * (1 - k * 1.2))
        }
      }
      // 쉘 퍼용 '파묻힌 면' 제거: 다른 몸 부품 속에 깊이 들어간 정점(헬멧 껍질을 뚫고 나온 얼굴 등)은 어차피 안 보이는데 털만 겉으로 삐져나와 색이 섞이므로 털을 없앤다
      for (const a of recs) {
        const fa = a.g.attributes.furAtten
        if (!fa) continue
        const pos = a.g.attributes.position
        const ra = Math.max(...a.solid.r)
        const others = recs.filter((b) => b !== a && b.solid.c.distanceTo(a.solid.c) < ra + Math.max(...b.solid.r) + 0.05)
        if (!others.length) continue
        for (let i = 0; i < pos.count; i++) {
          let d = Infinity
          for (const b of others) { const k = ellDist(b.solid, pos.getX(i), pos.getY(i), pos.getZ(i)); if (k < d) d = k }
          if (d < 0) fa.setX(i, Math.min(fa.getX(i), smooth(-0.012, 0.0, d)))
        }
      }
      return { geo: mergeGeometries(all), outline: body.length ? mergeGeometries(body) : null, keyring: P._keyring || null, faces, furZones }
    },
  }

  // 개발용 partedit.html 훅: 빌더가 만드는 각 부품의 원래 인수를 편집기가
  // 기록하고, 저장된 대체 인수가 있으면 그 값으로 실제 지오메트리를 만든다.
  // 훅이 없을 때는 래퍼 한 번만 거치며 게임 렌더 결과는 그대로다.
  // - 키링 체인(P._tag === 'chain')은 본체 지오메트리에 합쳐지지 않고 keyringSim 이 따로 그리므로 편집 대상에서 뺀다(번호도 소비하지 않음).
  //   예전에는 이 부품들이 목록에 떴지만 아무리 만져도 화면이 안 바뀌었다.
  // - 훅이 켜져 있으면 각 정점에 partIdx(부품 번호)를 심어, 화면에서 클릭한 자리가 정확히 어느 부품인지 알 수 있게 한다.
  let partIndex = 0
  for (const kind of ['ell', 'limb', 'arm', 'cone', 'coneBT', 'cyl', 'slab', 'arc', 'face', 'bump', 'poly', 'arcOn']) {
    const original = P[kind]
    P[kind] = (...rawArgs) => {
      if (P._tag === 'chain') return original(...rawArgs)
      const i = partIndex++
      const args = applyBaked(i, kind, rawArgs) // 편집기에서 맞춰 코드로 구운 값 (partPatches.js)
      const replacement = globalThis.__PART_OVERRIDE?.(i, kind, args)
      const prev = P._curPart
      P._curPart = i
      try { return original(...(replacement || args)) } finally { P._curPart = prev }
    }
  }
  return P
}

// 몸 타원체 E({c, r}) 표면에 무늬를 정점 색으로 칠하는 paint 함수를 만든다 (tint: [{ paint: blot(E, [...]), color, k }] 로 사용).
// spec: { yaw, pitch, a, b, spin, soft } — 정면(yaw 0, pitch 0) 기준 각도(라디안)로 위치, a/b 는 가로·세로 반폭(라디안), soft 는 가장자리 번짐 비율(0.4 기본)
export function blot(E, specs) {
  return (x, y, z) => {
    const dx = (x - E.c[0]) / E.r[0], dy = (y - E.c[1]) / E.r[1], dz = (z - E.c[2]) / E.r[2]
    const L = Math.hypot(dx, dy, dz) || 1
    const yaw = Math.atan2(dx, dz), pitch = Math.asin(Math.max(-1, Math.min(1, dy / L)))
    let m = 0
    for (const s of specs) {
      let dyaw = yaw - s.yaw
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw))
      const u = dyaw * Math.cos(pitch), v = pitch - s.pitch
      const c = Math.cos(s.spin || 0), sn = Math.sin(s.spin || 0)
      const q = Math.hypot((u * c + v * sn) / s.a, (-u * sn + v * c) / s.b)
      m = Math.max(m, 1 - smooth(1 - (s.soft ?? 0.4), 1, q))
    }
    return m
  }
}

// 타원체 E({c, r}) 와 같은 자리 부품의 색 (눈 둘레·볼터치를 털 색에서 파생하려고)
export function solidColor(P, E, fallback = '#B8906A') {
  for (const o of P.solids) if (!o.cyl && Math.abs(o.c.x - E.c[0]) < 1e-6 && Math.abs(o.c.y - E.c[1]) < 1e-6 && Math.abs(o.c.z - E.c[2] - (P._dz || 0)) < 1e-6 && Math.abs(o.r[0] - E.r[0]) < 1e-6) return o.col
  return new THREE.Color(fallback)
}

// base: 모든 눈 부품의 lift 에 더하는 값 (눈 밑에 큰 무늬를 깔 때 눈을 그 위로 띄운다)
// 눈: 따뜻한 검정(#1E1410) 비즈 + 큰·작은 하이라이트 + 털보다 어두운 눈 둘레 눌림(white 눈은 생략). 볼터치: 바깥 큰 연한 번짐 + 안쪽 작은 번짐 2겹 (털 색 쪽으로 채도를 낮춤)
export function eyes(P, head, { yaw = 0.36, pitch = 0.1, size = 0.055, white = false, cheek = '#FF9FBF', base = 0 } = {}) {
  const fur = solidColor(P, head)
  const sock = fur.clone().multiplyScalar(0.8)
  const c0 = cheek ? new THREE.Color(cheek) : null
  for (const s of [-1, 1]) {
    if (white) P.face(head, s * yaw, pitch, [size * 1.25, size * 1.35, 0.02], '#FFFFFF', { lift: base })
    else P.face(head, s * yaw, pitch, [size * 1.4, size * 1.45, 0.012], sock, { lift: base - 0.002 }) // 눈 둘레 눌림
    P.face(head, s * yaw, pitch, [size * 0.88, size * 1.08, 0.022], '#1E1410', { lift: (white ? 0.03 : 0) + base })
    P.face(head, s * yaw - 0.06, pitch + 0.09, [size * 0.36, size * 0.36, 0.012], '#FFFFFF', { lift: (white ? 0.06 : 0.035) + base })
    P.face(head, s * yaw + 0.04, pitch - 0.07, [size * 0.14, size * 0.14, 0.01], '#FFFFFF', { lift: (white ? 0.06 : 0.035) + base })
    if (c0) {
      P.face(head, s * (yaw + 0.3), pitch - 0.2, [size * 1.35, size * 0.92, 0.012], c0.clone().lerp(fur, 0.55), { lift: 0.004 + base })
      P.face(head, s * (yaw + 0.3), pitch - 0.2, [size * 0.8, size * 0.55, 0.012], c0.clone().lerp(fur, 0.2), { lift: 0.008 + base })
    }
  }
}

// 표면을 따라 눕는 웃는 입 (E 타원체의 정면 pitch 위치, 접선 방향으로 기울여 붙인다)
export function smile(P, E, pitch, R = 0.03, { yaw = 0, color = '#5A2A3A' } = {}) {
  const p = pt(E, yaw, pitch, 0.003)
  P.arc(p, R, 0.0075, Math.PI, color, { spin: Math.PI, rot: [-pitch, yaw, 0], deco: true })
}

// 끈 고리: 본체 위 매듭(base)에서 가는 끈 n 개가 사선으로 올라가 수평 고리(반지름 R, 높이 y)를 받친다. 매듭은 본체 표면에 살짝 파묻는다.
// 한·일·프 인형의 '집게가 걸리는 고리'용 (crown 은 기둥이 수직이라 고리가 머리보다 훨씬 높을 때 어색해서 따로 둔다).
export function hangLoop(P, { base, R, y, z = 0, tube = 0.03, color, spokeColor = color, n = 6, knotR = 0.045, spokeR = 0.02 }) {
  P.arc([0, y, z], R, tube, Math.PI * 2, color, { rot: [Math.PI / 2, 0, 0] })
  P.ell(base, [knotR, knotR, knotR], spokeColor, { small: true })
  for (let k = 0; k < n; k++) {
    const a = (k * Math.PI * 2) / n // 고리 토러스의 정점(20도 간격)과 같은 각도에 맞춰 끈 끝이 고리 아래 면에 닿는다
    const rr = R - tube * 0.5
    P.limb(base, [rr * Math.cos(a), y - tube * 0.866, z + rr * Math.sin(a)], spokeR, spokeColor, { outline: false })
  }
}

// 인형 키링: 머리(몸) 꼭대기 base 에 박힌 천 탭 → 은색(또는 금색) 점프링 → 볼체인(구슬 3알 + 가는 줄, 살짝 처짐) → 스플릿 링(작은 키링, 앞으로 살짝 기운 이중 고리).
// 시각 전용: 집게가 걸리는 충돌 고리(ringBalls: 높이 y, 반지름 R, 수평)는 그대로 두고, 스플릿 링을 그 자리에 둔다(R 의 90%, 틈이 작으면 base 위 0.09 까지만 올림).
// 모든 부품은 서로 이어져 닿는다(check_visual_parts). base: 머리 꼭대기 점, y/R/z: 충돌 고리 높이·반지름·중심 z, tab: 천 탭 색, metal: 금속색.
export function addKeyring(P, { base, y, R, z = base[2], tab = '#E23B4E', metal = '#C9CFDA' }) {
  const [bx, by, bz] = base
  P._tag = 'base'
  P.ell([bx, by + 0.01, bz], [0.03, 0.034, 0.012], tab, { outline: false, small: true }) // 머리 솔기에 박힌 천 탭
  P.arc([bx, by + 0.045, bz], 0.02, 0.006, Math.PI * 2, metal) // 점프링 (탭을 감싼다)
  P._tag = null
  const ringY = Math.max(y, by + 0.09) // 충돌 고리 높이 (반환값 — 시각 스플릿 링은 아래로 늘어져 따로 놓인다)
  const s = [bx, by + 0.065, bz] // 점프링 위쪽
  // 긴 볼체인: 길이는 인형 키(≈by)에 비례. 몸 부품이 다 모이는 build 시점에, 몸 표면 밖으로 밀어낸 경로로 만든다.
  P.defer(() => {
    const L = Math.max(0.1, by * 0.3)
    const D = L * 0.55 // 앞으로(옆으로) 떨어지는 거리
    const N = 7 // 구슬 수
    const R2 = Math.min(R * 0.9, Math.max(0.04, L * 0.4))
    const tube = Math.min(0.013, R2 * 0.2)
    const SOL = P.solids
    // 한 점에서 몸까지의 부호 거리 근사 (타원체: iq 근사, 바깥이 +)
    const sd = (x, yy, zz) => {
      let d = Infinity
      const v = new THREE.Vector3()
      for (const o of SOL) {
        let k
        if (o.cyl) k = Math.max(Math.hypot(x - o.c.x, zz - o.c.z) - o.r, Math.abs(yy - o.c.y) - o.h)
        else {
          v.set(x - o.c.x, yy - o.c.y, zz - o.c.z).applyQuaternion(o.qi)
          const k0 = Math.hypot(v.x / o.r[0], v.y / o.r[1], v.z / o.r[2])
          const k1 = Math.hypot(v.x / (o.r[0] * o.r[0]), v.y / (o.r[1] * o.r[1]), v.z / (o.r[2] * o.r[2]))
          k = k1 < 1e-9 ? -Math.min(...o.r) : (k0 * (k0 - 1)) / k1
        }
        if (k < d) d = k
      }
      return d
    }
    const grad = (p) => {
      const e = 0.004
      const g = [sd(p[0] + e, p[1], p[2]) - sd(p[0] - e, p[1], p[2]), sd(p[0], p[1] + e, p[2]) - sd(p[0], p[1] - e, p[2]), sd(p[0], p[1], p[2] + e) - sd(p[0], p[1], p[2] - e)]
      const n = Math.hypot(...g) || 1
      return [g[0] / n, g[1] / n, g[2] / n]
    }
    // 점 p 를 몸에서 need 이상 떨어지게 바깥 법선 방향으로 민다 (제자리 수정). 움직였으면 true
    const pushOut = (p, need) => {
      let moved = false
      for (let it = 0; it < 12; it++) {
        const d = sd(p[0], p[1], p[2])
        if (d >= need) break
        const g = grad(p), st = need - d + 0.002
        p[0] += g[0] * st; p[1] += g[1] * st; p[2] += g[2] * st
        moved = true
      }
      return moved
    }
    // th 방향(수평)으로 늘어지는 경로: 각 점의 높이는 현수선 그대로 두고, 몸 표면 밖이 될 때까지 수평 거리 h 만 늘린다 (몸 곡면을 타고 걸쳐 내려오는 모양)
    const build = (th, br) => {
      const u = [Math.sin(th), Math.cos(th)]
      const h0 = [], hs = [], ys = []
      for (let i = 0; i <= N + 1; i++) {
        const f = i / (N + 1)
        h0.push(D * (1 - (1 - f) * (1 - f))) // 처음엔 바깥으로, 끝에서는 수직으로 낙하
        ys.push(s[1] - L * f * (0.4 + 0.6 * f))
      }
      hs.push(...h0)
      const at = (i, h = hs[i]) => [s[0] + u[0] * h, ys[i], s[2] + u[1] * h]
      const needB = br + 0.012, needS = Math.min(0.005, br * 0.4) + 0.01, needR = tube + 0.012
      const ST = 0.004, HMAX = 1.2
      const clear = (p, need) => sd(p[0], p[1], p[2]) >= need
      const ringClear = (h) => {
        const e = at(N + 1, h), cy = e[1] - R2 + tube * 0.5
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2
          if (!clear([e[0] + R2 * Math.cos(a), cy + R2 * Math.sin(a), e[2]], needR)) return false
          if (!clear([e[0] + R2 * Math.cos(a), cy + R2 * Math.sin(a), e[2] + tube * 0.8], needR)) return false
        }
        return true
      }
      for (let pass = 0; pass < 400; pass++) {
        let moved = false
        for (let i = 1; i <= N; i++) if (!clear(at(i), needB) && hs[i] < HMAX) { hs[i] += ST; moved = true }
        for (let i = 0; i <= N; i++) {
          for (const w of [0.125, 0.25, 0.5, 0.75, 0.875]) {
            const m = [0, 1, 2].map((a) => at(i)[a] * (1 - w) + at(i + 1)[a] * w)
            if (!clear(m, needS)) {
              if (i > 0 && hs[i] < HMAX) hs[i] += ST * (1 - w) * 2
              if (hs[i + 1] < HMAX) hs[i + 1] += ST * w * 2
              moved = true
            }
          }
        }
        if (!ringClear(hs[N + 1]) && hs[N + 1] < HMAX) { hs[N + 1] += ST; moved = true }
        if (!moved) break
      }
      let cost = 0
      for (let i = 1; i <= N + 1; i++) cost += hs[i] - h0[i]
      cost += Math.abs(Math.abs(th) - Math.PI) * 0.01 // 같으면 뒤쪽(-z)을 선호
      return { pts: hs.map((_, i) => at(i)), cost }
    }
    const segMax = (pts) => { let m = 0; for (let i = 0; i < pts.length - 1; i++) m = Math.max(m, Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2])); return m }
    const brOf = (pts) => Math.min(0.024, Math.max(0.009, segMax(pts) * 0.58)) // 구슬 반지름: 간격이 구슬 지름 이하가 되도록
    let br = 0.016
    let best = null
    for (let k = 0; k < 8; k++) { // 사방 8방향 중 가장 덜 밀리는(몸 곡면을 가장 자연스럽게 타는) 방향 선택
      const r = build(Math.PI + (k * Math.PI) / 4, br)
      if (!best || r.cost < best.cost) best = { ...r, th: Math.PI + (k * Math.PI) / 4 }
    }
    br = brOf(best.pts)
    best = build(best.th, br) // 구슬 크기를 맞춰 다시 계산
    const pts = best.pts
    br = Math.min(br, brOf(pts))
    // 렌더 전용 관절 체인용 기록: 정지(늘어진) 자세 점들 + 치수 + 몸 부품(충돌 밀어내기용, 인형 로컬 좌표). keyringSim.js 가 사용
    P._keyring = {
      pts: pts.map((p) => [p[0], p[1], p[2]]), br, linkR: Math.min(0.005, br * 0.4), R2, tube, metal,
      solids: SOL.map((o) => (o.cyl
        ? { cyl: true, c: [o.c.x, o.c.y, o.c.z], r: o.r, h: o.h }
        : { c: [o.c.x, o.c.y, o.c.z], q: [o.qi.x, o.qi.y, o.qi.z, o.qi.w], r: o.r.slice() })),
    }
    P._tag = 'chain'
    for (let i = 0; i < pts.length - 1; i++) P.limb(pts[i], pts[i + 1], Math.min(0.005, br * 0.4), metal, { outline: false })
    for (let i = 1; i <= N; i++) P.ell(pts[i], [br, br, br], metal, { outline: false, small: true }) // 볼체인 구슬
    // 스플릿 링: 체인 끝에 수직으로 매달림 (끝 마개가 고리 윗부분 두 바퀴에 닿는다)
    const e = pts[N + 1]
    const cy = e[1] - R2 + tube * 0.5
    P.arc([e[0], cy, e[2]], R2, tube, Math.PI * 2, metal, { rot: [0, 0, 0] })
    P.arc([e[0], cy, e[2] + tube * 0.8], R2, tube * 0.6, Math.PI * 2, '#A9B1C2', { rot: [0, 0, 0] }) // 겹쳐 감긴 두 번째 바퀴
    P.ell(e, [br, br, br], metal, { outline: false, small: true }) // 체인 끝 마개
    P._tag = null
  })
  return ringY
}

// 머리 위 고리(집게 발이 걸리는 충돌 고리)를 머리에 붙여 세운다.
// H: 머리 타원체 {c, r}, R: 고리 반지름, y: 충돌 고리 높이, z: 고리 중심 z.
// 고리는 충돌 고리보다 0.03 안쪽까지 내려 머리 표면에 살짝 파묻고, 그래도 뜨면 가는 기둥 4개로 잇는다. 고리 높이를 돌려준다.
export function crown(P, H, { R, y, z = 0, tube = 0.03, color, postColor = color, leaves = null, puffs = null }) {
  const surf = (x, zz) => H.c[1] + H.r[1] * Math.sqrt(Math.max(0, 1 - ((x - H.c[0]) / H.r[0]) ** 2 - ((zz - H.c[2]) / H.r[2]) ** 2))
  let minS = Infinity
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; minS = Math.min(minS, surf(R * Math.cos(a), z + R * Math.sin(a))) }
  const ringY = Math.max(minS + tube * 0.5, y - 0.03)
  P.arc([0, ringY, z], R, tube, Math.PI * 2, color, { rot: [Math.PI / 2, 0, 0] })
  if (ringY - tube > minS - 0.008) {
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4
      const x = R * Math.cos(a), zz = z + R * Math.sin(a)
      P.limb([x, surf(x, zz) - 0.03, zz], [x, ringY, zz], 0.02, postColor, { outline: false })
    }
  }
  if (leaves) { // 고리를 따라 바깥으로 누운 잎
    for (let k = 0; k < leaves.n; k++) {
      const a = (k * Math.PI * 2) / leaves.n + (leaves.start || 0)
      P.ell([R * Math.cos(a), ringY + 0.004, z + R * Math.sin(a)], [leaves.len ?? 0.045, 0.016, leaves.wid ?? 0.03], Array.isArray(leaves.color) ? leaves.color[k % leaves.color.length] : leaves.color, { rot: [0, -a, 0], outline: false })
    }
  }
  if (puffs) { // 고리 위 작은 방울(꽃·열매)
    for (let k = 0; k < puffs.n; k++) {
      const a = (k * Math.PI * 2) / puffs.n + (puffs.start || 0)
      P.ell([R * Math.cos(a), ringY + 0.012, z + R * Math.sin(a)], [puffs.r, puffs.r, puffs.r], Array.isArray(puffs.color) ? puffs.color[k % puffs.color.length] : puffs.color, { outline: false, small: true })
    }
  }
  return ringY
}
