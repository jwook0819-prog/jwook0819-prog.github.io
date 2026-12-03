// 마당 인형: 분수에서 소환한 인형이 마당에서 통통 튀며 돌아다닌다. 규칙·움직임 계산은 yardModel.js, 이 파일은 그리기와 상태 기계.
//  상태: launch(분수에서 포물선으로 날아옴) → land(착지, 납작했다 펴짐 + 물결) → idle(잠깐 서서 두리번) ↔ walk(통통 튀며 걷기) · joy(눌렀을 때 신나게 점프+하트) · recall(분수로 돌아가 사라짐)
//  내 캐릭터가 가까이 가면 인형이 반갑게 한 번 뛴다. 많이 모은 인형은 마당에서도 은은히 빛난다(컬렉션 룸과 같은 빛 단계, 링·후광만).
import * as THREE from 'three'
import { createDollGroup } from '../visual/productVisual.js?v=34'
import { PRODUCT_TYPES, productDiameter } from '../products.js?v=34'
import { blocked, resolveMove, FOUNTAIN } from './layout.js?v=34'
import { glowLook } from './collectionGlow.js?v=34'
import { launchVelocity, ballisticAt, hopHeight, squash, pickWander, yardScale, countScale, MAX_YARD } from './yardModel.js?v=34'
import { makeLabelSprite } from './labels.js?v=34'

const G = 16 // 소환 포물선의 중력
const SPOUT = { x: 0, y: 1.95, z: 0 } // 분수 꼭대기(물줄기 끝)
const FUR_YARD = 3 // 털 겹까지 그리는 마당 인형 수(먼저 나온 순). 나머지는 몸·외곽선만
const WALK_SPEED = 1.5
const R = 0.5 // 마당 인형이 걷다 부딪히는 반지름

function radialTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function createYard(parent, { getCount = () => 1, track = (o) => o, onChange = () => {}, rnd = Math.random } = {}) {
  const group = new THREE.Group()
  parent.add(group)
  const dolls = new Map() // id → 상태
  const own = []
  const mine = (o) => { own.push(o); return o }
  const radial = mine(radialTexture())
  const rings = [] // 착지 물결 { mesh, life }
  const labels = [] // 하트 등 이름표(빌보드)
  let pulse = 0 // 분수 물줄기 펄스(0~1) — village3d 가 가져가 분수 크기에 쓴다
  let burst = null // 소환 때 튀는 물방울
  const ringGeo = mine(new THREE.RingGeometry(0.35, 0.5, 28))
  const pickables = []

  // 붐힐마을 물풍선(2026-12): 마당 분수 둘레에 반짝이는 물풍선 네 개가 둥실 떠 있다 (크아 블루·레드)
  const balloonGeo = mine(new THREE.SphereGeometry(0.26, 16, 12))
  const balloonMats = [0x2f8bff, 0xff4d61, 0x39e0c0, 0xffd23f].map((c) => mine(new THREE.MeshPhysicalMaterial({
    color: c, roughness: 0.05, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.04,
    transparent: true, opacity: 0.8, sheen: 0.6, sheenColor: new THREE.Color(0xdff2ff),
    emissive: new THREE.Color(c).multiplyScalar(0.15),
  })))
  const balloons = balloonMats.map((m, i) => {
    const mesh = new THREE.Mesh(balloonGeo, m)
    const a = (i / balloonMats.length) * Math.PI * 2 + 0.4
    const bx = Math.cos(a) * 2.55, bz = Math.sin(a) * 2.55, by = 1.25 + (i % 2) * 0.35
    mesh.position.set(bx, by, bz)
    mesh.scale.set(1, 1.08, 1)
    mesh.userData = { bx, by, bz, ph: i * 1.7 }
    group.add(mesh)
    return mesh
  })

  const groundOk = (x, z) => !blocked(x, z, R, 'village')
  const wander = (from) => pickWander(rnd, from, (x, z) => !groundOk(x, z))

  function spawnRing(x, z) {
    const m = new THREE.Mesh(ringGeo, mine(new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })))
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.1, z); group.add(m); rings.push({ m, life: 0 })
  }

  function makeDoll(id) {
    const type = PRODUCT_TYPES[id]
    const cnt = getCount(id), look = glowLook(cnt)
    const s = (type ? yardScale(type.top, productDiameter(id)) * 1.15 : 0.8) * countScale(cnt) // 많이 모은 인형은 더 크다
    const root = new THREE.Group()
    const body = new THREE.Group()
    body.scale.setScalar(s)
    const useFur = [...dolls.values()].filter((x) => x.fur).length < FUR_YARD // 털 겹은 동시에 FUR_YARD 마리까지
    body.add(createDollGroup(id, { fur: useFur }))
    root.add(body)
    let ring = null, aura = null
    if (look) {
      const col = new THREE.Color(look.color)
      const rm = mine(new THREE.MeshBasicMaterial({ map: radial, color: col, transparent: true, opacity: look.ring * 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))
      ring = new THREE.Mesh(mine(new THREE.CircleGeometry(0.8 * Math.max(1, countScale(cnt)), 28)), rm); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; root.add(ring)
      if (look.aura) {
        const am = mine(new THREE.SpriteMaterial({ map: radial, color: col, transparent: true, opacity: look.aura * 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))
        aura = new THREE.Sprite(am); const h = (type ? type.top : 1) * s; aura.scale.set(Math.max(1.5, h * 1.8), Math.max(1.5, h * 1.8), 1); aura.position.y = h * 0.5; root.add(aura)
      }
      root._glow = { ring, aura, rainbow: !!look.rainbow, col, rm }
    }
    root.userData.yardId = id
    root.traverse((o) => { if (o.isMesh) o.userData.yardId = id })
    group.add(root)
    pickables.push(root)
    return { id, root, body, s, fur: useFur, state: 'idle', t: 0, wait: 0.3 + rnd(), x: 0, z: 0, y: 0, yaw: rnd() * 6.28, target: null, phase: rnd() * 6.28, v: null, from: null, T: 1, greetCd: 2 + rnd() * 3, heart: null }
  }

  function place(d, x, z) { d.x = x; d.z = z; d.root.position.set(x, 0, z) }

  // 즉시(저장 복원): 분수 둘레 아무 곳에 서 있다
  function addInstant(id) {
    if (dolls.has(id) || dolls.size >= MAX_YARD) return false
    const d = makeDoll(id); const p = wander({ x: 4, z: 4 })
    place(d, p.x, p.z); d.state = 'idle'; dolls.set(id, d); return true
  }
  // 소환: 분수에서 포물선으로 튀어나온다
  function summon(id) {
    if (dolls.has(id) || dolls.size >= MAX_YARD) return false
    const d = makeDoll(id)
    const to0 = wander({ x: 4, z: 4 })
    d.from = { x: SPOUT.x + (rnd() - 0.5) * 0.3, y: SPOUT.y, z: SPOUT.z + (rnd() - 0.5) * 0.3 }
    d.T = 0.85 + rnd() * 0.3
    d.v = launchVelocity(d.from, { x: to0.x, y: 0, z: to0.z }, d.T, G)
    d.to = to0; d.state = 'launch'; d.t = 0
    d.root.position.set(d.from.x, d.from.y, d.from.z); d.x = d.from.x; d.z = d.from.z
    dolls.set(id, d)
    pulse = 1; burst = makeBurst()
    return true
  }
  // 돌려보내기: 분수로 뛰어 들어가 사라진다
  function dismiss(id, instant = false) {
    const d = dolls.get(id); if (!d) return false
    if (instant) return remove(id)
    d.state = 'recall'; d.t = 0; d.from = { x: d.x, y: d.root.position.y, z: d.z }; d.T = 0.8
    return true
  }
  function remove(id) {
    const d = dolls.get(id); if (!d) return false
    group.remove(d.root); pickables.splice(pickables.indexOf(d.root), 1)
    if (d.heart) { group.remove(d.heart); labels.splice(labels.indexOf(d.heart), 1) }
    dolls.delete(id); return true
  }
  function dismissAll() { for (const id of [...dolls.keys()]) dismiss(id) }
  function setIds(ids) { for (const id of [...dolls.keys()]) if (!ids.includes(id)) remove(id); for (const id of ids) addInstant(id) }

  // 소환 때 튀는 물방울 (잠깐)
  function makeBurst() {
    if (burst) { group.remove(burst.pts); burst.geo.dispose(); burst.mat.dispose() }
    const n = 34, pos = new Float32Array(n * 3), vel = []
    for (let i = 0; i < n; i++) { const a = rnd() * 6.28, sp = 1.2 + rnd() * 2.2; vel.push({ x: Math.cos(a) * sp, y: 4 + rnd() * 3.5, z: Math.sin(a) * sp }); pos[i * 3] = SPOUT.x; pos[i * 3 + 1] = SPOUT.y; pos[i * 3 + 2] = SPOUT.z }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const mat = new THREE.PointsMaterial({ map: radial, color: 0xbfeaff, size: 0.28, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false })
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; group.add(pts)
    return { pts, geo, mat, pos, vel, n, t: 0 }
  }

  // 반응: 신나게 점프 + 하트
  function joy(d, big = true) {
    if (d.state === 'launch' || d.state === 'recall') return
    d.state = 'joy'; d.t = 0; d.T = big ? 1.0 : 0.55; d.amp = big ? 1.25 : 0.7
    if (!d.heart) {
      const h = makeLabelSprite('❤', '', { bg: '#ffd1e3', fg: '#e5305c', px: 30, aspect: 1.2, track: mine })
      group.add(h); labels.push(h); d.heart = h
    }
    d.heartT = 1.2
  }

  const _v = new THREE.Vector3()
  function update(t, dt, player, camera) {
    pulse = Math.max(0, pulse - dt * 1.6)
    for (const b of balloons) {
      b.position.y = b.userData.by + Math.sin(t * 1.5 + b.userData.ph) * 0.12
      b.rotation.y = t * 0.6 + b.userData.ph
    }
    if (burst) {
      burst.t += dt
      for (let i = 0; i < burst.n; i++) { const v = burst.vel[i]; burst.pos[i * 3] += v.x * dt; burst.pos[i * 3 + 1] += v.y * dt; v.y -= 14 * dt; burst.pos[i * 3 + 2] += v.z * dt; if (burst.pos[i * 3 + 1] < 0.05) burst.pos[i * 3 + 1] = 0.05 }
      burst.geo.attributes.position.needsUpdate = true; burst.mat.opacity = Math.max(0, 0.95 - burst.t * 0.8)
      if (burst.t > 1.2) { group.remove(burst.pts); burst.geo.dispose(); burst.mat.dispose(); burst = null }
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.life += dt; const k = r.life / 0.7
      r.m.scale.setScalar(1 + k * 2.4); r.m.material.opacity = Math.max(0, 0.9 * (1 - k))
      if (k >= 1) { group.remove(r.m); r.m.material.dispose(); rings.splice(i, 1) }
    }
    for (const [id, d] of dolls) {
      d.t += dt
      let y = 0, sy = 1, sxz = 1
      switch (d.state) {
        case 'launch': {
          const k = Math.min(d.t, d.T), p = ballisticAt(d.from, d.v, k, G)
          d.x = p.x; d.z = p.z; y = Math.max(0, p.y)
          d.body.rotation.x = Math.sin(d.t * 9) * 0.35 // 공중에서 빙글
          d.yaw += dt * 10
          if (d.t >= d.T) { d.state = 'land'; d.t = 0; y = 0; spawnRing(d.x, d.z); d.body.rotation.x = 0 }
          break
        }
        case 'land': {
          const k = Math.min(1, d.t / 0.45), w = Math.sin(k * Math.PI * 2.5) * (1 - k)
          sy = 1 - 0.35 * w; sxz = 1 / Math.sqrt(sy)
          if (d.t >= 0.45) { d.state = 'idle'; d.t = 0; d.wait = 0.4 + rnd() * 1.2 }
          break
        }
        case 'idle': {
          y = 0; d.phase = 0
          d.yaw += Math.sin(t * 1.3 + d.s) * dt * 0.8 // 두리번
          d.wait -= dt
          if (d.wait <= 0) { d.target = wander({ x: d.x, z: d.z }); d.state = 'walk'; d.t = 0 }
          break
        }
        case 'walk': {
          const dx = d.target.x - d.x, dz = d.target.z - d.z, dist = Math.hypot(dx, dz)
          if (dist < 0.25 || d.t > 9) { d.state = 'idle'; d.wait = 0.5 + rnd() * 2; d.phase = 0; break }
          d.phase += dt * 9
          const step = WALK_SPEED * dt
          const r = resolveMove(d.x, d.z, (dx / dist) * step, (dz / dist) * step, R, 'village')
          if (Math.hypot(r.x - d.x, r.z - d.z) < step * 0.3) { d.t += dt * 3 } // 막혀 있으면 곧 포기
          d.x = r.x; d.z = r.z
          let da = Math.atan2(dx, dz) - d.yaw; da = ((da + Math.PI * 3) % (Math.PI * 2)) - Math.PI
          d.yaw += da * Math.min(1, dt * 8)
          y = hopHeight(d.phase); const q = squash(d.phase); sy = q.sy; sxz = q.sxz
          break
        }
        case 'joy': {
          const k = Math.min(1, d.t / d.T)
          y = Math.abs(Math.sin(k * Math.PI * 2)) * d.amp * (1 - k * 0.3)
          d.yaw += dt * 9 * (1 - k)
          const q = squash(k * Math.PI * 2); sy = q.sy; sxz = q.sxz
          if (k >= 1) { d.state = 'idle'; d.wait = 0.4 + rnd(); d.t = 0 }
          break
        }
        case 'recall': {
          const k = Math.min(1, d.t / d.T)
          d.x = d.from.x + (SPOUT.x - d.from.x) * k; d.z = d.from.z + (SPOUT.z - d.from.z) * k
          y = d.from.y * (1 - k) + SPOUT.y * k + Math.sin(k * Math.PI) * 1.2
          d.yaw += dt * 12
          const sc = Math.max(0.01, 1 - Math.max(0, k - 0.6) / 0.4); d.root.scale.setScalar(sc)
          if (k >= 1) { spawnRing(0, 0); pulse = 0.7; remove(id); onChange(); continue }
          break
        }
      }
      // 서로 겹치지 않게 살짝 밀어낸다
      if (d.state === 'idle' || d.state === 'walk') for (const [oid, o] of dolls) { if (oid === id) continue; const ox = d.x - o.x, oz = d.z - o.z, dd = Math.hypot(ox, oz); if (dd > 0.001 && dd < 0.9) { const push = (0.9 - dd) * 0.5; const r = resolveMove(d.x, d.z, (ox / dd) * push, (oz / dd) * push, R, 'village'); d.x = r.x; d.z = r.z } }
      // 내 캐릭터가 가까이 오면 반갑게 한 번
      d.greetCd -= dt
      if (player && d.greetCd <= 0 && (d.state === 'idle' || d.state === 'walk') && Math.hypot(player.x - d.x, player.z - d.z) < 2.0) { joy(d, false); d.greetCd = 7 + rnd() * 5 }
      d.root.position.set(d.x, y, d.z)
      d.root.rotation.y = d.yaw
      if (d.state !== 'recall') d.root.scale.setScalar(1)
      d.body.scale.set(d.s * sxz, d.s * sy, d.s * sxz)
      const g = d.root._glow
      if (g) {
        const lvl = 0.75 + 0.25 * Math.sin(t * 2.2 + d.phase)
        if (g.rainbow) { g.col.setHSL((t * 0.12) % 1, 0.85, 0.7); g.rm.color.copy(g.col); if (g.aura) g.aura.material.color.copy(g.col) }
        g.ring.position.y = 0.05 - y; g.ring.scale.setScalar(lvl) // 링은 땅에 붙어 있게(인형이 뛰어도 바닥 그대로)
      }
      if (d.heart) {
        d.heartT -= dt
        d.heart.position.set(d.x, y + 1.7 + (1.2 - d.heartT) * 0.5, d.z)
        d.heart.visible = d.heartT > 0
        if (d.heartT <= -0.1) { group.remove(d.heart); labels.splice(labels.indexOf(d.heart), 1); d.heart = null }
      }
    }
    return pulse
  }

  const ray = new THREE.Raycaster()
  function pick(ndc, camera) {
    if (!dolls.size) return null
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObjects(pickables, true)[0]
    if (!hit) return null
    let o = hit.object; while (o && !o.userData.yardId) o = o.parent
    return o ? o.userData.yardId : null
  }
  function poke(id) { const d = dolls.get(id); if (d) joy(d, true) }

  return {
    group,
    summon, dismiss, dismissAll, setIds, poke, pick, update,
    has: (id) => dolls.has(id),
    ids: () => [...dolls.keys()],
    pulse: () => pulse,
    get labels() { return labels },
    stateOf: (id) => dolls.get(id)?.state || null,
    positionOf: (id) => { const d = dolls.get(id); return d ? { x: d.x, z: d.z } : null },
    dispose() { for (const id of [...dolls.keys()]) remove(id); for (const r of rings) r.m.material.dispose(); parent.remove(group); own.forEach((o) => o.dispose?.()) },
  }
}
