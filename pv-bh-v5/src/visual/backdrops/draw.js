// 나라별 배경 공통 도구: 캔버스 그리기 헬퍼, 정점 색 3D 소품 묶음(Batch), 원경 스프라이트 아틀라스(Atlas)
// - 외부 이미지 없음. 모두 CanvasTexture / 정점 색 지오메트리라 나라가 바뀌면 dispose 한다.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const TAU = Math.PI * 2
export const FLOOR_Y = -3.5 // 오락실 바닥 높이 (cabinet LAYOUT.BASE_Y 와 같다)

export function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

export function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function canvasTex(c, { srgb = true, repeat = null, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = aniso
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(repeat[0], repeat[1])
  }
  return t
}

// ---------- 색 ----------
export function hex2rgb(h) {
  const n = parseInt(h.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
// k > 0: 흰색 쪽으로, k < 0: 검정 쪽으로 섞는다 (-1 ~ 1)
export function tint(h, k) {
  const [r, g, b] = hex2rgb(h)
  const t = k >= 0 ? 255 : 0
  const a = Math.abs(k)
  return `rgb(${Math.round(r + (t - r) * a)},${Math.round(g + (t - g) * a)},${Math.round(b + (t - b) * a)})`
}
export function mixc(h1, h2, k) {
  const a = hex2rgb(h1)
  const b = hex2rgb(h2)
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(a[1] + (b[1] - a[1]) * k)},${Math.round(a[2] + (b[2] - a[2]) * k)})`
}
export function rgba(h, a) {
  const [r, g, b] = hex2rgb(h)
  return `rgba(${r},${g},${b},${a})`
}

// ---------- 캔버스 도우미 ----------
export function vgrad(g, x, y, w, h, stops) {
  const gr = g.createLinearGradient(0, y, 0, y + h)
  stops.forEach(([p, c]) => gr.addColorStop(p, c))
  g.fillStyle = gr
  g.fillRect(x, y, w, h)
}
export function glow(g, x, y, rad, rgb, a) {
  const rg = g.createRadialGradient(x, y, 0, x, y, rad)
  rg.addColorStop(0, `rgba(${rgb},${a})`)
  rg.addColorStop(1, `rgba(${rgb},0)`)
  g.fillStyle = rg
  g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
}
export function disc(g, x, y, r, fill) {
  g.fillStyle = fill
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  g.fill()
}
export function ell(g, x, y, rx, ry, fill, rot = 0) {
  g.fillStyle = fill
  g.beginPath()
  g.ellipse(x, y, rx, ry, rot, 0, TAU)
  g.fill()
}
export function poly(g, pts, fill) {
  g.fillStyle = fill
  g.beginPath()
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fill()
}
// 뭉게구름 한 덩이 (둥근 타원 여러 개)
export function puff(g, x, y, w, color, alpha, r) {
  g.fillStyle = color
  g.globalAlpha = alpha
  const n = 5
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const rx = w * (0.16 + 0.12 * Math.sin(t * Math.PI))
    g.beginPath()
    g.ellipse(x + (t - 0.5) * w * 0.8, y - Math.sin(t * Math.PI) * w * 0.06 * (0.6 + r()), rx, rx * 0.55, 0, 0, TAU)
    g.fill()
  }
  g.beginPath()
  g.ellipse(x, y + w * 0.04, w * 0.5, w * 0.09, 0, 0, TAU)
  g.fill()
  g.globalAlpha = 1
}
// 타일 가장자리를 넘는 그림을 반대편에도 그려 이음새를 없앤다. fn(ox, oy) 는 offset 을 더해 그린다
export function wrapDraw(S, x, y, m, fn) {
  const xs = [0]
  const ys = [0]
  if (x - m < 0) xs.push(S)
  if (x + m > S) xs.push(-S)
  if (y - m < 0) ys.push(S)
  if (y + m > S) ys.push(-S)
  for (const ox of xs) for (const oy of ys) fn(ox, oy)
}
// 이미 그려진 픽셀 위에만 안개색을 덮는다 (원경일수록 흐릿하게)
export function hazeOver(g, w, h, color, a) {
  g.save()
  g.globalCompositeOperation = 'source-atop'
  g.globalAlpha = a
  g.fillStyle = color
  g.fillRect(0, 0, w, h)
  g.restore()
}
// 단풍잎·꽃잎 같은 작은 잎 모양
export function leaf(g, x, y, s, rot, fill) {
  g.save()
  g.translate(x, y)
  g.rotate(rot)
  g.fillStyle = fill
  g.beginPath()
  g.moveTo(0, -s)
  g.quadraticCurveTo(s * 0.8, -s * 0.2, 0, s)
  g.quadraticCurveTo(-s * 0.8, -s * 0.2, 0, -s)
  g.fill()
  g.restore()
}

// ---------- 정점 색 3D 소품 묶음 (그리기 호출 1번) ----------
export class Batch {
  constructor() {
    this.list = []
  }
  // geo 는 복제해서 쓰므로 같은 지오메트리를 여러 번 넘겨도 된다
  add(geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    g.clearGroups()
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)))
    const c = new THREE.Color(color)
    const n = g.attributes.position.count
    const arr = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r
      arr[i * 3 + 1] = c.g
      arr[i * 3 + 2] = c.b
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
    this.list.push(g)
  }
  build() {
    if (!this.list.length) return null
    const geo = mergeGeometries(this.list)
    for (const g of this.list) g.dispose()
    this.list = []
    return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))
  }
}

// 자주 쓰는 소품 (바닥 높이 FLOOR_Y 기준, h = 높이)
const Y0 = FLOOR_Y
export function roundTree(B, x, z, h, leafC, trunkC = '#7a5238', leafC2 = null) {
  B.add(new THREE.CylinderGeometry(h * 0.04, h * 0.06, h * 0.5, 6), trunkC, { x, y: Y0 + h * 0.25, z })
  B.add(new THREE.IcosahedronGeometry(h * 0.3, 0), leafC, { x, y: Y0 + h * 0.66, z, sy: 0.9 })
  B.add(new THREE.IcosahedronGeometry(h * 0.22, 0), leafC2 || leafC, { x: x + h * 0.13, y: Y0 + h * 0.52, z: z + h * 0.06 })
  B.add(new THREE.IcosahedronGeometry(h * 0.2, 0), leafC2 || leafC, { x: x - h * 0.14, y: Y0 + h * 0.56, z: z - h * 0.05 })
}
export function pineTree(B, x, z, h, leafC, trunkC = '#6b4a34') {
  B.add(new THREE.CylinderGeometry(h * 0.035, h * 0.05, h * 0.4, 6), trunkC, { x, y: Y0 + h * 0.2, z })
  for (let i = 0; i < 3; i++) {
    const k = 1 - i * 0.26
    B.add(new THREE.ConeGeometry(h * 0.27 * k, h * 0.34, 7), leafC, { x, y: Y0 + h * (0.5 + i * 0.2), z, sy: 0.9 })
  }
}
export function bush(B, x, z, r, c) {
  B.add(new THREE.IcosahedronGeometry(r, 0), c, { x, y: Y0 + r * 0.6, z, sy: 0.75 })
}
export function rock(B, x, z, r, c = '#8f9096') {
  B.add(new THREE.DodecahedronGeometry(r, 0), c, { x, y: Y0 + r * 0.4, z, sy: 0.6, sx: 1.2 })
}
export function lampPost(B, x, z, h, postC, lampC) {
  B.add(new THREE.CylinderGeometry(0.06, 0.1, h, 6), postC, { x, y: Y0 + h / 2, z })
  B.add(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 8), postC, { x, y: Y0 + 0.03, z })
  B.add(new THREE.SphereGeometry(0.2, 8, 6), lampC, { x, y: Y0 + h + 0.12, z })
  B.add(new THREE.ConeGeometry(0.26, 0.2, 8), postC, { x, y: Y0 + h + 0.34, z })
}
export function flowerPatch(B, x, z, n, cols, r, spread = 0.7) {
  for (let i = 0; i < n; i++) {
    const a = r() * TAU
    const d = Math.sqrt(r()) * spread
    B.add(new THREE.IcosahedronGeometry(0.1 + r() * 0.05, 0), cols[i % cols.length], { x: x + Math.cos(a) * d, y: Y0 + 0.12 + r() * 0.06, z: z + Math.sin(a) * d })
  }
}
export function box(B, x, y0, z, w, h, d, c, ry = 0) {
  B.add(new THREE.BoxGeometry(w, h, d), c, { x, y: Y0 + y0 + h / 2, z, ry })
}

// 극좌표 → 세계 좌표. deg 0 = 기계 뒤쪽(-z), 양수 = 오른쪽(+x)
export function polar(deg, radius) {
  const a = (deg * Math.PI) / 180
  return [Math.sin(a) * radius, -Math.cos(a) * radius]
}

// ---------- 원경/중경 빌보드 아틀라스 ----------
// sprite(w, h, draw): 아틀라스 한 칸에 그림을 그린다 (draw(g, w, h), 원점=칸 왼쪽 위, 바닥선 = h)
// put(sprite, deg, radius, height, opts): 중심(0,0)을 향한 세로 평면을 둔다. 폭은 그림 비율대로
export class Atlas {
  constructor(W = 1024, H = 640) {
    ;[this.c, this.g] = makeCanvas(W, H)
    this.W = W
    this.H = H
    this.cx = 0
    this.cy = 0
    this.rowH = 0
    this.quads = []
  }
  sprite(w, h, draw) {
    const pad = 6
    if (this.cx + w > this.W) {
      this.cx = 0
      this.cy += this.rowH + pad
      this.rowH = 0
    }
    if (this.cy + h > this.H) return null // 칸이 모자라면 그 그림은 생략
    const s = { x: this.cx, y: this.cy, w, h }
    this.g.save()
    this.g.translate(s.x, s.y)
    this.g.beginPath()
    this.g.rect(0, 0, w, h)
    this.g.clip()
    draw(this.g, w, h)
    this.g.restore()
    this.cx += w + pad
    this.rowH = Math.max(this.rowH, h)
    return s
  }
  put(s, deg, radius, height, { y0 = FLOOR_Y, flip = false, width = null } = {}) {
    if (!s) return
    const wd = width || (height * s.w) / s.h
    const geo = new THREE.PlaneGeometry(wd, height)
    const uv = geo.attributes.uv
    const u0 = s.x / this.W
    const u1 = (s.x + s.w) / this.W
    const vTop = 1 - s.y / this.H
    const vBot = 1 - (s.y + s.h) / this.H
    for (let i = 0; i < uv.count; i++) {
      const u = flip ? 1 - uv.getX(i) : uv.getX(i)
      uv.setXY(i, u0 + u * (u1 - u0), vBot + uv.getY(i) * (vTop - vBot))
    }
    geo.translate(0, height / 2, 0)
    const a = (deg * Math.PI) / 180
    geo.rotateY(-a)
    const [x, z] = polar(deg, radius)
    geo.translate(x, y0, z)
    this.quads.push(geo)
  }
  build() {
    if (!this.quads.length) return null
    const geo = mergeGeometries(this.quads)
    for (const g of this.quads) g.dispose()
    this.quads = []
    const map = canvasTex(this.c)
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.4, fog: false }))
    mesh.frustumCulled = false
    return mesh
  }
}
