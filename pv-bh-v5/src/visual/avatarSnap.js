// 캐릭터 그림 찍기 (기획서 §7-3): 그림 찍기 전용 렌더러(자기 캔버스, 화면에 붙이지 않음)로 작은 영역에 그린 뒤 투명 PNG 로 복사한다.
// 메인 게임 렌더러·캔버스는 절대 건드리지 않는다(예전엔 메인 캔버스 한쪽에 그려서 화면이 멈춘 동안 그림이 노출됐다).
// 홈용 2프레임(기본 / 손 흔들기, 192x256) · 만들기·그리드용 정면 1프레임. 큐·캐시·실패 대체는 avatarSnapCore.js.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildFromState, buildFromStateAsync } from './avatarVisual.js?v=37'
import { setExpression, poseWave } from './avatarBody.js?v=37'
import { createAvatarSnap as createCore, HOME_W, HOME_H } from './avatarSnapCore.js?v=37'

export { HOME_W, HOME_H }

// 코드로 그린 기본 실루엣(그림 찍기 실패 대체). DOM 이 없으면 null
export function silhouetteUrl(w = HOME_W, h = HOME_H) {
  try {
    if (typeof document === 'undefined') return null
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    if (!g) return null
    g.fillStyle = '#b9aad6'
    const rr = (x, y, ww, hh, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, ww, hh, r); else g.rect(x, y, ww, hh); g.fill() }
    g.beginPath(); g.arc(w / 2, h * 0.27, w * 0.22, 0, Math.PI * 2); g.fill() // 머리
    rr(w * 0.3, h * 0.46, w * 0.4, h * 0.26, w * 0.1) // 몸통
    rr(w * 0.16, h * 0.48, w * 0.12, h * 0.22, w * 0.06) // 팔
    rr(w * 0.72, h * 0.48, w * 0.12, h * 0.22, w * 0.06)
    rr(w * 0.33, h * 0.7, w * 0.15, h * 0.24, w * 0.06) // 다리
    rr(w * 0.52, h * 0.7, w * 0.15, h * 0.24, w * 0.06)
    return c.toDataURL('image/png')
  } catch {
    return null
  }
}

// 아이템 그림: 입은 곳으로 확대한 정사각 그림
const ITEM_FOCUS = { hat: { y: 1.45, d: 3.0 }, top: { y: 0.78, d: 3.1 }, bottom: { y: 0.3, d: 3.1 }, shoes: { y: 0.1, d: 2.3 }, acc: { y: 0.82, d: 4.1 }, face: { y: 1.22, d: 2.4 } }
function itemFocus(kind) {
  const [, slot, where] = kind.split(':')
  const f = where === 'face' ? ITEM_FOCUS.face : ITEM_FOCUS[slot] || ITEM_FOCUS.acc
  return { ...f, rotY: where === 'back' ? Math.PI : 0 }
}

// 기본 그림 찍기 엔진: 전용 WebGL 렌더러(지연 생성, DOM 에 안 붙임)
export function createWebglEngine({ makeRenderer } = {}) {
  let renderer = null
  let env = null
  let scene = null
  let cam = null
  let attached = false
  let forceAttach = false

  function ensure() {
    if (renderer) return
    renderer = makeRenderer
      ? makeRenderer()
      : new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' })
    renderer.setPixelRatio(1)
    renderer.toneMapping = THREE.NeutralToneMapping
    renderer.toneMappingExposure = 0.8
    if (forceAttach) attach()
    const pmrem = new THREE.PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    env = pmrem.fromScene(room, 0.04).texture
    pmrem.dispose()
    room.dispose?.()
    scene = new THREE.Scene()
    scene.background = null
    scene.environment = env
    scene.environmentIntensity = 0.55
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7aa8, 0.9))
    const key = new THREE.DirectionalLight(0xfff1e2, 2.2)
    key.position.set(1.5, 3, 4)
    scene.add(key)
    cam = new THREE.PerspectiveCamera(24, HOME_W / HOME_H, 0.1, 30)
  }

  // 재시도용 최후 수단: DOM 없이 안 그려지는 기기를 위해 화면 밖에 붙인다(레이아웃 영향 없음, 보이지 않음)
  function attach() {
    if (attached || !renderer || typeof document === 'undefined') return
    const el = renderer.domElement
    el.setAttribute('aria-hidden', 'true')
    el.dataset.snapCanvas = '1'
    el.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;pointer-events:none;opacity:0;visibility:hidden'
    document.body.appendChild(el)
    attached = true
  }

  function reset() {
    try {
      if (attached) renderer.domElement.remove()
      env?.dispose?.()
      renderer?.dispose?.()
      // 2026-12-03: forceContextLoss() 를 부르지 않는다. 스냅 캔버스를 새로 만들겠다고 일부러 컨텍스트를
      // 끊으면 전역 webglcontextlost 처리(errorGuard)가 이를 게임 화면 손실로 보고 새로고침해, 플레이 도중
      // 홈으로 돌아가는 일이 생겼다. dispose + DOM 제거만 하고 새 렌더러는 다음에 만든다.
    } catch {}
    renderer = env = scene = cam = null
    attached = false
    forceAttach = true // 다시 만들 땐 화면 밖에 붙인 상태로
  }

  // 한 프레임: 검정·흰 바탕으로 두 번 그려 알파를 뽑는다. 실패하면 null
  function shoot(av, w, h, focus) {
    ensure()
    if (renderer.getContext?.().isContextLost?.()) return null
    const ow = Math.max(8, Math.round(w))
    const oh = Math.max(8, Math.round(h))
    renderer.setSize(ow, oh, false)
    cam.aspect = ow / oh
    if (focus) { cam.position.set(0, focus.y, focus.d); cam.lookAt(0, focus.y, 0); av.rotation.y = focus.rotY || 0 }
    else { cam.position.set(0, 0.98, 5.4); cam.lookAt(0, 0.98, 0) }
    cam.updateProjectionMatrix()
    scene.add(av)
    const src = renderer.domElement
    const c2 = document.createElement('canvas')
    c2.width = ow
    c2.height = oh
    const g2 = c2.getContext('2d', { willReadFrequently: true })
    try {
      const one = (bg) => {
        renderer.setClearColor(bg, 1)
        renderer.clear()
        renderer.render(scene, cam)
        g2.clearRect(0, 0, ow, oh)
        g2.drawImage(src, 0, 0, ow, oh, 0, 0, ow, oh)
        return g2.getImageData(0, 0, ow, oh)
      }
      const dk = one(0x000000)
      if (dk.data[3] === 0) return null // 검정 바탕인데 투명 = 그려지지 않음(빈 이미지)
      const lt = one(0xffffff)
      const d = dk.data
      const l = lt.data
      let seen = 0
      for (let i = 0; i < d.length; i += 4) {
        const diff = (l[i] - d[i] + l[i + 1] - d[i + 1] + l[i + 2] - d[i + 2]) / 3
        const a = Math.max(0, Math.min(1, 1 - diff / 255))
        if (a < 0.004) d[i] = d[i + 1] = d[i + 2] = d[i + 3] = 0
        else {
          seen++
          d[i] = Math.min(255, d[i] / a)
          d[i + 1] = Math.min(255, d[i + 1] / a)
          d[i + 2] = Math.min(255, d[i + 2] / a)
          d[i + 3] = Math.round(a * 255)
        }
      }
      if (!seen) return null // 아무것도 안 찍힘
      g2.putImageData(dk, 0, 0)
      return c2.toDataURL('image/png')
    } catch (e) {
      console.warn('avatar snap failed', e)
      return null
    } finally {
      av.rotation.y = 0
      scene.remove(av)
    }
  }

  // 상태 → 그림. kind: 'home'(2프레임) | 'item:<슬롯>:<곳>' | 정면
  //  2026-12-03: 몸을 공식 3D GLB 로 그리므로 비동기로 만든다(큐가 결과를 기다린다).
  async function shootState(state, kind, size) {
    const b = await buildFromStateAsync(state)
    try {
      if (kind === 'home') {
        const a = shoot(b.av, HOME_W, HOME_H)
        // 두 번째 그림: 손 흔들기. GLB 는 걷기 자세(팔·다리가 움직인다)를, 예전 몸은 표정·팔 포즈를 쓴다
        if (b.pose) b.pose('walk', 0.45)
        else {
          setExpression(b.av, 'wave')
          poseWave(b.av, 0.6)
        }
        const w = shoot(b.av, HOME_W, HOME_H)
        return a && w ? { a, b: w } : null
      }
      if (kind.startsWith('item:')) return shoot(b.av, size || 96, size || 96, itemFocus(kind))
      const sz = size || 128
      return shoot(b.av, sz, Math.round((sz * HOME_H) / HOME_W))
    } finally {
      b.dispose()
    }
  }

  return { shoot, shootState, reset, available: () => typeof document !== 'undefined' }
}

export const createAvatarSnap = (getView, opts = {}) => createCore(getView, { engine: createWebglEngine(), silhouette: silhouetteUrl, ...opts })

// 앱 전체에서 하나만 쓴다 (렌더러 하나, 캐시 하나)
let shared = null
export const sharedSnap = (getView) => (shared ||= createAvatarSnap(getView))
