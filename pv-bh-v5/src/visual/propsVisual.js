// 스테이지 구조물(경사판·계단·원통 받침)의 보이는 모양 — 물리는 machine.js 의 buildProps 가 같은 치수로 만든다.
// 기계와 같은 재질(분홍 본체·크림 윗면·진분홍 띠·금색 띠)로 어울리게 칠하고, 재질별로 합쳐 그리기 호출을 줄인다(스테이지 구조물 전체 ≈ 4회).
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { PALETTE, materials } from './palette.js?v=17'

const M = materials()
const gold = new THREE.MeshStandardMaterial({ color: PALETTE.ledYellow, metalness: 0.5, roughness: 0.3 })

// 얼음판(캐나다, props look:'ice'): 연한 하늘색 + 반짝이는 결 무늬(대각선 줄·갈라진 금·점 반짝임). 색만이 아니라 무늬로도 구분(접근성). 정지 그림이라 움직임 줄이기와 무관
let iceMat = null
function iceMaterial() {
  if (iceMat) return iceMat
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const gr = g.createLinearGradient(0, 0, 128, 128)
  gr.addColorStop(0, '#d6f2ff')
  gr.addColorStop(0.5, '#b8e4fa')
  gr.addColorStop(1, '#e4f7ff')
  g.fillStyle = gr
  g.fillRect(0, 0, 128, 128)
  g.lineCap = 'round'
  g.strokeStyle = 'rgba(255,255,255,0.85)'
  g.lineWidth = 5
  for (const k of [-64, 8, 80]) { g.beginPath(); g.moveTo(k, 128); g.lineTo(k + 96, 32); g.stroke() } // 반짝이는 결 줄
  g.strokeStyle = 'rgba(90,160,205,0.55)'
  g.lineWidth = 2
  g.beginPath(); g.moveTo(14, 96); g.lineTo(44, 78); g.lineTo(62, 88); g.lineTo(96, 60); g.moveTo(62, 88); g.lineTo(70, 116); g.stroke() // 갈라진 금
  g.fillStyle = '#ffffff'
  for (const [x, y] of [[104, 20], [24, 30], [74, 50], [112, 108], [38, 120]]) { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill() } // 점 반짝임
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  iceMat = new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.12, metalness: 0.15, emissive: 0x9fd8f2, emissiveIntensity: 0.18 })
  return iceMat
}

// props: machine.js 의 buildProps 와 같은 형식. 돌려주는 값 { group, dispose }
export function createPropsVisual(scene, props = []) {
  const group = new THREE.Group()
  group.name = 'stage-props'
  const parts = new Map() // 재질 → 지오메트리 목록
  const add = (geo, mat, m) => {
    const g = geo.index ? geo : geo.toNonIndexed()
    g.applyMatrix4(m)
    if (!parts.has(mat)) parts.set(mat, [])
    parts.get(mat).push(g)
  }
  const e = new THREE.Euler()
  const q = new THREE.Quaternion()
  const compose = (pos, rotZ, local = [0, 0, 0]) => {
    q.setFromEuler(e.set(0, 0, rotZ || 0))
    const off = new THREE.Vector3(...local).applyQuaternion(q)
    return new THREE.Matrix4().compose(new THREE.Vector3(pos[0], pos[1], pos[2]).add(off), q, new THREE.Vector3(1, 1, 1))
  }

  for (const p of props) {
    if (p.look === 'ice') {
      add(new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2]), iceMaterial(), compose(p.pos)) // 얇은 얼음판 (기계 재질 윗면·띠 없음)
    } else if (p.kind === 'post') {
      add(new THREE.CylinderGeometry(p.r, p.r, p.h, 16), gold, compose(p.pos))
    } else if (p.kind === 'cylinder') {
      add(new THREE.CylinderGeometry(p.r, p.r, p.h, 40), M.body, compose(p.pos))
      add(new THREE.CylinderGeometry(p.r - 0.07, p.r - 0.07, 0.03, 40), M.cream, compose(p.pos, 0, [0, p.h / 2 - 0.004, 0])) // 윗면 (크림)
      add(new THREE.CylinderGeometry(p.r + 0.012, p.r + 0.012, 0.07, 40), gold, compose(p.pos, 0, [0, p.h * 0.1, 0])) // 금색 띠
      add(new THREE.CylinderGeometry(p.r + 0.012, p.r + 0.012, 0.05, 40), M.bodyDeep, compose(p.pos, 0, [0, -p.h / 2 + 0.12, 0]))
    } else {
      const [sx, sy, sz] = p.size
      const r = Math.min(0.06, sy / 2 - 0.005)
      add(new RoundedBoxGeometry(sx, sy, sz, 2, r), M.body, compose(p.pos, p.rotZ))
      add(new RoundedBoxGeometry(sx - 0.14, 0.03, sz - 0.14, 1, 0.012), M.cream, compose(p.pos, p.rotZ, [0, sy / 2 - 0.004, 0])) // 윗면 (크림)
      if (sy >= 0.3) add(new RoundedBoxGeometry(sx - 0.3, 0.06, 0.03, 1, 0.012), M.bodyDeep, compose(p.pos, p.rotZ, [0, sy / 2 - 0.16, sz / 2])) // 앞면 띠
      add(new RoundedBoxGeometry(sx - 0.3, 0.05, 0.03, 1, 0.012), gold, compose(p.pos, p.rotZ, [0, sy / 2 - 0.06, sz / 2])) // 앞쪽 가장자리 금색 줄
    }
  }

  for (const [mat, list] of parts) {
    // 모든 지오메트리가 위치·법선·uv 만 갖도록 맞춘 뒤 합친다
    const geos = list.map((g) => {
      const c = g.clone()
      for (const name of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(name)) c.deleteAttribute(name)
      return c.index ? c.toNonIndexed() : c
    })
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
  }
  scene.add(group)

  function dispose() {
    scene.remove(group)
    group.traverse((o) => o.geometry && o.geometry.dispose())
  }
  return { group, dispose }
}
