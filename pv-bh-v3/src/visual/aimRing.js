// 조준 링 — 집게 바로 아래에 뜨는 동그라미. 상품 위에 있으면 금색으로 바뀌고 그 상품 머리 높이에 뜬다.
// 판정은 결정적(집게 허브와 상품 중심의 수평 거리 ≤ 상품의 aimR). 물리에는 영향 없음 (보이는 모양만)
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { PRODUCT_TYPES } from '../products.js'

const COLOR_IDLE = new THREE.Color('#ffffff')
const COLOR_HIT = new THREE.Color('#FFC93C')

export function createAimRing(scene) {
  const ring = new THREE.Group()
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false })
  // 바깥 고리 + 가운데 점을 한 지오메트리로 합쳐 그리기 1회
  const geo = mergeGeometries([
    new THREE.RingGeometry(0.24, 0.3, 40).rotateX(-Math.PI / 2),
    new THREE.CircleGeometry(0.05, 16).rotateX(-Math.PI / 2),
  ])
  const merged = new THREE.Mesh(geo, mat)
  merged.renderOrder = 4
  ring.add(merged)
  ring.visible = false
  scene.add(ring)

  let y = 0.02
  let target = null
  // hub: 집게 허브 위치 {x,y,z}, products: 상품 목록, show: 보일지 (대기 단계), dt: 초
  function update(hub, products, show, dt, t) {
    ring.visible = show
    if (!show) {
      target = null
      return null
    }
    let best = null
    let bestD = Infinity
    for (const p of products) {
      if (p.acquired) continue
      const b = p.body.translation()
      const d = Math.hypot(b.x - hub.x, b.z - hub.z)
      const k = p.scale || 1
      if (d <= PRODUCT_TYPES[p.typeId].aimR * k && d < bestD) {
        best = p
        bestD = d
      }
    }
    target = best
    // 상품 위면 그 상품 꼭대기 높이, 아니면 바닥
    let goalY = 0.02
    if (best) {
      const b = best.body.translation()
      goalY = Math.max(0.02, b.y + PRODUCT_TYPES[best.typeId].top * (best.scale || 1) * 0.92)
    }
    y += (goalY - y) * (1 - Math.exp(-14 * dt))
    ring.position.set(hub.x, y, hub.z)
    const pulse = best ? 1 + 0.08 * Math.sin(t * 9) : 1
    ring.scale.setScalar(pulse)
    mat.color.copy(best ? COLOR_HIT : COLOR_IDLE)
    mat.opacity = best ? 0.95 : 0.6
    return target
  }

  return { update }
}
