// 붐힐마을 공식 3D GLB 모델 + 애니메이션 로더 (Three.js GLTFLoader + MeshoptDecoder + SkeletonUtils)
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'
import { PRODUCT_TYPES } from '../products.js'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const cache = new Map() // id -> Promise<{ scene, animations, normScale, yOffset }> | null

export function isBoomhillGlb(id) {
  return !!(PRODUCT_TYPES[id] && PRODUCT_TYPES[id].glb)
}

function loadGlb(id) {
  if (cache.has(id)) return cache.get(id)
  const def = PRODUCT_TYPES[id]
  if (!def || !def.glb) {
    cache.set(id, Promise.resolve(null))
    return cache.get(id)
  }
  const p = loader
    .loadAsync(def.glb)
    .then((gltf) => {
      // 바운딩 박스 측정 후 물리 높이(def.top)에 맞춰 스케일·원점 정규화
      const box = new THREE.Box3().setFromObject(gltf.scene)
      const size = new THREE.Vector3()
      const center = new THREE.Vector3()
      box.getSize(size)
      box.getCenter(center)
      const targetH = def.top || 1.15
      const normScale = size.y > 0.001 ? targetH / size.y : 1
      const yOffset = -box.min.y * normScale

      gltf.scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true
          obj.receiveShadow = true
          // 모바일 환경 텍스처 선명도 및 색공간 보정
          if (obj.material) {
            obj.material.needsUpdate = true
          }
        }
      })

      return {
        scene: gltf.scene,
        animations: gltf.animations || [],
        normScale,
        yOffset,
      }
    })
    .catch((err) => {
      console.warn(`[Boomhill GLB] 로드 실패 (${id}):`, err)
      return null
    })
  cache.set(id, p)
  return p
}

export function createBoomhillGlbSystem(scene) {
  // product object (by reference) -> { id, group, mixer, actions, ready }
  const instances = new Map()
  const loadedIds = new Set()

  function ensureInstance(p) {
    if (instances.has(p)) return instances.get(p)
    const rec = { id: p.typeId, group: null, mixer: null, actions: [], ready: false, failed: false }
    instances.set(p, rec)

    loadGlb(p.typeId).then((asset) => {
      if (!instances.has(p)) return // 이미 제거된 인형
      if (!asset) {
        rec.failed = true
        return
      }
      const clone = SkeletonUtils.clone(asset.scene)
      clone.scale.setScalar(asset.normScale)
      clone.position.set(0, asset.yOffset, 0)

      const wrapper = new THREE.Group()
      wrapper.add(clone)
      wrapper.name = `boomhill-glb-${p.typeId}`
      scene.add(wrapper)

      let mixer = null
      const actions = []
      if (asset.animations.length > 0) {
        mixer = new THREE.AnimationMixer(clone)
        for (const clip of asset.animations) {
          actions.push(mixer.clipAction(clip))
        }
        actions[0].play()
      }

      rec.group = wrapper
      rec.mixer = mixer
      rec.actions = actions
      rec.ready = true
      loadedIds.add(p.typeId)
    })

    return rec
  }

  function update(products, dt) {
    const activeSet = new Set(products)
    // 제거된 인형 정리
    for (const [p, rec] of instances.entries()) {
      if (!activeSet.has(p)) {
        if (rec.group) scene.remove(rec.group)
        if (rec.mixer) rec.mixer.stopAllAction()
        instances.delete(p)
      }
    }

    // 현재 인형 동기화
    for (const p of products) {
      if (!isBoomhillGlb(p.typeId)) continue
      const rec = ensureInstance(p)
      if (!rec.ready || !rec.group) continue

      const tr = p.body.translation()
      const rt = p.body.rotation()
      rec.group.position.set(tr.x, tr.y, tr.z)
      rec.group.quaternion.set(rt.x, rt.y, rt.z, rt.w)
      rec.group.scale.setScalar(p.scale || 1)

      if (rec.mixer) {
        // 집게에 잡히면 기뻐하거나 바둥거리는 느낌으로 애니메이션 1.8배속 재생
        const timeScale = p.held || p.pinchTarget ? 1.8 : 0.85
        rec.mixer.timeScale = timeScale
        rec.mixer.update(dt)
      }
    }
  }

  function isGlbRendered(p) {
    const rec = instances.get(p)
    return !!(rec && rec.ready)
  }

  function dispose() {
    for (const rec of instances.values()) {
      if (rec.group) scene.remove(rec.group)
      if (rec.mixer) rec.mixer.stopAllAction()
    }
    instances.clear()
  }

  return { update, isGlbRendered, dispose }
}
