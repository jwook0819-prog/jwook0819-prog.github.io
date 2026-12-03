// GLB 캐릭터의 실제 크기를 재서 '예전 몸 좌표계'의 소품을 어디에 얼마 크기로 앉힐지 계산한다. (2026-12-03)
//  소품(모자·안경·가방)은 예전 동글 몸 기준 좌표로 그려져 있다:
//    머리 중심 (0, 1.22, 0), 머리 반지름 0.36(x)·0.345(y)·0.33(z)
//    얼굴 앞면 (0, 1.22, 0.30), 몸통 중심 (0, 0.62, 0), 몸통 반지름 0.265(x)·0.245(z), 등 (0, 0.8, -0.245)
//  GLB 는 머리가 몸의 70%인 대두 체형이고 머리가 가로로 넓다(다오 1.7 × 1.1 × 1.24). 그대로 붙이면 소품이 머리 안에 파묻힌다.
//  그래서 축별로(GLb 머리의 가로·세로·앞뒤 비율) 늘린 컨테이너에 담는다 → p + k∘v (성분별).
import * as THREE from 'three'

export const OLD_HEAD = [0, 1.22, 0]
export const OLD_HEAD_R = [0.36, 0.345, 0.33]
export const OLD_FACE = [0, 1.22, 0.3]
export const OLD_BACK = [0, 0.8, -0.245]
export const OLD_TORSO_R = [0.265, 0.245]

const isHeadMesh = (o) => /head/i.test((o.material && o.material.name) || '') || /head/i.test(o.name || '')
const isBodyMesh = (o) => /body/i.test((o.material && o.material.name) || '') || /body/i.test(o.name || '')

export function measureGlb(scene, targetH = 1.57) {
  scene.updateMatrixWorld(true)
  const whole = new THREE.Box3().setFromObject(scene)
  const size = whole.getSize(new THREE.Vector3())
  const norm = size.y > 1e-4 ? targetH / size.y : 1

  const headBox = new THREE.Box3()
  const bodyBox = new THREE.Box3()
  let hasHead = false
  let hasBody = false
  scene.traverse((o) => {
    if (!o.isMesh) return
    if (isHeadMesh(o)) {
      headBox.union(new THREE.Box3().setFromObject(o))
      hasHead = true
    } else if (isBodyMesh(o)) {
      bodyBox.union(new THREE.Box3().setFromObject(o))
      hasBody = true
    }
  })
  const head = hasHead ? headBox : whole
  const body = hasBody ? bodyBox : whole
  const hs = head.getSize(new THREE.Vector3())
  const hc = head.getCenter(new THREE.Vector3())

  const find = (re) => {
    let hit = null
    scene.traverse((o) => {
      if (!hit && re.test(o.name || '')) hit = o
    })
    return hit
  }
  const wp = (o) => (o ? o.getWorldPosition(new THREE.Vector3()).multiplyScalar(norm) : null)
  const faceP = wp(find(/^headfront$/i))
  const backP = wp(find(/^bodyrear$/i))
  const topP = wp(find(/^headtop$/i))
  const bc = body.getCenter(new THREE.Vector3())

  return {
    norm,
    height: targetH,
    head: { center: [hc.x * norm, hc.y * norm, hc.z * norm], size: [hs.x * norm, hs.y * norm, hs.z * norm] },
    body: {
      center: [bc.x * norm, bc.y * norm, bc.z * norm],
      size: [(body.max.x - body.min.x) * norm, (body.max.y - body.min.y) * norm, (body.max.z - body.min.z) * norm],
    },
    face: faceP ? [faceP.x, faceP.y, faceP.z] : [hc.x * norm, hc.y * norm, head.max.z * norm],
    back: backP ? [backP.x, backP.y, backP.z] : [0, bc.y * norm + 0.18, body.min.z * norm],
    headTop: topP ? [topP.x, topP.y, topP.z] : null,
  }
}

const SUB = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const MUL = (a, k) => [a[0] * k[0], a[1] * k[1], a[2] * k[2]]

// 컨테이너 변환: 예전 좌표 v → pos + k∘v  (k = 축별 배율)
//  값은 브라우저에서 실제 모자(야구모자·털모자)·안경·가방을 GLB 다오에 얹어 보고 맞춘 것이다(2026-12-03).
//   · 모자는 머리 뼈대보다 살짝 작게(0.95) 잡고 머리 높이의 0.28 만큼 들어올려야 눈썹 위에 앉는다.
//   · 안경은 얼굴 앞면(headfront)에 그대로 앉힌다.
//   · 가방은 몸 폭보다 조금 좁게(0.9, 최대 1.3배) 잡아야 어깨 밖으로 뜨지 않는다.
export function anchorTransforms(m) {
  const half = m.head.size.map((v) => v / 2)
  const k = [half[0] / OLD_HEAD_R[0], half[1] / OLD_HEAD_R[1], half[2] / OLD_HEAD_R[2]]
  k[0] = Math.min(k[0], k[1] * 1.5) // 가로로 넓은 대두에 맞춰 늘리되 지나친 납작함은 막는다
  k[2] = Math.min(k[2], k[1] * 1.4)
  k[1] = Math.max(k[1], 0.8)
  const kHat = k.map((v) => v * 0.95)
  const lift = half[1] * 0.28
  const headCenter = [m.head.center[0], m.head.center[1] + lift, m.head.center[2]]
  const bz = m.body.size[2] / 2 / OLD_TORSO_R[1]
  const kb = [Math.min(bz * 0.9, 1.3), 1.1, bz * 0.9]
  return {
    head: { k: kHat, pos: SUB(headCenter, MUL(OLD_HEAD, kHat)) },
    face: { k, pos: SUB(m.face, MUL(OLD_FACE, k)) },
    back: { k: kb, pos: SUB(m.back, MUL(OLD_BACK, kb)) },
  }
}
