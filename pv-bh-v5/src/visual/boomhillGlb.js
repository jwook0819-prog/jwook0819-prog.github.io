// 붐힐마을 공식 3D GLB 모델 + 애니메이션 시스템 (Three.js GLTFLoader + MeshoptDecoder + SkeletonUtils)
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'
import { PRODUCT_TYPES } from '../products.js?v=38'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const cache = new Map() // id -> Promise<{ scene, animations, normScale, yOffset, rot }> | null

const BOOMHILL_TINT = {
  dao: { head: '#1E78FF', body: '#1E78FF' },
  bazzi: { head: '#F53636', body: '#F53636', tail: '#F53636' },
  dizni: { body: '#D455CC' },
  marid: { head: '#FF6CA8', body: '#FF6CA8' },
  kephi: { head: '#48B8FF', body: '#48B8FF' },
  uni: { head: '#FFD43B', body: '#FFD43B' },
  lodumani: { head: '#424656', body: '#D93038' },
}

function applyTint(id, m) {
  const t = BOOMHILL_TINT[id]
  if (!t || !m || !m.name) return
  if (m.name.includes('face')) return
  for (const [part, hex] of Object.entries(t)) {
    if (m.name.includes(part)) {
      m.color.set(hex)
      break
    }
  }
}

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
      box.getSize(size)
      const targetH = def.top || 1.15
      const normScale = size.y > 0.001 ? targetH / size.y : 1
      const yOffset = -box.min.y * normScale

      gltf.scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true
          obj.receiveShadow = true
          if (obj.material) {
            // 모바일 렌더링 최적화 + 색감 보정 (2026-12: 너무 납작해 보이던 것을 광택·환경반사를 살린다)
            for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
              if (!m) continue
              m.roughness = 0.52
              m.metalness = 0.08
              m.envMapIntensity = 1.15
              applyTint(id, m)
              m.needsUpdate = true
            }
          }
        }
      })

      return {
        scene: gltf.scene,
        animations: gltf.animations || [],
        normScale,
        yOffset,
        rot: def.rot || [0, 0, 0],
      }
    })
    .catch((err) => {
      console.warn(`[Boomhill GLB] 로드 실패 (${id}):`, err)
      return null
    })
  cache.set(id, p)
  return p
}

// 도감·상점 미리보기용: 정규화·틴트된 GLB 그룹 하나를 만들어 돌려준다(씬에는 붙이지 않는다)
export function createBoomhillModel(id) {
  return loadGlb(id).then((asset) => {
    if (!asset) return null
    const clone = SkeletonUtils.clone(asset.scene)
    clone.scale.setScalar(asset.normScale)
    clone.rotation.set(asset.rot[0], asset.rot[1], asset.rot[2])
    clone.position.set(0, asset.yOffset, 0)
    const wrapper = new THREE.Group()
    wrapper.name = `boomhill-model-${id}`
    // 도감·상점 뷰어가 모델을 프레임 안에 꽉 차게 담을 수 있도록 실제 크기를 들고 다닌다 (정규화 후 높이·너비)
    const sized = new THREE.Box3().setFromObject(clone)
    const sz = new THREE.Vector3()
    sized.getSize(sz)
    wrapper.userData.size = { h: Math.max(0.001, sz.y), w: Math.max(0.001, sz.x), d: Math.max(0.001, sz.z) }
    wrapper.add(clone)
    return wrapper
  })
}

export function createBoomhillGlbSystem(scene) {
  const instances = new Map()
  const loadedIds = new Set()
  const _q = new THREE.Quaternion()
  const _faceQ = new THREE.Quaternion()
  const _e = new THREE.Euler()

  function ensureInstance(p) {
    if (instances.has(p)) return instances.get(p)
    const rec = { id: p.typeId, group: null, mixer: null, actions: [], ready: false, failed: false }
    instances.set(p, rec)

    loadGlb(p.typeId).then((asset) => {
      if (!instances.has(p)) return
      if (!asset) {
        rec.failed = true
        return
      }
      const clone = SkeletonUtils.clone(asset.scene)
      clone.scale.setScalar(asset.normScale)
      // 정면 정렬 (products_boomhill.js 의 rot): 모델 앞면이 +z(카메라)를 보게 한다
      clone.rotation.set(asset.rot[0], asset.rot[1], asset.rot[2])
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
        // 첫 번째 대기 모션 재생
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

  function sync(products, delta = 0.016) {
    const live = new Set()
    for (const p of products) {
      if (!isBoomhillGlb(p.typeId)) continue
      live.add(p)
      const rec = ensureInstance(p)
      if (rec && rec.ready && rec.group) {
        rec.group.visible = true
        const t = p.body && p.body.translation ? p.body.translation() : p
        if (t) rec.group.position.set(t.x, t.y, t.z)
        // 물리 몸통의 회전을 따른다 (2026-12: 늘 같은 방향만 보던 것을 실제 자세로).
        // 다만 진열되어 잠든(멈춘) 인형은 얼굴이 카메라(+Z)를 보게 yaw 만 0 으로 맞춘다 —
        // 트레이에 뒷통수를 보이던 인형들이 정면을 향하고, 집게에 닿아 깨어나면 다시 물리 자세를 따른다.
        const r = p.body && p.body.rotation ? p.body.rotation() : p.quat
        if (r) {
          _q.set(r.x, r.y, r.z, r.w)
          const asleep = !!(p.body && p.body.isSleeping && p.body.isSleeping())
          if (asleep) {
            _e.setFromQuaternion(_q, 'YXZ')
            _e.y = 0
            _faceQ.setFromEuler(_e)
            // 갑자기 돌지 않게 부드럽게 정면으로
            rec.group.quaternion.slerp(_faceQ, 1 - Math.exp(-6 * delta))
          } else {
            rec.group.quaternion.slerp(_q, 1 - Math.exp(-18 * delta))
          }
        }
        if (rec.mixer) {
          rec.mixer.update(delta)
        }
      }
    }
    // 퇴장한 인형 정리
    for (const [p, rec] of instances.entries()) {
      if (!live.has(p)) {
        if (rec.group) scene.remove(rec.group)
        instances.delete(p)
      }
    }
  }

  function dispose() {
    for (const rec of instances.values()) {
      if (rec.group) scene.remove(rec.group)
    }
    instances.clear()
    cache.clear()
  }

  return { sync, dispose, isBoomhillGlb }
}
