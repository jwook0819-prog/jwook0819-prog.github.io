// 크롬 집게 + 코일 케이블 + 상단 레일(갠트리) — 보이는 모양만.
// 실물 표준형 소 집게(사진 참고): 크롬 원통 허브 + 중간 칼라 + 가운데 플런저 막대(검은 팁) + 슬라이드 블록,
// 칼라·블록에서 내려오는 링크 암 2개씩이 발과 이어져 발이 벌어지고 오므라들 때 링크·블록이 같이 움직인다.
// 발은 물리 꺾은선(FINGER_SHAPE) 꼭짓점을 지나는 매끈한 곡선 판이고 아래쪽 절반은 반투명 흰 고무 슬리브.
// 허브·발·링크는 모두 "허브 몸체 좌표계(rig)" 안에 있고, rig 는 물리 허브(hubBody)의 위치·기울기를 그대로 따른다
// (허브가 진자 각도만큼 기울면 집게 전체가 기운다. 충돌체도 같은 기울기). 케이블은 캐리지 → 허브 목 끝.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  BIN,
  CEILING_Y,
  FINGER_SHAPE,
  FINGER_RADIUS,
  HUB_RADIUS,
  HUB_HALF_H,
  PLUNGER_BOTTOM,
} from '../config.js?v=39'
import { materials } from './palette.js?v=39'
import { TUNE } from '../tuning.js?v=39'
import { tierInfo, CLAW_TIER_MAX } from '../clawUpgrade.js?v=39'

const CLAW_TIER_TOP = CLAW_TIER_MAX

const M = materials()
const UP = new THREE.Vector3(0, 1, 0)

const RAIL_Y = CEILING_Y - 0.15 // 앞뒤 레일 높이
const BRIDGE_Y = RAIL_Y - 0.08 // 좌우로 움직이는 가로대
const CARRIAGE_Y = BRIDGE_Y - 0.2 // 집게를 매단 이동대 중심
const CARRIAGE_BOTTOM = CARRIAGE_Y - 0.15
const NECK_H = 0.2 // 허브 위 목 길이

function merged(list, mat, { cast = true } = {}) {
  const geos = list.map(([g, m]) => {
    const c = g.index ? g.toNonIndexed() : g.clone()
    if (!c.attributes.uv) c.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2))
    if (m) c.applyMatrix4(m)
    return c
  })
  const mesh = new THREE.Mesh(mergeGeometries(geos), mat)
  mesh.castShadow = cast
  return mesh
}
const at = (x, y, z, q = new THREE.Quaternion()) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1))

// 휘어지는 코일 스프링: 3차 베지어 곡선(캐리지 고정점 → 허브 목 끝)을 따라 나선을 감는다.
// 곡선이 바뀔 때마다 나선 피치만 늘어나고 단면 두께는 유지한다 (곡선 위 회전 최소 좌표계로 단면을 돌린다)
const _bp = new THREE.Vector3()
const _bt = new THREE.Vector3()
function bezier(c, t, P, T) {
  const u = 1 - t
  const a = u * u * u
  const b = 3 * u * u * t
  const d = 3 * u * t * t
  const e = t * t * t
  P.set(
    a * c[0].x + b * c[1].x + d * c[2].x + e * c[3].x,
    a * c[0].y + b * c[1].y + d * c[2].y + e * c[3].y,
    a * c[0].z + b * c[1].z + d * c[2].z + e * c[3].z,
  )
  const k0 = 3 * u * u
  const k1 = 6 * u * t
  const k2 = 3 * t * t
  T.set(
    k0 * (c[1].x - c[0].x) + k1 * (c[2].x - c[1].x) + k2 * (c[3].x - c[2].x),
    k0 * (c[1].y - c[0].y) + k1 * (c[2].y - c[1].y) + k2 * (c[3].y - c[2].y),
    k0 * (c[1].z - c[0].z) + k1 * (c[2].z - c[1].z) + k2 * (c[3].z - c[2].z),
  ).normalize()
}
function createCoil({ turns = 12, segPerTurn = 12, radial = 5, R = 0.06, r = 0.018 } = {}) {
  const n = turns * segPerTurn
  const count = (n + 1) * radial
  const pos = new Float32Array(count * 3)
  const off = new Float32Array(count * 3) // [단면 x, 단면 z, 축 방향 오프셋]
  const normals = new Float32Array(count * 3)
  let v = 0
  for (let j = 0; j <= n; j++) {
    const th = (j / segPerTurn) * Math.PI * 2
    const cx = Math.cos(th)
    const cz = Math.sin(th)
    for (let k = 0; k < radial; k++) {
      const ph = (k / radial) * Math.PI * 2
      const nx = cx * Math.cos(ph)
      const ny = Math.sin(ph)
      const nz = cz * Math.cos(ph)
      off[v * 3] = cx * R + nx * r
      off[v * 3 + 1] = cz * R + nz * r
      off[v * 3 + 2] = ny * r
      normals.set([nx, ny, nz], v * 3)
      v++
    }
  }
  const idx = []
  for (let j = 0; j < n; j++) {
    for (let k = 0; k < radial; k++) {
      const a = j * radial + k
      const b = j * radial + ((k + 1) % radial)
      const c = a + radial
      const d = b + radial
      idx.push(a, c, b, b, c, d)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geo.setIndex(idx)
  const mesh = new THREE.Mesh(geo, M.rubber)
  mesh.castShadow = true
  mesh.frustumCulled = false

  // 가운데 강선: 같은 곡선을 따르는 가는 관
  const WS = 20
  const WR = 6
  const wpos = new Float32Array((WS + 1) * WR * 3)
  const widx = []
  for (let j = 0; j < WS; j++) {
    for (let k = 0; k < WR; k++) {
      const a = j * WR + k
      const b = j * WR + ((k + 1) % WR)
      widx.push(a, a + WR, b, b, a + WR, b + WR)
    }
  }
  const wgeo = new THREE.BufferGeometry()
  wgeo.setAttribute('position', new THREE.BufferAttribute(wpos, 3))
  wgeo.setIndex(widx)
  const wire = new THREE.Mesh(wgeo, M.alu)
  wire.frustumCulled = false

  const P = new THREE.Vector3()
  const T = new THREE.Vector3()
  const U = new THREE.Vector3(1, 0, 0)
  const W = new THREE.Vector3()
  function sweep(c, arr, segs, ring, fill) {
    U.set(1, 0, 0)
    for (let j = 0; j <= segs; j++) {
      bezier(c, j / segs, P, T)
      U.addScaledVector(T, -U.dot(T)).normalize()
      W.crossVectors(T, U)
      for (let k = 0; k < ring; k++) fill((j * ring + k) * 3, k)
    }
  }
  // c: 베지어 제어점 4개(월드 좌표)
  function setCurve(c) {
    sweep(c, pos, n, radial, (o) => {
      const q = o
      const x = off[q]
      const z = off[q + 1]
      const y = off[q + 2]
      pos[o] = P.x + x * U.x + z * W.x - y * T.x
      pos[o + 1] = P.y + x * U.y + z * W.y - y * T.y
      pos[o + 2] = P.z + x * U.z + z * W.z - y * T.z
    })
    geo.attributes.position.needsUpdate = true
    sweep(c, wpos, WS, WR, (o, k) => {
      const a = (k / WR) * Math.PI * 2
      const cx = Math.cos(a) * 0.012
      const cz = Math.sin(a) * 0.012
      wpos[o] = P.x + cx * U.x + cz * W.x
      wpos[o + 1] = P.y + cx * U.y + cz * W.y
      wpos[o + 2] = P.z + cx * U.z + cz * W.z
    })
    wgeo.attributes.position.needsUpdate = true
    wgeo.computeVertexNormals()
  }
  return { mesh, wire, setCurve }
}

// 발 한 개(납작한 판)를 매끈한 곡선을 따라 쓸어 만든다 (발 몸체 기준 좌표, 경첩 = 원점)
// 곡선은 물리 꺾은선 FINGER_SHAPE 의 꼭짓점을 지나는 Catmull-Rom (물리 캡슐과 같은 자리, 꺾인 곳만 둥글게).
// 단면: 둥근 직사각형, 폭(경첩 축 방향) PLATE_W x 두께 PLATE_T. 끝은 가늘어지며 둥글게 닫힌다
const PLATE_W = 0.11
const PLATE_T = 0.085
const CONTACT_T = (FINGER_RADIUS * 2) / PLATE_T // 크롬 판 두께를 물리 발 지름(2*FINGER_RADIUS)에 맞추는 배율 (약 1.29)
const SLEEVE_U = 0.5 // 아래 절반(곡선 길이 비율)은 반투명 흰 고무 슬리브
function fingerCurve(radial) {
  const pts = FINGER_SHAPE.map(([d, y]) => radial.clone().multiplyScalar(d).setY(y))
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal')
}
// tScale: 두께(접촉 방향)만 더 키우는 배율. 물리 발 캡슐 반지름(FINGER_RADIUS)과 보이는 두께를 맞춰 인형과 발 사이에 틈이 보이지 않게 한다
function sweepPlate(curve, axis, u0, u1, { scale = 1, tScale = 1, taperEnd = false, segs = 20, ring = 14 } = {}) {
  const pos = []
  const idx = []
  const total = curve.getLength()
  const T = new THREE.Vector3()
  const N = new THREE.Vector3()
  const P = new THREE.Vector3()
  for (let j = 0; j <= segs; j++) {
    const u = u0 + ((u1 - u0) * j) / segs
    curve.getPointAt(u, P)
    curve.getTangentAt(u, T)
    N.crossVectors(T, axis).normalize()
    let k = scale
    if (taperEnd) {
      const left = (1 - u) * total // 끝 0.05 길이에서 둥글게 가늘어짐
      if (left < 0.05) k *= Math.sqrt(Math.max(0.02, left / 0.05))
    }
    for (let i = 0; i < ring; i++) {
      const a = (i / ring) * Math.PI * 2
      const cx = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.45 // 둥근 직사각형(초타원)
      const cy = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.45
      const w = cx * (PLATE_W / 2) * k
      const t = cy * (PLATE_T / 2) * k * tScale
      pos.push(P.x + axis.x * w + N.x * t, P.y + axis.y * w + N.y * t, P.z + axis.z * w + N.z * t)
    }
  }
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < ring; i++) {
      const a = j * ring + i
      const b = j * ring + ((i + 1) % ring)
      idx.push(a, a + ring, b, b, a + ring, b + ring)
    }
  }
  // 양 끝 막기 (가운데 점으로 부채꼴)
  for (const [j, flip] of [
    [0, true],
    [segs, false],
  ]) {
    const c = pos.length / 3
    const m = [0, 0, 0]
    for (let i = 0; i < ring; i++) for (let e = 0; e < 3; e++) m[e] += pos[(j * ring + i) * 3 + e] / ring
    pos.push(...m)
    for (let i = 0; i < ring; i++) {
      const a = j * ring + i
      const b = j * ring + ((i + 1) % ring)
      if (flip) idx.push(c, b, a)
      else idx.push(c, a, b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)) // 다른 부품과 합치려면 같은 속성이 필요
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// 반짝이 별 무늬 (64x64 한 장을 모든 스프라이트가 공유)
function makeSparkTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  rg.addColorStop(0, 'rgba(255,255,255,1)')
  rg.addColorStop(0.18, 'rgba(255,240,170,0.85)')
  rg.addColorStop(1, 'rgba(255,200,60,0)')
  g.fillStyle = rg
  g.fillRect(0, 0, 64, 64)
  g.fillStyle = '#fff'
  g.strokeStyle = 'rgba(255,170,20,0.95)'
  g.lineWidth = 3
  g.beginPath() // 네 갈래 별
  g.moveTo(32, 0)
  g.lineTo(37, 27)
  g.lineTo(64, 32)
  g.lineTo(37, 37)
  g.lineTo(32, 64)
  g.lineTo(27, 37)
  g.lineTo(0, 32)
  g.lineTo(27, 27)
  g.closePath()
  g.stroke()
  g.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function createClawVisual(scene, claw) {
  const root = new THREE.Group()
  root.name = 'clawVisual'
  const trim = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, metalness: 0.4, roughness: 0.5, envMapIntensity: 0.6 }) // 보라 마감 링 (참고 사진)
  // 반투명 흰 고무 슬리브 (발 아래 절반) — 안쪽 크롬이 비쳐 보인다
  const sleeveMat = new THREE.MeshPhysicalMaterial({ color: 0xf6f9ff, roughness: 0.22, transparent: true, opacity: 0.8, depthWrite: false })
  const chromeMat = M.chrome.clone() // 집게 전용 크롬(다른 부품과 공유하지 않음): 업그레이드 단계마다 색 틴트가 바뀐다
  // 단계 장식(보이는 부속만): 보석(허브 칼라), 발 끝 빛 띠, 허브 빛 링, 전설 반짝이. 모양은 한 번만 만들고 단계에 따라 보이기만 바꾼다
  const gemMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.15, roughness: 0.12, emissive: 0xffffff, emissiveIntensity: 0.8, envMapIntensity: 1.2 })
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.3, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.9 })
  const sparkTex = makeSparkTexture()
  const sparks = [] // { sp, ph, sz }
  // 단계별 빛(발광 기본값 base, 맥박 크기 amp, 맥박 속도 spd, 보석, 발 띠 개수). 올라갈수록 화려해진다. 반짝이는 별은 전설만
  const GLOW = [
    { base: 0, amp: 0, spd: 0, gem: 0, band: 0 },
    { base: 0.35, amp: 0.08, spd: 1.6, gem: 1, band: 0 },
    { base: 0.5, amp: 0.15, spd: 2.0, gem: 1, band: 1 },
    { base: 0.65, amp: 0.25, spd: 2.4, gem: 1, band: 2 },
    { base: 0.85, amp: 0.4, spd: 3.0, gem: 1, band: 2 },
  ]
  const CHROME_EM = [0, 0.16, 0.2, 0.24, 0.3] // 진한 색이 조명 아래에서도 뚜렷하게 보이도록 크롬 자체 발광을 약간 깐다
  let curTier = 0
  let curGlow = GLOW[0]
  let themeId = 'korea' // 나라 테마(붐힐마을이면 물풍선 집게)

  // rig = 허브 몸체 좌표계. 위치·기울기는 매 프레임 물리 허브(hubBody)를 따른다 (원점 = 허브 중심, 아래 = 케이블 방향)
  const rig = new THREE.Group()
  root.add(rig)

  // ---------- 허브(몸통): 크롬 원통 + 홈 + 위 어두운 캡 + 중간 칼라 + 아래 보라 링 + 경첩 블록(양쪽 판 + 핀) ----------
  const h = HUB_HALF_H
  const r = HUB_RADIUS
  const COLLAR_R = r + 0.045
  const COLLAR_Y = -0.02
  const prof = [
    [0, -h],
    [r - 0.04, -h],
    [r, -h + 0.04],
    [r, h - 0.03],
    [r - 0.04, h],
    [0.09, h],
    [0, h],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const X90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)
  const hubChrome = [
    [new THREE.LatheGeometry(prof, 32)],
    [new THREE.CylinderGeometry(0.07, 0.07, NECK_H, 14), at(0, h + NECK_H / 2, 0)],
    [new THREE.CylinderGeometry(COLLAR_R, COLLAR_R, 0.12, 32), at(0, COLLAR_Y, 0)], // 중간 칼라
    [new THREE.TorusGeometry(COLLAR_R + 0.002, 0.014, 6, 32), at(0, COLLAR_Y + 0.06, 0, X90)],
    [new THREE.TorusGeometry(COLLAR_R + 0.002, 0.014, 6, 32), at(0, COLLAR_Y - 0.06, 0, X90)],
    [new THREE.TorusGeometry(r + 0.004, 0.012, 6, 32), at(0, 0.115, 0, X90)],
  ]
  const hubDark = [
    [new THREE.CylinderGeometry(r * 0.9, r * 0.97, 0.06, 28), at(0, h + 0.025, 0)], // 위 캡
    [new THREE.CylinderGeometry(0.1, 0.1, 0.05, 18), at(0, h + NECK_H - 0.02, 0)],
    [new THREE.CylinderGeometry(0.13, 0.13, 0.04, 18), at(0, -h - 0.01, 0)], // 아래 받침
  ]
  const hubTrim = [[new THREE.TorusGeometry(r - 0.005, 0.022, 8, 32), at(0, -h + 0.035, 0, X90)]]

  // ---------- 나라 테마 장식: 붐힐마을 '물풍선 집게' (2026-12 v37) ----------
  // 허브를 감싸는 반투명 물풍선 껍질 + 꼭지 + 매달린 물방울. 물리·충돌체는 건드리지 않고 보이는 부속만 더한다.
  // 다른 나라에서는 꺼 두고, 붐힐 스테이지에 들어갈 때 setTheme('boomhill') 로 켠다.
  const balloon = new THREE.Group()
  balloon.name = 'waterBalloon'
  balloon.visible = false
  rig.add(balloon)
  const balloonMat = new THREE.MeshPhysicalMaterial({
    color: 0x2f8bff,
    roughness: 0.07,
    metalness: 0.0,
    transparent: true,
    opacity: 0.78,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 2.2,
    emissive: 0x0f3f96,
    emissiveIntensity: 0.5,
  })
  const balloonShell = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), balloonMat)
  balloonShell.scale.set(0.36, 0.325, 0.36)
  balloonShell.renderOrder = 2
  balloon.add(balloonShell)
  // 위쪽 꼭지(묶은 자리) + 금색 실
  const knotMat = new THREE.MeshStandardMaterial({ color: 0x0b2f74, roughness: 0.35, metalness: 0.25 })
  // 꼭지는 앞쪽 위로 비스듬히 — 위에서 내려오는 스프링·목에 가리지 않고 카메라에 보이게
  const knot = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.06, 0.11, 12), knotMat)
  knot.position.set(0, 0.285, 0.2)
  knot.rotation.x = -0.5
  balloon.add(knot)
  const knotRing = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.013, 6, 14), new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.3, metalness: 0.7 }))
  knotRing.position.set(0, 0.345, 0.225)
  knotRing.rotation.x = Math.PI / 2 - 0.5
  balloon.add(knotRing)
  // 표면 하이라이트(빛 반사) — 물풍선이 젖은 느낌을 준다
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false })
  const shine = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), shineMat)
  shine.scale.set(0.075, 0.045, 0.05)
  shine.position.set(-0.12, 0.13, 0.24)
  balloon.add(shine)
  // 아래에 매달린 물방울 두 개
  const beadMat = new THREE.MeshPhysicalMaterial({ color: 0x9fe4ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.85, envMapIntensity: 1.6, clearcoat: 1 })
  const beads = []
  for (const [bx, bz, bs] of [
    [0.17, 0.16, 0.045],
    [-0.2, 0.06, 0.032],
  ]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(bs, 10, 8), beadMat)
    b.position.set(bx, -0.27, bz)
    balloon.add(b)
    beads.push(b)
  }
  const BLOCK_R = 0.075 // 슬라이드 블록의 링크 연결점이 플런저 축에서 떨어진 거리
  const Q_LOCAL = (radial) => radial.clone().multiplyScalar(0.06).setY(-0.4) // 링크가 발에 붙는 점 (발 몸체 기준)
  for (const f of claw.fingers) {
    const yawQ = new THREE.Quaternion().setFromAxisAngle(UP, -f.yaw) // 로컬 x = 바깥, 로컬 z = 경첩 축
    const ax = f.axis
    const rad = new THREE.Vector3(Math.cos(f.yaw), 0, Math.sin(f.yaw))
    for (const side of [-1, 1]) {
      const off = (PLATE_W / 2 + 0.018) * side
      hubChrome.push([new THREE.BoxGeometry(0.11, 0.12, 0.022), at(f.hinge.x + ax.x * off, f.hinge.y + 0.02, f.hinge.z + ax.z * off, yawQ)])
    }
    hubChrome.push([new THREE.BoxGeometry(0.09, 0.06, PLATE_W + 0.06), at(f.hinge.x * 0.82, f.hinge.y + 0.075, f.hinge.z * 0.82, yawQ)])
    hubDark.push([new THREE.CylinderGeometry(0.02, 0.02, PLATE_W + 0.08, 10), at(f.hinge.x, f.hinge.y, f.hinge.z, new THREE.Quaternion().setFromUnitVectors(UP, ax))])
    // 칼라 옆 링크 핀 (리벳)
    hubDark.push([new THREE.CylinderGeometry(0.022, 0.022, 0.06, 10), at(rad.x * (COLLAR_R + 0.01), COLLAR_Y, rad.z * (COLLAR_R + 0.01), new THREE.Quaternion().setFromUnitVectors(UP, ax))])
  }
  // 플런저(가운데 막대) + 검은 팁 — v5: 발이 길어져 발 끝보다 확실히 위에서 끝나도록 짧게 줄였다 (하강 시 플런저가 먼저 닿지 않게)
  // (PLUNGER_BOTTOM 은 config.js: 물리 충돌체(claw.js 플런저 캡슐)와 같은 값을 쓴다)
  const rodH = h - PLUNGER_BOTTOM
  hubChrome.push([new THREE.CylinderGeometry(0.028, 0.028, rodH, 12), at(0, (h + PLUNGER_BOTTOM) / 2, 0)])
  hubDark.push([new THREE.CylinderGeometry(0.048, 0.04, 0.2, 12), at(0, PLUNGER_BOTTOM + 0.02, 0)])
  hubDark.push([new THREE.SphereGeometry(0.04, 12, 8), at(0, PLUNGER_BOTTOM - 0.08, 0)])
  rig.add(merged(hubChrome, chromeMat), merged(hubDark, M.dark), merged(hubTrim, trim))
  // 허브 빛 링 3개(희귀 이상: 칼라 위아래·목) + 칼라 보석(발마다 1개, 고급 이상)
  const hubGlow = merged(
    [
      [new THREE.TorusGeometry(COLLAR_R + 0.008, 0.016, 6, 32), at(0, COLLAR_Y + 0.06, 0, X90)],
      [new THREE.TorusGeometry(COLLAR_R + 0.008, 0.016, 6, 32), at(0, COLLAR_Y - 0.06, 0, X90)],
      [new THREE.TorusGeometry(r + 0.012, 0.016, 6, 32), at(0, 0.115, 0, X90)],
    ],
    glowMat,
    { cast: false },
  )
  rig.add(hubGlow)
  const gemList = claw.fingers.map((f) => {
    const rad = new THREE.Vector3(Math.cos(f.yaw), 0, Math.sin(f.yaw))
    const gq = new THREE.Quaternion().setFromAxisAngle(UP, -f.yaw)
    return [new THREE.OctahedronGeometry(0.068, 0), new THREE.Matrix4().compose(new THREE.Vector3(rad.x * (COLLAR_R + 0.03), COLLAR_Y, rad.z * (COLLAR_R + 0.03)), gq, new THREE.Vector3(0.7, 1.25, 0.9))]
  })
  const gems = merged(gemList, gemMat, { cast: false })
  rig.add(gems)

  // 슬라이드 블록: 플런저를 따라 오르내린다 (위치는 매 프레임 링크 길이로 정해진다)
  const blockGeo = [
    [new THREE.CylinderGeometry(0.075, 0.075, 0.1, 18)],
    [new THREE.CylinderGeometry(0.082, 0.082, 0.02, 18), at(0, 0.05, 0)],
    [new THREE.CylinderGeometry(0.082, 0.082, 0.02, 18), at(0, -0.05, 0)],
  ]
  for (const f of claw.fingers) {
    const rad = new THREE.Vector3(Math.cos(f.yaw), 0, Math.sin(f.yaw))
    const yawQ = new THREE.Quaternion().setFromAxisAngle(UP, -f.yaw)
    blockGeo.push([new THREE.BoxGeometry(0.08, 0.07, 0.05), at(rad.x * 0.07, 0, rad.z * 0.07, yawQ)])
  }
  const block = merged(blockGeo, chromeMat)
  rig.add(block)

  // ---------- 발 3개: 매끈한 곡선의 납작한 크롬 판 + 아래 절반 반투명 흰 슬리브 + 경첩 마디 + 링크 핀 ----------
  const fingerGroups = claw.fingers.map((f) => {
    const radial = new THREE.Vector3(Math.cos(f.yaw), 0, Math.sin(f.yaw))
    const curve = fingerCurve(radial)
    const q = Q_LOCAL(radial)
    const chrome = [
      [sweepPlate(curve, f.axis, 0, 1, { segs: 36, taperEnd: true, tScale: CONTACT_T })],
      [new THREE.CylinderGeometry(0.042, 0.042, PLATE_W + 0.01, 14), at(0, 0, 0, new THREE.Quaternion().setFromUnitVectors(UP, f.axis))], // 경첩 마디
      [new THREE.CylinderGeometry(0.03, 0.03, PLATE_W + 0.05, 12), at(q.x, q.y, q.z, new THREE.Quaternion().setFromUnitVectors(UP, f.axis))], // 링크 핀
    ]
    const sleeve = [[sweepPlate(curve, f.axis, SLEEVE_U, 1, { scale: 1.3, tScale: CONTACT_T * 1.08, taperEnd: true, segs: 20 })]]
    const g = new THREE.Group()
    const sm = merged(sleeve, sleeveMat, { cast: false })
    sm.renderOrder = 5
    g.add(merged(chrome, chromeMat), sm)
    // 발 빛 띠: 슬리브 윗선(희귀 이상), 윗마디 띠(영웅 이상)
    const band1 = merged([[sweepPlate(curve, f.axis, 0.455, 0.53, { scale: 1.42, tScale: CONTACT_T * 1.2, segs: 6 })]], glowMat, { cast: false })
    const band2 = merged([[sweepPlate(curve, f.axis, 0.2, 0.25, { scale: 1.3, tScale: CONTACT_T * 1.15, segs: 4 })]], glowMat, { cast: false })
    g.add(band1, band2)
    // 전설 반짝이: 발끝 가까이 별 1개 (사인파로 천천히 깜빡)
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }))
    sp.position.copy(curve.getPointAt(0.9)).addScaledVector(radial, 0.06)
    sp.renderOrder = 8
    sp.visible = false
    g.add(sp)
    sparks.push({ sp, ph: sparks.length * 1.7, sz: 0.42 })
    g.userData = { band1, band2 }
    rig.add(g)
    return g
  })

  // 허브 둘레 반짝이 2개
  for (const [x, y, z, sz] of [[0.2, 0.22, 0.14, 0.5], [-0.2, -0.05, 0.18, 0.4]]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }))
    sp.position.set(x, y, z)
    sp.renderOrder = 8
    sp.visible = false
    rig.add(sp)
    sparks.push({ sp, ph: sparks.length * 1.7, sz })
  }

  // ---------- 링크 암: (칼라 → 발) 위 링크, (슬라이드 블록 → 발) 아래 링크. 납작한 알루미늄 판 ----------
  const barGeo = new THREE.BoxGeometry(0.05, 1, 0.016)
  const makeBar = () => {
    const bar = new THREE.Mesh(barGeo, M.alu)
    bar.castShadow = true
    rig.add(bar)
    return bar
  }
  const links = claw.fingers.map((f) => {
    const radial = new THREE.Vector3(Math.cos(f.yaw), 0, Math.sin(f.yaw))
    return {
      up: makeBar(),
      low: makeBar(),
      radial,
      axis: f.axis.clone(),
      q: Q_LOCAL(radial),
      collar: radial.clone().multiplyScalar(COLLAR_R + 0.015).setY(COLLAR_Y), // 칼라 쪽 연결점 (허브 중심 기준)
      Qh: new THREE.Vector3(), // 발 쪽 연결점 (허브 좌표, 매 프레임)
    }
  })
  const LINK_LEN = 0.5 // 블록 → 발 링크 길이 (블록 높이가 발 각도로 정해진다)

  // ---------- 케이블 (강선 + 코일) ----------
  // 그룹의 원점 = 캐리지 아래(고정 점), 케이블은 여기서 허브 목 끝까지 늘어진다. 허브가 기울면 목 끝도 같이 움직인다
  // 월드 좌표로 직접 그리는 휘어진 곡선이라 그룹은 원점에 둔다
  const coil = createCoil()
  root.add(coil.mesh, coil.wire)
  // 스프링 아래쪽이 살짝 늦게 따라오게 하는 2차 지연 (허브 목 끝 위치를 따라가는 가상의 점)
  const lagTop = new THREE.Vector3()
  const lagVel = new THREE.Vector3()
  let lagInit = false
  let lastNow = performance.now() / 1000
  const bez = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const hubUp = new THREE.Vector3()
  const bow = new THREE.Vector3()
  const straight = new THREE.Vector3()

  // ---------- 상단 레일(갠트리): 앞뒤 레일 고정, 가로대는 x, 이동대는 x·z 로 집게를 따라간다 ----------
  const railZ = BIN - 0.12
  const rails = merged(
    [
      [new THREE.BoxGeometry(BIN * 2, 0.07, 0.1), at(0, RAIL_Y, railZ)],
      [new THREE.BoxGeometry(BIN * 2, 0.07, 0.1), at(0, RAIL_Y, -railZ)],
    ],
    M.alu,
    { cast: false },
  )
  root.add(rails)
  const bridge = merged(
    [
      [new THREE.BoxGeometry(0.14, 0.09, railZ * 2), at(0, BRIDGE_Y, 0)],
      [new THREE.BoxGeometry(0.26, 0.12, 0.16), at(0, RAIL_Y, railZ)],
      [new THREE.BoxGeometry(0.26, 0.12, 0.16), at(0, RAIL_Y, -railZ)],
    ],
    M.alu,
    { cast: false },
  )
  root.add(bridge)
  const carriage = new THREE.Group()
  carriage.add(
    merged([[new RoundedBoxGeometry(0.5, 0.3, 0.46, 3, 0.07), at(0, CARRIAGE_Y, 0)]], M.cream, { cast: false }),
    merged(
      [
        [new RoundedBoxGeometry(0.52, 0.06, 0.48, 2, 0.03), at(0, CARRIAGE_Y - 0.03, 0)],
        [new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), at(0, CARRIAGE_BOTTOM - 0.02, 0)],
      ],
      M.bodyDeep,
      { cast: false },
    ),
  )
  root.add(carriage)

  scene.add(root)

  // 렌더 프레임마다: 물리 물체의 위치·기울기를 그대로 옮겨 그린다
  // 캐리지(레일·이동대)는 조이스틱 위치(claw.hub), 허브는 흔들린 실제 위치·기울기(hubBody)를 따른다
  const pivot = new THREE.Vector3()
  const top = new THREE.Vector3()
  const hubQ = new THREE.Quaternion()
  const invQ = new THREE.Quaternion()
  const rb = new THREE.Vector3()
  const rd = new THREE.Vector3()
  const bx = new THREE.Vector3()
  const bz = new THREE.Vector3()
  const basis = new THREE.Matrix4()
  // 두 점을 잇는 링크 판 놓기 (판의 넓은 면이 경첩 축 방향)
  function placeBar(bar, a, b, axis) {
    rd.subVectors(b, a)
    const len = Math.max(rd.length(), 1e-4)
    rd.divideScalar(len)
    bx.copy(axis).addScaledVector(rd, -axis.dot(rd)).normalize()
    bz.crossVectors(bx, rd)
    basis.makeBasis(bx, rd, bz)
    bar.quaternion.setFromRotationMatrix(basis)
    bar.position.copy(a).addScaledVector(rd, len / 2)
    bar.scale.set(1, len, 1)
  }
  // 잡힘 연출: 집게가 잠깐 바르르 떨린다 (보이는 모양만, 물리 위치는 그대로. 무작위 없이 사인파)
  let shakeUntil = 0
  let shakeLen = 0
  function shake(seconds = 0.2) {
    shakeLen = seconds
    shakeUntil = performance.now() / 1000 + seconds
  }
  function update() {
    const t = claw.hubBody.translation()
    const hr = claw.hubBody.rotation()
    hubQ.set(hr.x, hr.y, hr.z, hr.w)
    invQ.copy(hubQ).invert()
    const now = performance.now() / 1000
    const left = shakeUntil - now
    const amp = left > 0 ? 0.018 * (left / shakeLen) : 0
    const sx = amp * Math.sin(now * 95)
    const sz = amp * Math.cos(now * 77)
    pulseStep(now)
    // 물풍선 껍질: 살아 있는 물처럼 살짝 출렁이고 하이라이트가 따라 흐른다
    if (balloon.visible) {
      const w = now * 6.2
      balloon.scale.set(1 + 0.035 * Math.sin(w), 1 - 0.04 * Math.sin(w), 1 + 0.035 * Math.cos(w * 0.8))
      balloonMat.opacity = 0.74 + 0.06 * Math.sin(w * 0.9)
      for (let i = 0; i < beads.length; i++) beads[i].position.y = -0.27 - 0.012 * Math.sin(w * 1.3 + i * 2.1)
    }
    rig.position.set(t.x + sx, t.y, t.z + sz)
    rig.quaternion.copy(hubQ)
    // 발: 허브 좌표계에서의 상대 자세 (물리 발의 위치·회전 그대로)
    let yb = 0
    claw.fingers.forEach((f, i) => {
      const p = f.body.translation()
      const q = f.body.rotation()
      const g = fingerGroups[i]
      g.position.set(p.x - t.x, p.y - t.y, p.z - t.z).applyQuaternion(invQ)
      g.quaternion.set(q.x, q.y, q.z, q.w).premultiply(invQ)
      const L = links[i]
      L.Qh.copy(L.q).applyQuaternion(g.quaternion).add(g.position)
      const rho = Math.hypot(L.Qh.x, L.Qh.z) - BLOCK_R // 블록 연결점과의 수평 거리 (링크 길이는 일정)
      // 블록은 링크 연결점보다 "위"(허브 아래면 근처)에 둔다. 예전에는 아래(y -0.8~-1.0)에 매달려 블록·아래 링크가 인형을 잡는 한가운데를 가로질렀는데 충돌체가 없어 인형이 관통해 보였다
      yb += L.Qh.y + Math.sqrt(Math.max(LINK_LEN * LINK_LEN - rho * rho, 0))
    })
    yb /= claw.fingers.length
    block.position.set(0, yb, 0)
    links.forEach((L) => {
      placeBar(L.up, L.collar, L.Qh, L.axis)
      rb.copy(L.radial).multiplyScalar(BLOCK_R).setY(yb)
      placeBar(L.low, rb, L.Qh, L.axis)
    })
    // 스프링: 캐리지 아래 고정 점(세로로 매달림) → 기울어진 허브 목 끝(허브 축 방향으로 들어감)을 잇는 휘어진 곡선.
    // 허브 목 끝을 지연 추적하는 점(lagTop)과의 차이만큼 아래쪽이 더 휘어 흔들림 반대쪽으로 늘어졌다가 따라온다 (TUNE.bend 로 정도 조절)
    pivot.set(claw.hub.x, CARRIAGE_BOTTOM, claw.hub.z)
    top.set(0, h + NECK_H, 0).applyQuaternion(hubQ)
    top.x += t.x
    top.y += t.y
    top.z += t.z
    const dt = Math.min(0.05, Math.max(0.001, now - lastNow))
    lastNow = now
    if (!lagInit || lagTop.distanceToSquared(top) > 4) {
      lagTop.copy(top)
      lagVel.set(0, 0, 0)
      lagInit = true
    }
    const OM = 16 // 지연 추적의 고유 각진동수 (약 2.5Hz). 감쇠비 0.35 → 살짝 출렁이며 따라옴
    lagVel.x += ((top.x - lagTop.x) * OM * OM - 2 * 0.35 * OM * lagVel.x) * dt
    lagVel.y += ((top.y - lagTop.y) * OM * OM - 2 * 0.35 * OM * lagVel.y) * dt
    lagVel.z += ((top.z - lagTop.z) * OM * OM - 2 * 0.35 * OM * lagVel.z) * dt
    lagTop.addScaledVector(lagVel, dt)
    const L = Math.max(0.05, pivot.distanceTo(top))
    const bend = TUNE.bend
    const nat = Math.min(1, bend) // 0 = 곧은 선, 1 = 자연스러운 곡선
    bow.subVectors(lagTop, top).multiplyScalar(3 * bend)
    if (bow.length() > 0.35) bow.setLength(0.35)
    hubUp.set(0, 1, 0).applyQuaternion(hubQ)
    straight.subVectors(top, pivot)
    bez[0].copy(pivot)
    bez[3].copy(top)
    bez[1].set(0, -1, 0).multiplyScalar(0.38 * L).add(pivot).lerp(bez[0].clone().addScaledVector(straight, 0.33), 1 - nat).addScaledVector(bow, 0.35)
    bez[2].copy(hubUp).multiplyScalar(0.38 * L).add(top).lerp(bez[3].clone().addScaledVector(straight, -0.33), 1 - nat).add(bow)
    coil.setCurve(bez)
    bridge.position.x = claw.hub.x
    carriage.position.set(claw.hub.x, 0, claw.hub.z)
  }
  update()

  // 맥박: 단계가 높을수록 빠르고 크게 은은히 깜빡인다 (재질 값만 바꿈, 광원·셰이더 추가 없음)
  function pulseStep(now) {
    const g = curGlow
    if (!g.spd) return
    const w = 0.5 + 0.5 * Math.sin(now * g.spd)
    const e = g.base + g.amp * w
    glowMat.emissiveIntensity = e + 0.3
    gemMat.emissiveIntensity = e + 0.5
    chromeMat.emissiveIntensity = CHROME_EM[curTier] + (curTier >= 2 ? 0.05 * curTier * w : 0)
    trim.emissiveIntensity = 0.3 + e * 0.5
    if (curTier === CLAW_TIER_TOP) {
      for (const s of sparks) {
        const k = Math.max(0, Math.sin(now * 2.2 + s.ph)) ** 3 // 가끔씩 반짝
        s.sp.material.opacity = k
        s.sp.scale.setScalar(s.sz * (0.4 + 0.9 * k))
        s.sp.material.rotation = now * 0.6 + s.ph
      }
    }
  }

  // 집게 업그레이드 단계 외형: 크롬·슬리브·링·보석·빛 띠의 색과 보이기를 단계에 맞춘다 (색·재질·덧붙임만, 모양·충돌체는 그대로)
  function setTier(tier) {
    const info = tierInfo(tier)
    curTier = Math.max(0, Math.min(CLAW_TIER_TOP, tier | 0))
    curGlow = GLOW[curTier]
    trim.color.set(info.color)
    chromeMat.color.set(info.chrome)
    sleeveMat.color.set(info.sleeve)
    trim.emissive.set(info.color)
    trim.emissiveIntensity = tier > 0 ? 0.3 : 0
    // 일반은 기본 은회색 금속 그대로, 올라갈수록 색이 진하고 광택이 강한 금속
    chromeMat.metalness = tier === 0 ? 0.85 : tier === CLAW_TIER_TOP ? 0.9 : 0.72
    chromeMat.roughness = tier === 0 ? 0.36 : tier === CLAW_TIER_TOP ? 0.16 : 0.28
    chromeMat.emissive.set(tier > 0 ? info.chrome : 0x000000)
    chromeMat.emissiveIntensity = CHROME_EM[curTier]
    gemMat.color.set(info.gem)
    gemMat.emissive.set(info.gem)
    glowMat.color.set(info.gem)
    glowMat.emissive.set(info.gem)
    gems.visible = curGlow.gem > 0
    hubGlow.visible = curTier >= 2
    fingerGroups.forEach((g) => {
      g.userData.band1.visible = curGlow.band >= 1
      g.userData.band2.visible = curGlow.band >= 2
    })
    sparks.forEach((s) => {
      s.sp.visible = curTier === CLAW_TIER_TOP
      s.sp.material.opacity = 0
    })
    pulseStep(performance.now() / 1000)
    themePaint()
  }
  // 테마에 맞춘 색·부속 (setTier 와 setTheme 가 함께 쓴다)
  function themePaint() {
    const info = tierInfo(curTier)
    const bh = themeId === 'boomhill'
    balloon.visible = bh
    sleeveMat.color.set(bh ? 0xbfe9ff : info.sleeve)
    sleeveMat.opacity = bh ? 0.7 : 0.8
  }
  // 나라 테마: 붐힐마을 = 물풍선 집게(허브 물풍선 껍질·물방울), 그 밖 = 기본 크롬 집게
  function setTheme(cid) {
    themeId = cid || 'korea'
    themePaint()
  }
  setTier(0)

  return { root, update, shake, setTier, setTheme }
}
