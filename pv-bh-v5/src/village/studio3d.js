// 전시 공방 3D 장면: 9×9 바닥에 블록을 쌓고 수집한 인형을 올린다. 규칙은 studioModel.js(순수 함수), 여기서는 그리기·입력만 한다.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { PRODUCT_TYPES } from '../products.js?v=20'
import { createDollGroup, getDollModel } from '../visual/productVisual.js?v=20'
import { GRID, MAX_H, MAX_BLOCKS, BLOCKS, key, parseKey, placeBlock, placeDoll, removeAt, rotateDoll, nextFreeY } from './studioModel.js?v=20'

const HALF = GRID / 2
const cellPos = (x, y, z) => new THREE.Vector3(x - HALF + 0.5, y, z - HALF + 0.5) // 칸 아래면 중심(바닥 기준)
const FUR_DOLL_BUDGET = 12 // 털 쉘은 겹마다 그리기 호출이 늘어서, 이 수를 넘게 놓으면 새 인형은 털 없이(몸통만) 그린다

export function createStudio(container, { getState, ownedOf, onChange = () => {}, onMessage = () => {} } = {}) {
  let dead = false
  let raf = 0
  let tool = 'build' // build | doll | erase | rotate
  let blockId = BLOCKS[0].id
  let dollId = null
  const disposables = []
  const track = (o) => { disposables.push(o); return o }

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 0.9
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
  renderer.domElement.className = 'st-canvas'
  container.prepend(renderer.domElement)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x2b2550)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = envTex
  scene.environmentIntensity = 0.55
  pmrem.dispose()
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7aa8, 0.9))
  const key1 = new THREE.DirectionalLight(0xfff1e2, 2.2)
  key1.position.set(6, 12, 8); key1.castShadow = true
  key1.shadow.mapSize.set(1024, 1024)
  const sc = key1.shadow.camera; sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 40
  key1.shadow.bias = -0.0005
  scene.add(key1)
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80)

  // ---------- 바닥(체크 무늬 판) ----------
  const tileA = track(new THREE.MeshStandardMaterial({ color: 0xf3e9ff, roughness: 0.9 }))
  const tileB = track(new THREE.MeshStandardMaterial({ color: 0xd9c8ff, roughness: 0.9 }))
  const tileG = track(new THREE.BoxGeometry(1, 0.2, 1))
  // 바닥 판 81장을 두 색 인스턴싱으로 (그리기 2번). 광선 판정은 보이지 않는 평면 하나로 한다
  const tilesA = new THREE.InstancedMesh(tileG, tileA, Math.ceil((GRID * GRID) / 2))
  const tilesB = new THREE.InstancedMesh(tileG, tileB, Math.ceil((GRID * GRID) / 2))
  tilesA.receiveShadow = tilesB.receiveShadow = true
  const tm = new THREE.Matrix4()
  let na = 0, nb = 0
  for (let x = 0; x < GRID; x++) for (let z = 0; z < GRID; z++) {
    tm.setPosition(x - HALF + 0.5, -0.1, z - HALF + 0.5)
    if ((x + z) % 2) tilesA.setMatrixAt(na++, tm); else tilesB.setMatrixAt(nb++, tm)
  }
  tilesA.count = na; tilesB.count = nb
  scene.add(tilesA, tilesB)
  const floorPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(GRID, GRID).rotateX(-Math.PI / 2)), track(new THREE.MeshBasicMaterial({ visible: false })))
  scene.add(floorPlane)
  const floorTargets = [floorPlane]
  const rim = new THREE.Mesh(track(new THREE.BoxGeometry(GRID + 0.7, 0.3, GRID + 0.7)), track(new THREE.MeshStandardMaterial({ color: 0x6a52c9, roughness: 0.7 })))
  rim.position.y = -0.36; rim.receiveShadow = true
  scene.add(rim)

  // ---------- 블록(종류별 인스턴싱) ----------
  const blockGeo = track(new RoundedBoxGeometry(0.98, 0.98, 0.98, 3, 0.07))
  const blockMats = {}
  const blockMeshes = {}
  for (const b of BLOCKS) {
    const o = { color: b.color, roughness: 0.75, metalness: 0 }
    if (b.id === 'glass') Object.assign(o, { transparent: true, opacity: 0.45, roughness: 0.1 })
    if (b.id === 'star') Object.assign(o, { emissive: 0xffc83a, emissiveIntensity: 0.55 })
    if (b.id === 'cloud') Object.assign(o, { roughness: 1 })
    blockMats[b.id] = track(new THREE.MeshStandardMaterial(o))
    const im = new THREE.InstancedMesh(blockGeo, blockMats[b.id], MAX_BLOCKS)
    im.count = 0
    im.castShadow = b.id !== 'glass'; im.receiveShadow = true
    im.frustumCulled = false
    im.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 12) // 인스턴스가 늘고 줄어도 광선 판정이 어긋나지 않게 격자 전체를 덮는 고정 구
    im.userData.blockType = b.id
    im.userData.keys = []
    scene.add(im); blockMeshes[b.id] = im
  }

  // ---------- 인형 ----------
  const dollGroups = new Map() // key → { group, id, rot }
  const dollRoot = new THREE.Group()
  scene.add(dollRoot)
  // 인형 한 칸(1m)에 맞추기: 키 1.2m·바닥 폭 0.95m 안쪽으로 가장 크게
  const scaleCache = {}
  const dollScale = (id) => {
    if (scaleCache[id]) return scaleCache[id]
    let s = 0.88 / Math.max(0.5, PRODUCT_TYPES[id]?.top || 1)
    try {
      const geo = getDollModel(id).geo
      geo.computeBoundingBox()
      const sz = geo.boundingBox.getSize(new THREE.Vector3())
      s = Math.min(1.2 / Math.max(0.2, sz.y), 0.95 / Math.max(0.2, sz.x, sz.z))
    } catch {}
    return (scaleCache[id] = Math.max(0.4, Math.min(2.6, s)))
  }

  function syncDolls(state) {
    const want = state.dolls
    for (const [k, v] of dollGroups) {
      const w = want[k]
      if (!w || w.id !== v.id) { dollRoot.remove(v.group); dollGroups.delete(k) }
    }
    let n = dollGroups.size
    for (const [k, w] of Object.entries(want)) {
      let v = dollGroups.get(k)
      if (!v) {
        const g = createDollGroup(w.id, { fur: n < FUR_DOLL_BUDGET })
        n++
        g.scale.setScalar(dollScale(w.id))
        g.traverse((o) => { if (o.isMesh && !o.userData.isFur) { o.castShadow = true } })
        const [x, y, z] = parseKey(k)
        g.position.copy(cellPos(x, y, z))
        g.userData.dollKey = k
        dollRoot.add(g)
        v = { group: g, id: w.id, rot: -1 }
        dollGroups.set(k, v)
      }
      if (v.rot !== w.rot) { v.group.rotation.y = w.rot * (Math.PI / 2); v.rot = w.rot }
    }
  }

  function syncBlocks(state) {
    const m4 = new THREE.Matrix4()
    for (const b of BLOCKS) { blockMeshes[b.id].count = 0; blockMeshes[b.id].userData.keys = [] }
    for (const [k, id] of Object.entries(state.blocks)) {
      const im = blockMeshes[id]
      if (!im) continue
      const [x, y, z] = parseKey(k)
      const p = cellPos(x, y + 0.5, z)
      m4.setPosition(p)
      im.setMatrixAt(im.count, m4)
      im.userData.keys[im.count] = k
      im.count++
    }
    for (const b of BLOCKS) blockMeshes[b.id].instanceMatrix.needsUpdate = true
  }

  // ---------- 고스트(놓일 자리 미리보기) ----------
  const ghost = new THREE.Mesh(track(new THREE.BoxGeometry(1.0, 1.0, 1.0)), track(new THREE.MeshBasicMaterial({ color: 0x7affb0, transparent: true, opacity: 0.38, depthWrite: false })))
  ghost.visible = false
  const ghostEdges = new THREE.LineSegments(track(new THREE.EdgesGeometry(ghost.geometry)), track(new THREE.LineBasicMaterial({ color: 0xffffff })))
  ghost.add(ghostEdges)
  scene.add(ghost)

  // ---------- 입력 ----------
  let yaw = 0.7, pitch = 0.8, dist = 21
  let tYaw = yaw, tPitch = pitch, tDist = dist
  const center = new THREE.Vector3(0, 0.6, 0.3)
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const pointers = new Map()
  let moved = 0, downT = 0, pinch0 = 0
  const el = renderer.domElement

  // 레이캐스트 → { kind: 'floor'|'block'|'doll', cell:[x,y,z], normal:[nx,ny,nz] }
  function hitTest(cx, cy) {
    const r = el.getBoundingClientRect()
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const cands = []
    for (const b of BLOCKS) {
      const im = blockMeshes[b.id]
      if (!im.count) continue
      const hit = ray.intersectObject(im, false)[0]
      if (hit) cands.push({ d: hit.distance, kind: 'block', cell: parseKey(im.userData.keys[hit.instanceId]), normal: hit.face ? [Math.round(hit.face.normal.x), Math.round(hit.face.normal.y), Math.round(hit.face.normal.z)] : [0, 1, 0] })
    }
    const dh = ray.intersectObjects(dollRoot.children, true)[0]
    if (dh) {
      let o = dh.object
      while (o && !o.userData.dollKey) o = o.parent
      if (o) cands.push({ d: dh.distance, kind: 'doll', cell: parseKey(o.userData.dollKey), normal: [0, 1, 0] })
    }
    const fh = ray.intersectObjects(floorTargets, false)[0]
    if (fh) cands.push({ d: fh.distance, kind: 'floor', cell: [Math.max(0, Math.min(GRID - 1, Math.floor(fh.point.x + HALF))), 0, Math.max(0, Math.min(GRID - 1, Math.floor(fh.point.z + HALF)))], normal: [0, 1, 0] })
    cands.sort((a, b) => a.d - b.d)
    return cands[0] || null
  }

  // 도구와 맞은 곳으로 "놓을 칸"을 정한다
  function targetCell(h) {
    if (!h) return null
    if (h.kind === 'floor') return h.cell.slice()
    if (h.kind === 'doll') { const [x, y, z] = h.cell; return [x, y, z] } // 인형 칸은 점유 중(놓기는 실패, 지우기·회전 용)
    const [x, y, z] = h.cell
    return [x + h.normal[0], y + h.normal[1], z + h.normal[2]]
  }

  function describeFail(reason) {
    return { occupied: '이미 놓여 있어요', support: '아래에 블록이 있어야 해요', bounds: '더 못 쌓아요', limit: `블록은 최대 ${MAX_BLOCKS}개예요`, owned: '보유한 수량을 다 썼어요', type: '놓을 수 없어요', none: '여기엔 아무것도 없어요' }[reason] || '놓을 수 없어요'
  }

  function act(cx, cy) {
    const s = getState()
    const h = hitTest(cx, cy)
    if (!h) return
    let res = null
    if (tool === 'erase') {
      if (h.kind === 'floor') return
      const [x, y, z] = h.cell
      res = removeAt(s, x, y, z)
      if (res.ok && res.removed > 1) onMessage(`${res.removed}개가 함께 무너졌어요`)
    } else if (tool === 'rotate') {
      if (h.kind !== 'doll') { onMessage('인형을 눌러 돌려요'); return }
      res = rotateDoll(s, ...h.cell)
    } else {
      let c = targetCell(h)
      if (!c) return
      // 바닥을 눌렀는데 그 기둥에 이미 쌓여 있으면 맨 위 빈 칸에 놓는다(바닥 탭만으로 계속 쌓기)
      if (h.kind === 'floor') { const y = nextFreeY(s, c[0], c[2]); if (y < 0) { onMessage(describeFail('bounds')); return } c = [c[0], y, c[2]] }
      if (tool === 'build') res = placeBlock(s, c[0], c[1], c[2], blockId)
      else {
        if (!dollId) { onMessage('아래에서 인형을 먼저 골라요'); return }
        res = placeDoll(s, c[0], c[1], c[2], dollId, ownedOf, 0)
      }
    }
    if (!res.ok) { onMessage(describeFail(res.reason)); return }
    refresh()
    onChange(s)
  }

  const onDown = (e) => {
    el.setPointerCapture?.(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) { moved = 0; downT = performance.now() }
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y) }
  }
  const onMove = (e) => {
    const p = pointers.get(e.pointerId)
    if (!p) { updateGhost(e.clientX, e.clientY); return } // 마우스 호버
    const dx = e.clientX - p.x, dy = e.clientY - p.y
    p.x = e.clientX; p.y = e.clientY
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinch0) tDist = Math.max(8, Math.min(36, tDist * (pinch0 / d)))
      pinch0 = d; moved = 99
      return
    }
    moved += Math.abs(dx) + Math.abs(dy)
    if (moved > 9) { tYaw -= dx * 0.009; tPitch = Math.max(0.12, Math.min(1.35, tPitch + dy * 0.006)) }
  }
  const onUp = (e) => {
    if (!pointers.delete(e.pointerId)) return
    if (pointers.size === 0 && moved <= 9 && performance.now() - downT < 500) act(e.clientX, e.clientY)
  }
  const onWheel = (e) => { e.preventDefault(); tDist = Math.max(8, Math.min(36, tDist + e.deltaY * 0.012)) }
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove)
  el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp)
  el.addEventListener('wheel', onWheel, { passive: false })

  function updateGhost(cx, cy) {
    if (tool === 'erase' || tool === 'rotate') { ghost.visible = false; return }
    const s = getState()
    const h = hitTest(cx, cy)
    let c = targetCell(h)
    if (!h || !c) { ghost.visible = false; return }
    if (h.kind === 'floor') { const y = nextFreeY(s, c[0], c[2]); if (y < 0) { ghost.visible = false; return } c = [c[0], y, c[2]] }
    const probe = { blocks: { ...s.blocks }, dolls: { ...s.dolls } }
    const res = tool === 'build' ? placeBlock(probe, c[0], c[1], c[2], blockId) : (dollId ? placeDoll(probe, c[0], c[1], c[2], dollId, ownedOf, 0) : { ok: false })
    ghost.material.color.setHex(res.ok ? 0x7affb0 : 0xff6b6b)
    ghost.position.copy(cellPos(c[0], c[1] + 0.5, c[2]))
    ghost.visible = true
  }

  // ---------- 프레임 ----------
  const clock = new THREE.Clock()
  function frame() {
    if (dead) return
    raf = requestAnimationFrame(frame)
    step(Math.min(0.05, clock.getDelta()))
  }
  function step(dt) {
    if (dead) return
    const k = Math.min(1, dt * 9)
    yaw += (tYaw - yaw) * k; pitch += (tPitch - pitch) * k; dist += (tDist - dist) * k
    camera.position.set(center.x + Math.sin(yaw) * Math.cos(pitch) * dist, center.y + Math.sin(pitch) * dist, center.z + Math.cos(yaw) * Math.cos(pitch) * dist)
    camera.lookAt(center)
    ghostEdges.visible = ghost.visible
    renderer.render(scene, camera)
  }

  function resize() {
    const w = container.clientWidth || window.innerWidth, h = container.clientHeight || window.innerHeight
    renderer.setSize(w, h, false)
    el.style.width = '100%'; el.style.height = '100%'
    camera.aspect = w / h
    camera.fov = w / h < 0.75 ? 48 : 38
    camera.updateProjectionMatrix()
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
  ro?.observe(container)
  window.addEventListener('resize', resize)

  function refresh() {
    const s = getState()
    syncBlocks(s)
    syncDolls(s)
  }
  resize()
  refresh()
  frame()

  return {
    renderer,
    setTool(t) { tool = t; ghost.visible = false },
    setBlock(id) { blockId = id },
    setDoll(id) { dollId = id },
    refresh,
    // 현재 화면을 PNG 로 (preserveDrawingBuffer)
    screenshot() { renderer.render(scene, camera); return el.toDataURL('image/png') },
    setActive(on) { if (dead || on === !!raf) return; if (on) { clock.getDelta(); frame() } else { cancelAnimationFrame(raf); raf = 0 } },
    tick(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) step(dt) }, // 시험용: rAF 없이 진행
    camera,
    dollGroups,
    destroy() {
      dead = true
      cancelAnimationFrame(raf)
      ro?.disconnect()
      window.removeEventListener('resize', resize)
      el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('wheel', onWheel)
      for (const o of disposables) o.dispose?.()
      tilesA.dispose(); tilesB.dispose()
      for (const b of BLOCKS) blockMeshes[b.id].dispose()
      envTex.dispose()
      renderer.dispose()
      el.remove()
    },
  }
}
