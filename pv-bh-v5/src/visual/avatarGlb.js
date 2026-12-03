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
import { BOOMHILL_LOOK_IDS, SLOTS, HAIR_COLORS, BODY_COLORS } from '../avatar/avatarData.js?v=34'
import { measureGlb, anchorTransforms } from './avatarGlbAnchors.js?v=34'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const cache = new Map() // id -> Promise<asset|null>

const BOOMHILL_TINT = {
  dao: { head: '#1E78FF', body: '#1E78FF' },
  bazzi: { head: '#F53636', body: '#F53636', tail: '#F53636' },
  dizni: { body: '#D455CC' },
  marid: { head: '#FF6CA8', body: '#FF6CA8' },
  kephi: { head: '#48B8FF', body: '#48B8FF' },
  uni: { head: '#FFD43B', body: '#FFD43B' },
  lodumani: { head: '#424656', body: '#D93038' },
}

function applyTint(id, mm) {
  const t = BOOMHILL_TINT[id]
  if (!t || !mm || !mm.name) return
  if (mm.name.includes('face')) return
  for (const [part, hex] of Object.entries(t)) {
    if (mm.name.includes(part)) {
      mm.color.set(hex)
      break
    }
  }
}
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
          applyTint(id, mm)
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

// 상태(look + equip) → GLB 몸 + 부착 소품. 반환 { av, parts, applied, update, dispose, ready }
export async function buildGlbAvatar(state, { attachItems = null, registry = null, helpers = null } = {}) {
  const a = state && typeof state === 'object' ? state : {}
  const id = glbCharId(a)
  const asset = await loadCharAsset(id)
  if (!asset) return null

  const hairHex = (HAIR_COLORS.find((x) => x.id === a.hairColor) || {}).color || BOOMHILL_TINT[id]?.head
  const bodyHex = (BODY_COLORS.find((x) => x.id === a.bodyColor) || {}).color || BOOMHILL_TINT[id]?.body
  const root = new THREE.Group()
  root.name = 'avatar-glb'
  const body = SkeletonUtils.clone(asset.scene)
  body.scale.setScalar(asset.norm)
  body.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true
      o.receiveShadow = true
      o.frustumCulled = false // 스킨 애니메이션에서 바운딩이 어긋나 몸이 사라지는 것 방지
      const cloneMat = (mm) => {
        if (!mm) return mm
        const cm = mm.clone()
        if (cm.name && !cm.name.includes('face')) {
          if (cm.name.includes('head')) {
            if (id !== 'dizni' || (a.hairColor && a.hairColor !== 'hc_yellow')) {
              if (hairHex) cm.color.set(hairHex)
            } else {
              cm.color.set('#ffffff')
            }
          } else if (cm.name.includes('body') || cm.name.includes('tail')) {
            if (bodyHex) cm.color.set(bodyHex)
          }
          cm.needsUpdate = true
        }
        return cm
      }
      o.material = Array.isArray(o.material) ? o.material.map(cloneMat) : cloneMat(o.material)
    }
  })
  root.add(body)

  // ---- 부착 컨테이너: 예전 몸 좌표계를 GLB 몸에 맞춰 옮긴다 ----
  const T = anchorTransforms(asset)
  const mk = (name, tf) => {
    const g = new THREE.Group()
    g.name = name
    const k = Array.isArray(tf.k) ? tf.k : [tf.k, tf.k, tf.k] // 축별 배율(대두 체형에 맞춰 가로로 늘린다)
    g.scale.set(k[0], k[1], k[2])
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
    glbBones: {},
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
    // 그림 찍기용 고정 자세: 'stand'(서 있기) | 'walk'(걷기, t 초 지점).
    //  홈의 두 번째 그림은 걷기 자세를 쓴다 — 팔·다리가 움직여 손 흔드는 것처럼 보인다(2026-12-03 확인).
    pose(kind = 'stand', t = 0) {
      if (stand) stand.setEffectiveWeight(kind === 'walk' ? 0 : 1)
      if (walk) {
        walk.setEffectiveWeight(kind === 'walk' ? 1 : 0)
        walk.time = t
      }
      mixer.update(0.0001)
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
