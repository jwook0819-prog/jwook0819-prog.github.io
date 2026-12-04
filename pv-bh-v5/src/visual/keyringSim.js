// 인형 키링 '달랑달랑' 체인 — 렌더 전용 (물리 엔진·충돌체·게임 결과와 무관, 난수 없음).
// 키링 체인(구슬 N개 + 줄 + 끝의 스플릿 링)은 모델 본체에 합쳐지지 않고(partsKit.js), 여기서 인형마다 작은 위치 기반(Verlet) 체인으로 움직여 InstancedMesh 로 그린다.
//  · 앵커: 점프링 위쪽(인형 로컬 s) → 매 프레임 인형의 위치·회전·크기로 월드 변환해 고정
//  · 중력은 월드 -Y, 속도 감쇠, 거리 제약(PBD) 반복 3회(그래픽 낮음 2회)
//  · 몸 관통 방지: 인형 로컬 좌표에서 몸 부품(타원체·원통, partsKit 가 기록)과 비교해 구슬·스플릿 링 점을 표면 밖으로 밀어낸다
//  · 비용: 정지한 인형(앵커 안 움직이고 체인도 멈춤)은 시뮬레이션을 건너뛴다. 구슬·줄·링은 종류별 InstancedMesh 4개
//  · 정적 렌더(썸네일·도감)는 makeStaticKeyring 이 모델의 정지(늘어진) 자세 그대로 그린다
import * as THREE from 'three'
import { BIN, EXIT_SIZE } from '../config.js?v=37'

const GRAV = 12 // 월드 단위/s² (인형 키 ≈ 0.7~1 에 맞춰 약간 가볍게 → 달랑달랑 주기 ≈ 0.8초)
const DAMP_PER_SEC = 0.2 // 1초 뒤 속도 20% 만 남는다 (≈ 1~2초 흔들리다 멈춤)
const MAX_STEP = 0.1 // 한 스텝 최대 이동량 (폭주 방지)
const STEP = 1 / 60 // 고정 시뮬레이션 간격 (누적기)
const MAX_SUB = 3 // 한 프레임에 돌리는 최대 스텝 수 (탭 전환 등 긴 프레임 정리)
const CONTACT_KEEP = 0.9 // 몸·바닥에 닿은 구슬의 스텝당 접선 속도 유지율 (마찰)
const PUSH_SOFT = 0.7 // 몸 밀어내기: 한 번에 침투량의 이 비율만 민다 (소프트 충돌)
const PUSH_MAX = 0.04 // 한 번 밀기 최대량 (인형 로컬 단위)
const TELEPORT2 = 1.0 // 앵커가 한 프레임에 이만큼(거리², 월드) 넘게 움직이면 순간이동으로 보고 정지 자세로 다시 시작
const REST_FRAMES = 30 // 이 프레임 연속 멈춰 있으면 시뮬레이션 생략

const EXIT_INNER = BIN - EXIT_SIZE
const PD = new Float64Array(64 * 3) // 스텝 중 구슬별 접촉 밀림 합 (로컬)
const Y_AXIS = new THREE.Vector3(0, 1, 0)

// ---------- 작은 수학 도구 (할당 없이) ----------
const _r = [0, 0, 0]
// 쿼터니언 q=[x,y,z,w] 로 (x,y,z) 회전, s=-1 이면 역회전. 결과는 _r
function qrot(q, x, y, z, s = 1) {
  const qx = q[0] * s, qy = q[1] * s, qz = q[2] * s, qw = q[3]
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x)
  _r[0] = x + qw * tx + (qy * tz - qz * ty)
  _r[1] = y + qw * ty + (qz * tx - qx * tz)
  _r[2] = z + qw * tz + (qx * ty - qy * tx)
}

// 몸 부품을 빠르게 검사할 수 있는 형태로 정리 (종류당 1회)
function prepSolids(list) {
  return list.map((o) => {
    if (o.cyl) return { cyl: true, c: o.c, r: o.r, h: o.h, br: Math.hypot(o.r, o.h) }
    return { c: o.c, q: o.q, r: o.r, ir2: o.r.map((v) => 1 / (v * v)), br: Math.max(...o.r) }
  })
}

// 로컬 좌표 점(P[3i..])을 몸 부품 밖(거리 need 이상)으로 민다 (제자리). 움직였으면 true
function pushOut(S, P, i, need, acc) {
  const o3 = i * 3
  let moved = false
  const sx0 = P[o3], sy0 = P[o3 + 1], sz0 = P[o3 + 2]
  for (const o of S) {
    const px = P[o3], py = P[o3 + 1], pz = P[o3 + 2]
    const dx = px - o.c[0], dy = py - o.c[1], dz = pz - o.c[2]
    const lim = o.br + need
    if (dx * dx + dy * dy + dz * dz > lim * lim) continue
    if (o.cyl) {
      const dxz = Math.hypot(dx, dz)
      const a = dxz - o.r, b = Math.abs(dy) - o.h
      const d = Math.max(a, b)
      if (d >= need) continue
      if (a >= b) {
        const ux = dxz > 1e-6 ? dx / dxz : 0, uz = dxz > 1e-6 ? dz / dxz : 1
        const amt = Math.min((need - d) * PUSH_SOFT, PUSH_MAX); P[o3] += ux * amt; P[o3 + 2] += uz * amt
      } else P[o3 + 1] += (dy >= 0 ? 1 : -1) * Math.min((need - d) * PUSH_SOFT, PUSH_MAX)
      moved = true
    } else {
      qrot(o.q, dx, dy, dz)
      const vx = _r[0], vy = _r[1], vz = _r[2]
      const k0 = Math.hypot(vx / o.r[0], vy / o.r[1], vz / o.r[2])
      const gx = vx * o.ir2[0], gy = vy * o.ir2[1], gz = vz * o.ir2[2]
      const k1 = Math.hypot(gx, gy, gz)
      if (k1 < 1e-9) continue
      const d = (k0 * (k0 - 1)) / k1
      if (d >= need) continue
      qrot(o.q, gx / k1, gy / k1, gz / k1, -1)
      const st = Math.min((need - d) * PUSH_SOFT, PUSH_MAX)
      P[o3] += _r[0] * st; P[o3 + 1] += _r[1] * st; P[o3 + 2] += _r[2] * st
      moved = true
    }
  }
  if (acc) { acc[o3] += P[o3] - sx0; acc[o3 + 1] += P[o3 + 1] - sy0; acc[o3 + 2] += P[o3 + 2] - sz0 }
  return moved
}

// 스플릿 링 자세: 끝 점 e 에서 체인 방향으로 매달림. up=링의 위(체인 쪽), n=링 평면 법선(기준 ref 에 가깝게), x=up×n. 결과는 F 에 채운다
function ringFrame(P, NP, ref, F) {
  const e = (NP - 1) * 3, p = (NP - 2) * 3
  let dx = P[e] - P[p], dy = P[e + 1] - P[p + 1], dz = P[e + 2] - P[p + 2]
  const l = Math.hypot(dx, dy, dz) || 1
  dx /= l; dy /= l; dz /= l
  const ux = -dx, uy = -dy, uz = -dz
  let d = ref[0] * ux + ref[1] * uy + ref[2] * uz
  let nx = ref[0] - ux * d, ny = ref[1] - uy * d, nz = ref[2] - uz * d
  let nl = Math.hypot(nx, ny, nz)
  if (nl < 1e-3) { d = ux; nx = 1 - ux * d; ny = -uy * d; nz = -uz * d; nl = Math.hypot(nx, ny, nz) || 1 }
  nx /= nl; ny /= nl; nz /= nl
  F.dx = dx; F.dy = dy; F.dz = dz
  F.ux = ux; F.uy = uy; F.uz = uz
  F.nx = nx; F.ny = ny; F.nz = nz
  F.xx = uy * nz - uz * ny; F.xy = uz * nx - ux * nz; F.xz = ux * ny - uy * nx
}

// 월드(또는 로컬) 점들 → 구슬 NP-1개, 줄 NP-1개, 링 2개의 행렬. 크기 k(인형 배율) 적용
const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3()
const _F = {}
function chainMatrices(P, NP, ref, k, kr, set) {
  // set(kind, idx, matrix): kind 0 구슬, 1 줄, 2 링 바퀴 1, 3 링 바퀴 2
  const br = kr.br * k
  for (let i = 1; i < NP; i++) {
    _m.makeScale(br, br, br).setPosition(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])
    set(0, i - 1, _m)
  }
  const lr = kr.linkR * k
  for (let i = 0; i < NP - 1; i++) {
    _v1.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])
    _v2.set(P[i * 3 + 3], P[i * 3 + 4], P[i * 3 + 5])
    _v3.subVectors(_v2, _v1)
    const len = _v3.length() || 1e-4
    _q.setFromUnitVectors(Y_AXIS, _v3.multiplyScalar(1 / len))
    _v4.addVectors(_v1, _v2).multiplyScalar(0.5)
    _m.compose(_v4, _q, _v1.set(lr, len, lr))
    set(1, i, _m)
  }
  ringFrame(P, NP, ref, _F)
  const e = (NP - 1) * 3
  const s = kr.R2 * k
  const off = (kr.R2 - kr.tube * 0.5) * k
  const cx = P[e] + _F.dx * off, cy = P[e + 1] + _F.dy * off, cz = P[e + 2] + _F.dz * off
  _m.makeBasis(_v1.set(_F.xx * s, _F.xy * s, _F.xz * s), _v2.set(_F.ux * s, _F.uy * s, _F.uz * s), _v3.set(_F.nx * s, _F.ny * s, _F.nz * s)).setPosition(cx, cy, cz)
  set(2, 0, _m)
  const o2 = kr.tube * 0.8 * k
  _m.setPosition(cx + _F.nx * o2, cy + _F.ny * o2, cz + _F.nz * o2)
  set(3, 0, _m)
}

function makeMaterials(kr) {
  return [
    new THREE.MeshStandardMaterial({ color: kr.metal, metalness: 0.5, roughness: 0.4 }),
    new THREE.MeshStandardMaterial({ color: '#A9B1C2', metalness: 0.5, roughness: 0.4 }),
  ]
}
function makeGeos(kr) {
  const ratio = Math.min(0.5, kr.tube / kr.R2)
  return {
    bead: new THREE.SphereGeometry(1, 8, 6),
    link: new THREE.CylinderGeometry(1, 1, 1, 5, 1),
    ring1: new THREE.TorusGeometry(1, ratio, 6, 16),
    ring2: new THREE.TorusGeometry(1, ratio * 0.6, 6, 16),
  }
}

// 정적 렌더용(썸네일·도감): 모델의 정지 자세 체인을 Group 으로. 재질은 호출한 쪽이 아닌 여기서 만든다 (dispose 는 group.userData.dispose)
export function makeStaticKeyring(kr) {
  const g = new THREE.Group()
  const mats = makeMaterials(kr)
  const geos = makeGeos(kr)
  const NP = kr.pts.length
  const P = new Float64Array(NP * 3)
  kr.pts.forEach((p, i) => P.set(p, i * 3))
  const set = (kind, idx, m) => {
    const geo = kind === 0 ? geos.bead : kind === 1 ? geos.link : kind === 2 ? geos.ring1 : geos.ring2
    const mesh = new THREE.Mesh(geo, kind === 3 ? mats[1] : mats[0])
    mesh.matrixAutoUpdate = false
    mesh.matrix.copy(m)
    g.add(mesh)
  }
  chainMatrices(P, NP, [0, 0, 1], 1, kr, set)
  g.userData.dispose = () => { Object.values(geos).forEach((x) => x.dispose()); mats.forEach((x) => x.dispose()) }
  return g
}

// 게임용: 종류별 InstancedMesh + 인형별 시뮬레이션. models: {id: {keyring}}, maxCount: 종류별 최대 개수
export function createKeyringSystem(scene, models, ids, maxCount) {
  const types = {}
  for (const id of ids) {
    const kr = models[id].keyring
    if (!kr) continue
    const NP = kr.pts.length
    const n = Math.max(1, maxCount[id] || 0)
    const mats = makeMaterials(kr)
    const geos = makeGeos(kr)
    const mk = (geo, mat, per) => {
      const m = new THREE.InstancedMesh(geo, mat, n * per)
      m.frustumCulled = false
      m.count = 0
      m.visible = false // 개수 0 → 숨김 (end() 가 늘면 켠다)
      m.castShadow = false
      m.receiveShadow = false
      m.name = `keyring-${id}`
      scene.add(m)
      return m
    }
    const meshes = [mk(geos.bead, mats[0], NP - 1), mk(geos.link, mats[0], NP - 1), mk(geos.ring1, mats[0], 1), mk(geos.ring2, mats[1], 1)]
    const rest = new Float64Array(NP * 3)
    kr.pts.forEach((p, i) => rest.set(p, i * 3))
    const seg = []
    for (let i = 0; i < NP - 1; i++) seg.push(Math.hypot(rest[i * 3 + 3] - rest[i * 3], rest[i * 3 + 4] - rest[i * 3 + 1], rest[i * 3 + 5] - rest[i * 3 + 2]))
    types[id] = { kr, NP, n, meshes, geos, mats, rest, seg, S: prepSolids(kr.solids), cnt: 0 }
  }

  const states = new WeakMap()
  const L = new Float64Array(64 * 3) // 로컬 작업 배열 (NP ≤ 64)
  const tmp = new Float64Array(3)
  const ringTmp = {}
  const ref = [0, 0, 1]
  const refW = [0, 0, 1]

  function initState(T, st, body, k) {
    const t = body.translation(), r = body.rotation()
    st.q = [r.x, r.y, r.z, r.w]
    for (let i = 0; i < T.NP; i++) {
      qrot(st.q, T.rest[i * 3] * k, T.rest[i * 3 + 1] * k, T.rest[i * 3 + 2] * k)
      st.x[i * 3] = st.px[i * 3] = t.x + _r[0]
      st.x[i * 3 + 1] = st.px[i * 3 + 1] = t.y + _r[1]
      st.x[i * 3 + 2] = st.px[i * 3 + 2] = t.z + _r[2]
    }
    st.a = [st.x[0], st.x[1], st.x[2]]
    st.rest = 0
    st.acc = 0
  }

  // 인형 몸의 가장 낮은 점(월드 y) 근사: 몸 부품(타원체·원통)의 아래 끝 중 최솟값
  function dollBottom(T, q, t, k, u) {
    let low = Infinity
    for (const o of T.S) {
      const cy = t.y + k * (u[0] * o.c[0] + u[1] * o.c[1] + u[2] * o.c[2])
      let sup
      if (o.cyl) {
        const uy = Math.abs(u[1])
        sup = o.h * uy + o.r * Math.sqrt(Math.max(0, 1 - uy * uy))
      } else {
        qrot(o.q, u[0], u[1], u[2])
        sup = Math.hypot(_r[0] * o.r[0], _r[1] * o.r[1], _r[2] * o.r[2])
      }
      const b = cy - k * sup
      if (b < low) low = b
    }
    return low
  }

  // 고정 간격(STEP) 한 스텝. c = {t, q, k, u(월드 위쪽의 인형 로컬 방향), floorY}
  function step(T, st, c, h, iters) {
    const { t, q, k, u, floorY } = c
    const NP = T.NP
    const x = st.x, px = st.px
    const ax = st.a[0], ay = st.a[1], az = st.a[2]
    const damp = Math.pow(DAMP_PER_SEC, h)
    const g2 = GRAV * h * h
    // 1) Verlet 적분 (월드)
    for (let i = 1; i < NP; i++) {
      const o = i * 3
      let vx = (x[o] - px[o]) * damp, vy = (x[o + 1] - px[o + 1]) * damp, vz = (x[o + 2] - px[o + 2]) * damp
      const vl = Math.hypot(vx, vy, vz)
      if (vl > MAX_STEP) { const s = MAX_STEP / vl; vx *= s; vy *= s; vz *= s }
      px[o] = x[o]; px[o + 1] = x[o + 1]; px[o + 2] = x[o + 2]
      x[o] += vx; x[o + 1] += vy - g2; x[o + 2] += vz
    }
    x[0] = ax; x[1] = ay; x[2] = az
    px[0] = ax; px[1] = ay; px[2] = az
    // 2) 인형 로컬로 변환해 거리 제약 → 몸 밖으로 밀기 → 바닥 (충돌이 마지막이라 관통하지 않는다)
    for (let i = 0; i < NP; i++) {
      qrot(q, x[i * 3] - t.x, x[i * 3 + 1] - t.y, x[i * 3 + 2] - t.z, -1)
      L[i * 3] = _r[0] / k; L[i * 3 + 1] = _r[1] / k; L[i * 3 + 2] = _r[2] / k
    }
    PD.fill(0, 0, NP * 3)
    const kr = T.kr
    const needB = kr.br + 0.008
    const needR = kr.tube + 0.01
    const flBase = (floorY - t.y) / k // 바닥의 u·p 한계 (구슬 중심은 여기에 반지름을 더한 위)
    const flB = flBase + kr.br + 0.004
    const ringN = 6
    for (let it = 0; it < iters; it++) {
      L[0] = T.rest[0]; L[1] = T.rest[1]; L[2] = T.rest[2]
      for (let i = 0; i < NP - 1; i++) {
        const a = i * 3, b = a + 3
        const dx = L[b] - L[a], dy = L[b + 1] - L[a + 1], dz = L[b + 2] - L[a + 2]
        const d = Math.hypot(dx, dy, dz) || 1e-6
        const diff = (d - T.seg[i]) / d
        const wa = i === 0 ? 0 : 0.5, wb = i === 0 ? 1 : 0.5
        L[a] += dx * diff * wa; L[a + 1] += dy * diff * wa; L[a + 2] += dz * diff * wa
        L[b] -= dx * diff * wb; L[b + 1] -= dy * diff * wb; L[b + 2] -= dz * diff * wb
      }
      for (let i = 1; i < NP; i++) pushOut(T.S, L, i, needB, PD)
      if (it >= iters - 1) { // 스플릿 링 둘레 점도 몸 밖으로 (끝 점을 밀어 링 전체를 비킨다)
        ringFrame(L, NP, ref, ringTmp)
        const e = (NP - 1) * 3
        const off = kr.R2 - kr.tube * 0.5
        const cx = L[e] + ringTmp.dx * off, cy = L[e + 1] + ringTmp.dy * off, cz = L[e + 2] + ringTmp.dz * off
        let sx = 0, sy = 0, sz = 0
        for (let j = 0; j < ringN; j++) {
          const ang = (j / ringN) * Math.PI * 2
          const cc = Math.cos(ang) * kr.R2, s = Math.sin(ang) * kr.R2
          const bx = cx + ringTmp.xx * cc + ringTmp.ux * s, by = cy + ringTmp.xy * cc + ringTmp.uy * s, bz = cz + ringTmp.xz * cc + ringTmp.uz * s
          tmp[0] = bx; tmp[1] = by; tmp[2] = bz
          if (pushOut(T.S, tmp, 0, needR)) { sx += tmp[0] - bx; sy += tmp[1] - by; sz += tmp[2] - bz }
        }
        if (sx || sy || sz) { L[e] += sx; L[e + 1] += sy; L[e + 2] += sz; PD[e] += sx; PD[e + 1] += sy; PD[e + 2] += sz }
      }
      // 바닥: 구슬 중심 높이 ≥ 바닥 + 반지름 (u = 월드 위쪽의 로컬 방향)
      for (let i = 1; i < NP; i++) {
        const o = i * 3
        const def = flB - (u[0] * L[o] + u[1] * L[o + 1] + u[2] * L[o + 2])
        if (def > 0) {
          L[o] += u[0] * def; L[o + 1] += u[1] * def; L[o + 2] += u[2] * def
          PD[o] += u[0] * def; PD[o + 1] += u[1] * def; PD[o + 2] += u[2] * def
        }
      }
      // 스플릿 링 바닥: 링 중심에서 링이 뻗은 아래 끝(+굵기)이 바닥 아래로 내려가지 않게 끝 점을 올린다
      if (it >= iters - 1) {
        ringFrame(L, NP, ref, ringTmp)
        const e = (NP - 1) * 3
        const off = kr.R2 - kr.tube * 0.5
        const cu = u[0] * (L[e] + ringTmp.dx * off) + u[1] * (L[e + 1] + ringTmp.dy * off) + u[2] * (L[e + 2] + ringTmp.dz * off)
        const extNow = kr.R2 * Math.hypot(u[0] * ringTmp.xx + u[1] * ringTmp.xy + u[2] * ringTmp.xz, u[0] * ringTmp.ux + u[1] * ringTmp.uy + u[2] * ringTmp.uz) + kr.tube
        st.ext += (extNow - st.ext) * 0.05 // 링 자세가 매 스텝 바뀌며 떨리지 않게 천천히 따라간다
        const ext = st.ext
        const def = (flBase + 0.004 - (cu - ext)) * 0.5 // 절반씩 올려 링 자세 변화에 떨리지 않게
        if (def > 0) {
          L[e] += u[0] * def; L[e + 1] += u[1] * def; L[e + 2] += u[2] * def
          PD[e] += u[0] * def; PD[e + 1] += u[1] * def; PD[e + 2] += u[2] * def
        }
      }
    }
    // 3) 월드로 되돌리고, 접촉한 구슬은 밀려난 방향의 속도(튕김)를 없애고 접선 속도만 마찰로 줄인다
    let maxm = 0
    for (let i = 1; i < NP; i++) {
      const o = i * 3
      qrot(q, L[o] * k, L[o + 1] * k, L[o + 2] * k)
      x[o] = t.x + _r[0]; x[o + 1] = t.y + _r[1]; x[o + 2] = t.z + _r[2]
      let vx = x[o] - px[o], vy = x[o + 1] - px[o + 1], vz = x[o + 2] - px[o + 2]
      const m = vx * vx + vy * vy + vz * vz
      if (m > maxm) maxm = m
      const pl = Math.hypot(PD[o], PD[o + 1], PD[o + 2])
      if (pl > 1e-6) {
        qrot(q, PD[o], PD[o + 1], PD[o + 2])
        const nx = _r[0] / pl, ny = _r[1] / pl, nz = _r[2] / pl
        const vn = vx * nx + vy * ny + vz * nz
        if (vn > 0) { vx -= nx * vn; vy -= ny * vn; vz -= nz * vn }
        vx *= CONTACT_KEEP; vy *= CONTACT_KEEP; vz *= CONTACT_KEEP
        px[o] = x[o] - vx; px[o + 1] = x[o + 1] - vy; px[o + 2] = x[o + 2] - vz
      }
    }
    return maxm
  }

  function simulate(T, st, body, k, dt, iters, held) {
    const t = body.translation(), rq = body.rotation()
    const q = [rq.x, rq.y, rq.z, rq.w]
    // 앵커(점프링 위) 월드 위치
    qrot(q, T.rest[0] * k, T.rest[1] * k, T.rest[2] * k)
    const ax = t.x + _r[0], ay = t.y + _r[1], az = t.z + _r[2]
    const da = (ax - st.a[0]) ** 2 + (ay - st.a[1]) ** 2 + (az - st.a[2]) ** 2
    if (da > TELEPORT2) { initState(T, st, body, k); return }
    st.q = q
    const still = da < 1e-10
    st.a[0] = ax; st.a[1] = ay; st.a[2] = az
    if (still && st.rest >= REST_FRAMES) return // 멈춘 체인은 건너뜀 (앵커가 움직이면 바로 재개)
    // 고정 시간 간격 누적기 (프레임 간격이 들쭉날쭉해도 같은 스텝으로 풀이)
    st.acc = Math.min(st.acc + Math.min(dt, STEP * MAX_SUB), STEP * MAX_SUB)
    if (st.acc < STEP - 1e-6) return
    qrot(q, 0, 1, 0, -1)
    const u = [_r[0], _r[1], _r[2]]
    // 바닥 높이: 인형 몸 바닥 근처면 상자 바닥(0), 아니면(다른 인형·경사판 위, 출구 아래 등) 인형 몸 바닥 - 여유
    const bot = dollBottom(T, q, t, k, u)
    const inExit = t.x > EXIT_INNER - 0.3 && t.z > EXIT_INNER - 0.3
    // 바닥 높이 목표: 집게에 들렸거나 공중에서 움직이는(떨어지는) 인형은 체인이 몸 바닥 아래로 자유롭게 늘어져야 하므로 상자 바닥(출구 구멍 위는 바닥 없음).
    // 다른 인형 위에 가만히 놓인 인형만 몸 바닥 기준. 목표가 올라갈 때(들림→놓임)는 천천히 따라가 체인이 한 번에 튀어 오르지 않게 한다
    const lv = body.linvel()
    const airborne = held || (bot > 0.12 && lv.x * lv.x + lv.y * lv.y + lv.z * lv.z > 0.6)
    const target = airborne ? (inExit ? -10 : 0) : !inExit && bot < 0.12 ? 0 : bot - 0.03
    if (st.fy === undefined || target < st.fy) st.fy = target
    else st.fy += (target - st.fy) * Math.min(1, 5 * dt)
    const floorY = st.fy
    const c = { t, q, k, u, floorY }
    let maxm = 0
    while (st.acc >= STEP - 1e-6) {
      st.acc -= STEP
      maxm = step(T, st, c, STEP, iters)
    }
    st.rest = still && maxm < 2e-9 ? st.rest + 1 : 0
  }
  // 인형 한 개를 그린다: i = 같은 종류 안에서 몇 번째. 프레임마다 begin → draw 반복 → end
  function begin() { for (const id in types) types[id].cnt = 0 }
  function draw(id, i, p, dt, lowQ) {
    const T = types[id]
    if (!T || i >= T.n) return
    const body = p.body
    const k = p.scale || 1
    let st = states.get(body)
    if (!st) {
      st = { x: new Float64Array(T.NP * 3), px: new Float64Array(T.NP * 3), a: [0, 0, 0], q: [0, 0, 0, 1], rest: 0, acc: 0, ext: T.kr.R2 + T.kr.tube }
      states.set(body, st)
      initState(T, st, body, k)
    }
    simulate(T, st, body, k, dt, lowQ ? 2 : 3, !!p.held)
    qrot(st.q, 0, 0, 1)
    refW[0] = _r[0]; refW[1] = _r[1]; refW[2] = _r[2]
    const NP = T.NP
    chainMatrices(st.x, NP, refW, k, T.kr, (kind, idx, m) => {
      const mesh = T.meshes[kind]
      mesh.setMatrixAt(kind < 2 ? i * (NP - 1) + idx : i, m)
    })
    if (i + 1 > T.cnt) T.cnt = i + 1
  }
  function end() {
    for (const id in types) {
      const T = types[id]
      T.meshes[0].count = T.meshes[1].count = T.cnt * (T.NP - 1)
      T.meshes[2].count = T.meshes[3].count = T.cnt
      for (const m of T.meshes) {
        m.visible = m.count > 0
        if (m.count > 0) m.instanceMatrix.needsUpdate = true
      }
    }
  }
  function has(id) { return !!types[id] }
  function dispose() {
    for (const id in types) {
      const T = types[id]
      for (const m of T.meshes) { scene.remove(m); m.dispose() }
      Object.values(T.geos).forEach((x) => x.dispose())
      T.mats.forEach((x) => x.dispose())
    }
  }
  return { begin, draw, end, has, dispose }
}
