// 붐힐마을(크레이지아케이드) 물풍선 POP! 연출 — 인형을 출구로 넣으면 물풍선이 톡 터지며 물방울이 퍼진다.
// 3D(물풍선 터짐: 번쩍 + 물방울 링 + 물방울 파티클)와 화면(클리어 팝업 위 물방울 튀김) 두 가지를 이 파일이 맡는다.
// 렌더 전용: 물리·판정에는 관여하지 않는다. 텍스처는 코드로 그려서 에셋 요청(404)이 없다.
import * as THREE from 'three'

const LIFE = 0.95 // 물방울이 살아 있는 시간 (초)
const DROPS = 30 // 한 번에 터지는 물방울 수 (큰 물방울)
const MIST = 20 // 잔 물방울
const SLOTS = 3 // 동시에 겹쳐 터질 수 있는 횟수 (여러 개를 한 번에 넣을 때)
const G = 5.2 // 물방울에 걸리는 중력 (m/s²) — 실제 중력보다 약하게 두어 체공을 길게

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// 물방울 한 방울: 가운데가 밝고 테두리가 푸른 원 + 왼쪽 위 하이라이트
function dropletTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const rg = g.createRadialGradient(26, 24, 1, 30, 32, 31)
  rg.addColorStop(0, 'rgba(255,255,255,1)')
  rg.addColorStop(0.28, 'rgba(214,246,255,0.95)')
  rg.addColorStop(0.62, 'rgba(96,196,255,0.7)')
  rg.addColorStop(1, 'rgba(30,120,255,0)')
  g.fillStyle = rg
  g.beginPath()
  g.arc(32, 32, 31, 0, Math.PI * 2)
  g.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// 터질 때 퍼지는 물방울 링
function ringTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const rg = g.createRadialGradient(64, 64, 34, 64, 64, 64)
  rg.addColorStop(0, 'rgba(120,210,255,0)')
  rg.addColorStop(0.55, 'rgba(180,238,255,0.85)')
  rg.addColorStop(0.82, 'rgba(120,205,255,0.55)')
  rg.addColorStop(1, 'rgba(60,150,255,0)')
  g.fillStyle = rg
  g.beginPath()
  g.arc(64, 64, 64, 0, Math.PI * 2)
  g.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// 터지는 순간의 번쩍임
function flashTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  rg.addColorStop(0, 'rgba(255,255,255,1)')
  rg.addColorStop(0.35, 'rgba(210,245,255,0.8)')
  rg.addColorStop(1, 'rgba(90,180,255,0)')
  g.fillStyle = rg
  g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function makePoints(n, size, tex) {
  const pos = new Float32Array(n * 3)
  const col = new Float32Array(n * 3)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const mat = new THREE.PointsMaterial({
    size,
    map: tex,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    toneMapped: false,
  })
  const pts = new THREE.Points(geo, mat)
  pts.frustumCulled = false
  pts.renderOrder = 6
  return { pts, pos, col, vel: new Float32Array(n * 3), n, geo, mat }
}

export function createWaterPop(scene) {
  const dropTex = dropletTexture()
  const ringTex = ringTexture()
  const flashTex = flashTexture()
  const slots = []
  let next = 0

  function makeSlot() {
    const g = new THREE.Group()
    g.visible = false
    scene.add(g)
    const flashMat = new THREE.SpriteMaterial({ map: flashTex, color: 0xdff4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    const flash = new THREE.Sprite(flashMat)
    flash.renderOrder = 7
    g.add(flash)
    const ringMat = new THREE.SpriteMaterial({ map: ringTex, color: 0x9fe4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    const ring = new THREE.Sprite(ringMat)
    ring.renderOrder = 6
    g.add(ring)
    const drops = makePoints(DROPS, 0.24, dropTex)
    const mist = makePoints(MIST, 0.12, dropTex)
    g.add(drops.pts, mist.pts)
    return { g, flash, ring, drops, mist, t: LIFE + 1, scale: 1 }
  }
  for (let i = 0; i < SLOTS; i++) slots.push(makeSlot())

  const _c = new THREE.Color()
  const TINTS = [0xffffff, 0xbfe9ff, 0x7fd0ff, 0x4fb4ff]

  function seedPoints(set, scale, power) {
    for (let i = 0; i < set.n; i++) {
      const a = Math.random() * Math.PI * 2
      const up = 0.25 + Math.random() * 0.95
      const sp = (0.6 + Math.random() * 2.0) * power
      const r = Math.random() * 0.05 * scale
      set.pos[i * 3] = Math.cos(a) * r
      set.pos[i * 3 + 1] = (Math.random() - 0.3) * 0.06 * scale
      set.pos[i * 3 + 2] = Math.sin(a) * r
      set.vel[i * 3] = Math.cos(a) * sp * (0.5 + 0.5 * Math.random()) * scale
      set.vel[i * 3 + 1] = up * sp * scale
      set.vel[i * 3 + 2] = Math.sin(a) * sp * (0.5 + 0.5 * Math.random()) * scale
      _c.set(TINTS[i % TINTS.length])
      set.col[i * 3] = _c.r
      set.col[i * 3 + 1] = _c.g
      set.col[i * 3 + 2] = _c.b
    }
    set.geo.attributes.position.needsUpdate = true
    set.geo.attributes.color.needsUpdate = true
  }

  // pos: 월드 좌표(THREE.Vector3 또는 {x,y,z}). scale: 터지는 크기(1 = 기본, 보스/클리어는 더 크게)
  function burst(pos, scale = 1) {
    if (reducedMotion()) return
    const s = slots[next++ % SLOTS]
    s.g.position.set(pos.x, pos.y, pos.z)
    s.t = 0
    s.scale = scale
    s.g.visible = true
    s.flash.material.opacity = 1
    s.flash.scale.setScalar(0.12 * scale)
    s.ring.material.opacity = 0.95
    s.ring.scale.setScalar(0.16 * scale)
    seedPoints(s.drops, scale, 1)
    seedPoints(s.mist, scale, 1.5)
  }

  function update(dt) {
    const d = Math.min(0.05, Math.max(0, dt))
    for (const s of slots) {
      if (s.t > LIFE) {
        if (s.g.visible) s.g.visible = false
        continue
      }
      s.t += d
      const t = s.t
      // 번쩍: 0.24초에 퍼지며 사라진다
      const fk = Math.min(1, t / 0.24)
      s.flash.material.opacity = (1 - fk) * 0.95
      s.flash.scale.setScalar(s.scale * (0.3 + 1.2 * fk))
      // 물방울 링: 0.62초에 걸쳐 크게 퍼진다
      const rk = Math.min(1, t / 0.62)
      s.ring.material.opacity = (1 - rk) * 0.8
      s.ring.scale.setScalar(s.scale * (0.35 + 1.35 * rk))
      // 파티클: 중력 + 감쇠, 수명에 따라 색을 어둡게(가산 혼합이라 사라져 보인다)
      const fade = Math.max(0, 1 - t / LIFE)
      for (const set of [s.drops, s.mist]) {
        const damp = Math.max(0, 1 - 1.8 * d)
        for (let i = 0; i < set.n; i++) {
          const k = i * 3
          set.vel[k] *= damp
          set.vel[k + 1] = set.vel[k + 1] * damp - G * d
          set.vel[k + 2] *= damp
          set.pos[k] += set.vel[k] * d
          set.pos[k + 1] += set.vel[k + 1] * d
          set.pos[k + 2] += set.vel[k + 2] * d
          const f = fade * fade
          set.col[k] *= 1 - (1 - f) * 0.12
        }
        set.geo.attributes.position.needsUpdate = true
        set.geo.attributes.color.needsUpdate = true
        set.mat.opacity = 0.55 + 0.45 * fade
      }
      if (t >= LIFE) s.g.visible = false
    }
  }

  function dispose() {
    for (const s of slots) {
      scene.remove(s.g)
      s.drops.geo.dispose(); s.drops.mat.dispose()
      s.mist.geo.dispose(); s.mist.mat.dispose()
      s.flash.material.dispose(); s.ring.material.dispose()
    }
    dropTex.dispose(); ringTex.dispose(); flashTex.dispose()
  }

  return { burst, update, dispose }
}

// 화면(2D) 물방울 튀김: 클리어 팝업처럼 3D 화면이 가려질 때 위에 물방울을 뿌린다.
// anchor: 기준이 되는 DOM 요소(없으면 화면 가운데 위쪽). CSS·외부 파일 없이 Web Animations 로만 움직인다.
export function popSplash(anchor, count = 14) {
  if (typeof document === 'undefined' || reducedMotion()) return
  const r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null
  const cx = r && r.width ? r.left + r.width / 2 : window.innerWidth / 2
  const cy = r && r.height ? r.top + Math.min(r.height * 0.3, 220) : window.innerHeight * 0.35
  const layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  Object.assign(layer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '9999', overflow: 'hidden' })
  for (let i = 0; i < count; i++) {
    const d = document.createElement('span')
    const size = 7 + Math.random() * 11
    Object.assign(d.style, {
      position: 'absolute',
      left: `${cx}px`,
      top: `${cy}px`,
      width: `${size}px`,
      height: `${size}px`,
      marginLeft: `${-size / 2}px`,
      marginTop: `${-size / 2}px`,
      borderRadius: '50%',
      background: 'radial-gradient(circle at 34% 30%, #ffffff 0%, #d6f6ff 34%, #63c8ff 68%, rgba(40,130,255,0.15) 100%)',
      boxShadow: '0 0 6px rgba(140,220,255,0.85)',
      opacity: '0',
    })
    layer.appendChild(d)
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.5
    const dist = 60 + Math.random() * 110
    const dur = 460 + Math.random() * 260
    d.animate(
      [
        { transform: 'translate(0px, 0px) scale(0.3)', opacity: 0 },
        { transform: `translate(${Math.cos(a) * dist * 0.35}px, ${Math.sin(a) * dist * 0.35 - 12}px) scale(1)`, opacity: 0.95, offset: 0.18 },
        { transform: `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist + 26}px) scale(0.55)`, opacity: 0 },
      ],
      { duration: dur, easing: 'cubic-bezier(0.16, 0.72, 0.3, 1)', fill: 'forwards' },
    )
  }
  document.body.appendChild(layer)
  setTimeout(() => layer.remove(), 900)
}
