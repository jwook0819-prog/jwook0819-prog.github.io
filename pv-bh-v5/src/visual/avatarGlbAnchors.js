// GLB 캐릭터의 실제 크기를 재서 '예전 몸 좌표계'의 소품을 어디에 얼마 크기로 앉힐지 계산한다. (2026-12-03)
//  소품(모자·안경·가방)은 예전 동글 몸 기준 좌표로 그려져 있다:
//    머리 중심 (0, 1.22, 0), 머리 반지름 0.36(x)·0.345(y)·0.33(z)
//    얼굴 앞면 (0, 1.22, 0.30), 몸통 중심 (0, 0.62, 0), 몸통 반지름 0.265(x)·0.245(z), 등 (0, 0.8, -0.245)
//  GLB 는 머리가 몸의 70%인 대두 체형이라 그대로 붙이면 소품이 머리 안에 파묻힌다.
//  그래서 GLB 의 머리·얼굴·등 위치와 크기에 맞춘 컨테이너(scale k, position p)를 만들어 담는다 → p + k·(예전 좌표).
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

  return {
    norm,
    height: targetH,
    head: { center: [hc.x * norm, hc.y * norm, hc.z * norm], size: [hs.x * norm, hs.y * norm, hs.z * norm] },
    body: { center: [((body.min.x + body.max.x) / 2) * norm, ((body.min.y + body.max.y) / 2) * norm, ((body.min.z + body.max.z) / 2) * norm], size: [ (body.max.x - body.min.x) * norm, (body.max.y - body.min.y) * norm, (body.max.z - body.min.z) * norm ] },
    face: faceP ? [faceP.x, faceP.y, faceP.z] : [hc.x * norm, hc.y * norm, (head.max.z) * norm],
    back: backP ? [backP.x, backP.y, backP.z] : [0, ((body.min.y + body.max.y) / 2) * norm + 0.18, body.min.z * norm],
    headTop: topP ? [topP.x, topP.y, topP.z] : null,
  }
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]

// 컨테이너 변환: 예전 좌표 v → pos + k·v
export function anchorTransforms(m) {
  const kHead = (((m.head.size[0] / 2) / OLD_HEAD_R[0] + (m.head.size[2] / 2) / OLD_HEAD_R[2]) / 2) || 1
  const kBack = (((m.body.size[0] / 2) / OLD_TORSO_R[0] + (m.body.size[2] / 2) / OLD_TORSO_R[1]) / 2) || 1
  return {
    head: { k: kHead, pos: sub(m.head.center, OLD_HEAD.map((v) => v * kHead)) },
    face: { k: kHead, pos: sub(m.face, OLD_FACE.map((v) => v * kHead)) },
    back: { k: kBack, pos: sub(m.back, OLD_BACK.map((v) => v * kBack)) },
  }
}
