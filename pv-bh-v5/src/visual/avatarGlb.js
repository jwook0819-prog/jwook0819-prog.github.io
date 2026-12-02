// 유저 캐릭터를 넥슨 공식 3D GLB(다오·배찌·디지니·마리드·케피·우니)로 그린다. (2026-12-03)
//  - 뽑기 기계 인형과 같은 GLB·같은 재질·같은 'stand'/'walk' 애니메이션을 쓴다(코드로 흉내 낸 동글 몸을 대신한다).
//  - 모자·머리핀·안경·가방·물풍선 다발 같은 부착형 소품만 붙인다. 체형이 맞지 않는 상의·하의·신발은 GLB 몸에서 숨긴다.
//  - 소품은 예전 몸 기준 좌표(머리 중심 y=1.22, 반지름 0.36 …)로 그려져 있으므로,
//    GLB 의 머리·얼굴·등 크기에 맞춘 컨테이너(scale + offset)에 담아 자연스럽게 앉힌다.
//  - three 의존(GLTFLoader·SkeletonUtils)이 있어 DOM 없이 시험할 수 없는 모듈이다. 순수 계산은 avatarGlbAnchors.js.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'
import { BOOMHILL_LOOK_IDS, SLOTS } from '../avatar/avatarData.js?v=29'
import { measureGlb, anchorTransforms, OLD_HEAD, OLD_FACE, OLD_BACK } from './avatarGlbAnchors.js?v=29'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const cache = new Map() // id -> Promise<asset|null>
export const GLB_TARGET_HEIGHT = 1.57 // 예전 몸과 같은 키로 맞춘다(마을·상점 미리보기 좌표가 그대로 맞도록)
export const AVATAR_ITEM_SLOTS = ['hat', 'acc'] // GLB 몸에 붙는 부품(의류는 숨긴다)

export const glbUrl = (id) => `./assets/boomhill/3d/${id}.glb`

// 저장값(look) → 공식 캐릭터 id. 직접 만들기('')나 모르는 값은 다오로 그린다
export function glbCharId(a) {
  const id = a && typeof a === 'object' ? a.look : ''
  return BOOMHILL_LOOK_IDS.includes(id) ? id : 'dao'
}

export function loadCharAsset(id) {
  if (cache.has(id)) return cache.get(id)
  const p = loader
    .loadAsync(glbUrl(id))
    .then((gltf) => {
      gltf.scene.updateMatrixWorld(true)
      const m = measureGlb(gltf.scene, GLB_TARGET_HEIGHT)
      // 재질: 인형과 같은 광택 보정. 얼굴 데칼은 그대로 둔다(눈·입 텍스처가 살아 있어야 한다)
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return
        o.castShadow = true
        o.receiveShadow = true
        for (const mm of Array.isArray(o.material) ? o.material : [o.material]) {
          if (!mm) continue
          mm.roughness = 0.55
          mm.metalness = 0.05
          mm.needsUpdate = true
        }
      })
      return { id, ...m, scene: gltf.scene, animations: gltf.animations || [] }
    })
    .catch((err) => {
      console.warn(`[avatar glb] 로드 실패 (${id}):`, err)
      return null
    })
  cache.set(id, p)
  return p
}

const BONE_R = /^ch_r_(?:upper)?arm/i
const BONE_L = /^ch_l_(?:upper)?arm/i
function findBone(root, re) {
  let hit = null
  root.traverse((o) => {
    if (!hit && o.isBone && re.test(o.name)) hit = o
  })
  return hit
}

// 상태(look + equip) → GLB 몸 + 부착 소품. 반환 { av, parts, applied, update, dispose, ready }
export async function buildGlbAvatar(state, { attachItems = null, registry = null, helpers = null } = {}) {
  const a = state && typeof state === 'object' ? state : {}
  const id = glbCharId(a)
  const asset = await loadCharAsset(id)
  if (!asset) return null

  const root = new THREE.Group()
  root.name = 'avatar-glb'
  const body = SkeletonUtils.clone(asset.scene)
  body.scale.setScalar(asset.norm)
  body.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true
      o.receiveShadow = true
      o.frustumCulled = false // 스킨 애니메이션에서 바운딩이 어긋나 몸이 사라지는 것 방지
    }
  })
  root.add(body)

  // ---- 부착 컨테이너: 예전 몸 좌표계를 GLB 몸에 맞춰 옮긴다 ----
  const T = anchorTransforms(asset)
  const mk = (name, tf) => {
    const g = new THREE.Group()
    g.name = name
    g.scale.setScalar(tf.k)
    g.position.set(tf.pos[0], tf.pos[1], tf.pos[2])
    root.add(g)
    return g
  }
  const head = mk('headItems', T.head)
  const face = mk('faceItems', T.face)
  const back = mk('backItems', T.back)
  // 가림 규칙(모자)이 참조하는 이름들 — GLB 몸에는 후드/머리카락 조각이 없으므로 빈 그룹만 둔다
  const dummy = () => {
    const g = new THREE.Group()
    g.add(new THREE.Object3D())
    root.add(g)
    return g
  }
  const parts = {
    root,
    head,
    headTop: head,
    faceFront: face,
    torso: back,
    hairCrown: dummy(),
    hairFringe: dummy(),
    hairBack: dummy(),
    hairTails: dummy(),
    // GLB 몸에는 코드로 그린 눈·입이 없다(얼굴은 GLB 텍스처가 그린다) — 표정 API 가 건드리지 않도록 표시
    glbFace: true,
  }

  // ---- 애니메이션 ----
  const mixer = new THREE.AnimationMixer(body)
  const actions = {}
  for (const clip of asset.animations) {
    const act = mixer.clipAction(clip)
    act.loop = THREE.LoopRepeat
    act.clampWhenFinished = true
    actions[clip.name] = act
  }
  const stand = actions.stand || Object.values(actions)[0] || null
  const walk = actions.walk || null
  if (stand) {
    stand.play()
    stand.setEffectiveWeight(1)
  }
  if (walk) {
    walk.play()
    walk.setEffectiveWeight(0)
  }
  mixer.update(0)

  root.userData = {
    parts,
    glb: true,
    charId: id,
    hair: 'hair_m1', // 모자 가림 규칙(POKY_FRINGE) 호환용
    bodyColor: '',
    expression: 'smile',
    blink: false,
    glbBones: { armR: findBone(body, BONE_R), armL: findBone(body, BONE_L) },
  }

  // ---- 소품 부착 ----
  let applied = []
  let disposers = []
  if (attachItems && registry) {
    const ids = SLOTS.filter((s) => AVATAR_ITEM_SLOTS.includes(s))
      .map((s) => (a.equip && typeof a.equip[s] === 'string' ? a.equip[s] : ''))
      .filter(Boolean)
    const r = attachItems(root, ids, registry, helpers || {})
    applied = r.applied
    disposers = r.disposers
  }

  let moveW = 0 // 0 = 서 있음, 1 = 걷기
  const tmp = new THREE.Vector3()
  return {
    av: root,
    parts,
    applied,
    asset,
    // dt 초 진행. moving 이면 걷기 애니메이션으로 부드럽게 넘어간다(마을 산책)
    update(dt = 0.016, moving = false) {
      const target = moving ? 1 : 0
      moveW += (target - moveW) * Math.min(1, dt * 8)
      if (stand) stand.setEffectiveWeight(1 - moveW)
      if (walk) {
        walk.setEffectiveWeight(moveW)
        walk.setEffectiveTimeScale(1)
      }
      mixer.update(dt)
    },
    // 손 흔들기 자세: 오른팔을 들어 올린다(홈의 두 번째 그림). amount 0~1
    wave(amount = 1) {
      const bone = root.userData.glbBones.armR
      if (!bone || !bone.parent) return
      const parentQ = new THREE.Quaternion()
      bone.parent.getWorldQuaternion(parentQ)
      const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(parentQ.invert()).normalize()
      tmp.copy(axis)
      bone.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(tmp, -1.9 * amount))
      root.updateMatrixWorld(true)
    },
    dispose() {
      try {
        for (const d of disposers) d()
      } catch {}
      mixer.stopAllAction()
      mixer.uncacheRoot(body)
      root.removeFromParent()
      // 지오메트리·재질은 캐시한 원본과 공유하므로 여기서 해제하지 않는다
    },
  }
}
