// 마을 3D 장면: 걷기 · 추적 카메라 · 건물/간판 · 문 감지. 렌더러는 화면당 1개이고 destroy() 에서 모두 정리한다.
import * as THREE from 'three'
import { buildFromStateAsync } from '../visual/avatarVisual.js?v=35'
import { setXmasProps, BUILDINGS, FOUNTAIN, PLAZA_R, TREES, TREE_R, START, HOUSE, COLLECTION, layoutCollection, spotsOf, splitNearId, fountainAt, FOUNTAIN_SPOT, WORLD_HALF, WORLD_ZMAX, PLAYER_R, blocked, doorAt, spotAt, doorFront, resolveMove, findPath, buildingById, tr } from './layout.js?v=35'
import { createKit, buildBuilding, buildHouseInterior } from './buildings3d.js?v=35'
import { createSnow, buildVillageProps, decorateBuilding, buildHouseXmas } from './xmas3d.js?v=35'
import { makeLabelSprite, scaleLabels } from './labels.js?v=35'
import { createCollectionRoom } from './collection3d.js?v=35'
import { createYard } from './yard3d.js?v=35'
import { buildBoomhillVillage, buildBoomhillHouse } from './boomhillDecor.js?v=35'
import { NAME_DEFAULT } from '../avatar/avatarData.js?v=35'

const SPEED = 7.6 // 2026-11-22: 5.2 → 7.6 (사용자: 이동속도 좀 빠르게). 걷기 발걸음 속도(walkClock)도 같이 올린다
const BUILDING_LABEL = { arcade: ['#ff9ccf', '#2b2140'], collection: ['#8fcbff', '#2b2140'], atelier: ['#ffc65c', '#2b2140'], home: ['#a8f0c0', '#2b2140'], shop: ['#ffb38a', '#2b2140'], plane: ['#8fe3ff', '#2b2140'] } // 이름표 바탕·글자색
const _lp = new THREE.Vector3()
const rnd = (() => { let a = 12345; return () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296) })() // 매번 같은 마을(꽃·구름 위치)

// startIn: 'village'(마을 한가운데) | 'house'(내 집 침대 옆에서 시작 — 홈 대신 쓰는 흐름의 첫 장면)
export function createVillage(container, { getAvatarState, getLang = () => 'ko', startIn = 'village', xmas = false, houseShift = 0, getCollectionView = () => ({ view: [], anyClaim: false }), getOwnedCount = () => 0, initialYard = [], onNearDoor = () => {}, onEnter = () => {} } = {}) {
  let dead = false
  setXmasProps(!!xmas) // 크리스마스 장식을 켜면 큰 트리·눈사람·가로등·집 안 트리·벽난로가 장애물이 된다(꺼지면 예전 그대로)
  let raf = 0
  const disposables = []
  const track = (o) => { disposables.push(o); return o }

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
  renderer.domElement.className = 'vl-canvas'
  container.prepend(renderer.domElement)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(xmas ? 0xaec6e6 : 0xbfe6ff)
  scene.fog = new THREE.Fog(xmas ? 0xaec6e6 : 0xbfe6ff, 38, 90)
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 140)

  const hemi = new THREE.HemisphereLight(0xffffff, 0x9cc99a, 1.05)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.4)
  sun.position.set(-12, 22, 10)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  const sc = sun.shadow.camera
  sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 60
  sun.shadow.bias = -0.0004
  scene.add(sun)

  const vill = new THREE.Group() // 바깥 마을 전부(집 안에 있을 때는 통째로 숨긴다)
  scene.add(vill)
  const mat = (color, o = {}) => track(new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o }))
  const box = (w, h, d, m) => { const g = track(new THREE.BoxGeometry(w, h, d)); const me = new THREE.Mesh(g, m); me.castShadow = true; me.receiveShadow = true; return me }

  // ---------- 땅 · 광장 · 길 ----------
  const ground = new THREE.Mesh(track(new THREE.PlaneGeometry(160, 160)), mat(xmas ? 0xf1f6fc : 0x8fd18a))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  vill.add(ground)
  const plaza = new THREE.Mesh(track(new THREE.CylinderGeometry(PLAZA_R, PLAZA_R, 0.06, 56)), mat(xmas ? 0xe4ebf5 : 0xf2e6d0))
  plaza.position.y = 0.03; plaza.receiveShadow = true
  vill.add(plaza)
  const ring = new THREE.Mesh(track(new THREE.RingGeometry(PLAZA_R - 0.6, PLAZA_R - 0.35, 56)), mat(0xe2cfa8))
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.065; vill.add(ring)
  const pathM = mat(0xf2e6d0)
  const addPath = (x0, z0, x1, z1, w = 1.8) => {
    const len = Math.hypot(x1 - x0, z1 - z0)
    const p = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.05, len)), pathM)
    p.position.set((x0 + x1) / 2, 0.025, (z0 + z1) / 2)
    p.rotation.y = Math.atan2(x1 - x0, z1 - z0)
    p.receiveShadow = true
    vill.add(p)
  }
  // 문 앞에서 광장 가장자리까지 길(문 앞 → 광장 중심 방향으로 광장 반지름까지)
  for (const b of BUILDINGS) {
    const f = doorFront(b)
    const len = Math.hypot(f.x, f.z) || 1
    addPath(f.x, f.z, (f.x / len) * (PLAZA_R - 0.8), (f.z / len) * (PLAZA_R - 0.8), 2.0)
  }
  addPath(0, PLAZA_R - 0.5, 0, 16.5, 2.6) // 남쪽 큰길 — 끝이 비행기 주기장(활주로) 북쪽 끝과 맞닿는다

  // ---------- 분수 ----------
  const fountain = new THREE.Group()
  const basin = new THREE.Mesh(track(new THREE.CylinderGeometry(FOUNTAIN.r, FOUNTAIN.r + 0.1, 0.55, 32)), mat(0xd7dcea)); basin.position.y = 0.3; basin.castShadow = true; basin.receiveShadow = true
  const water = new THREE.Mesh(track(new THREE.CylinderGeometry(FOUNTAIN.r - 0.18, FOUNTAIN.r - 0.18, 0.05, 32)), mat(0x6cc7ff, { roughness: 0.2, emissive: 0x2a7fb8, emissiveIntensity: 0.35 })); water.position.y = 0.52
  const column = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.3, 1.2, 14)), mat(0xe9ecf7)); column.position.y = 1.0; column.castShadow = true
  const spray = new THREE.Mesh(track(new THREE.SphereGeometry(0.34, 14, 10)), mat(0x9ad9ff, { transparent: true, opacity: 0.8, emissive: 0x58b9ff, emissiveIntensity: 0.4 })); spray.position.y = 1.75
  fountain.add(basin, water, column, spray)
  fountain.position.set(FOUNTAIN.x, 0, FOUNTAIN.z)
  vill.add(fountain)

  // ---------- 건물 ----------
  const lang = getLang()
  const kitLabels = [] // 건물·집 안·문 이름표(빌보드) — 매 프레임 화면에서 늘 같은 크기로
  const kit = createKit({ track, labels: kitLabels })
  const buildingGroups = []
  // 분수 위 힌트: 인형을 소환할 수 있는 곳이라는 표시 (통통 떠 있다)
  const fHint = makeLabelSprite(getLang() === 'en' ? 'Summon dolls!' : '인형 소환!', getLang() === 'en' ? 'tap the fountain' : '분수를 눌러요', { bg: '#bfeaff', fg: '#2b2140', icon: '⛲', px: 46, aspect: 3.1, track })
  fHint.position.set(0, 3.0, 0); fountain.add(fHint); kitLabels.push(fHint)
  fHint.userData.near = true // 가까이 가면 나타난다(멀면 숨김) — 마을이 글자로 어수선해지지 않게
  fountain.userData.buildingId = 'fountain'; buildingGroups.push(fountain) // 분수를 탭해도 소환 카드가 열린다
  // 느낌표: 눈에 확 띄는 작은 빨간 배지 하나. 분수는 새 인형이 생겼을 때, 컬렉션 룸은 받을 보상이 있을 때만 뜬다
  const bangs = {}
  const mkBang = (id, x, y, z, parent) => {
    const sp = makeLabelSprite('!', '', { bg: '#ff4d6d', fg: '#ffffff', px: 40, aspect: 1, track })
    sp.position.set(x, y, z); sp.visible = false; sp.userData.bangBase = y
    parent.add(sp); kitLabels.push(sp); bangs[id] = sp
    return sp
  }
  mkBang('fountain', 0, 4.1, 0, fountain)
  const updaters = []
  let snow = null
  if (xmas) {
    const xp = buildVillageProps(kit, { track }); vill.add(xp.group); updaters.push(xp.update)
    snow = createSnow({ track }); vill.add(snow.points)
  }
  // 붐힐마을 데코(2026-12): 겨울·크리스마스 마을과 함께 어우러지는 물풍선 조형물·아케이드 부스·관람차·깃발·물빛 조명
  const bhVill = buildBoomhillVillage(kit, { track }); vill.add(bhVill.group); updaters.push(bhVill.update)
  const FACE_YAW = { S: 0, E: Math.PI / 2, W: -Math.PI / 2, N: Math.PI }
  for (const b of BUILDINGS) {
    const nb = { ...b, name: { ko: tr(b.name, lang), en: b.name.en }, sub: { ko: tr(b.sub, lang), en: b.sub.en } }
    const g = buildBuilding(nb, kit)
    g.userData.buildingId = b.id
    g.position.set(b.cx, 0, b.cz)
    g.rotation.y = FACE_YAW[b.facing] || 0
    vill.add(g)
    if (xmas) { const xd = decorateBuilding(b.id, g, nb, kit, { track }); updaters.push(xd.update) }
    buildingGroups.push(g)
    if (g.userData.update) updaters.push(g.userData.update)
    // 건물 위 이름표: 어느 쪽에서 돌려 봐도 읽히고(빌보드), 늘 같은 크기로 보인다. 건물 정면 간판은 그대로 두고 이걸 더한다
    const lift = b.id === 'plane' ? 10.2 : b.id === 'arcade' ? b.h + 5.2 : b.id === 'collection' ? b.h + 5.6 : b.h + 4.9
    const lbl = makeLabelSprite(tr(b.name, lang), tr(b.sub, lang), { bg: BUILDING_LABEL[b.id]?.[0] || '#ffffff', fg: BUILDING_LABEL[b.id]?.[1] || '#2b2140', icon: b.icon, px: 52, aspect: 3.1, track })
    lbl.position.set(b.cx, lift, b.cz)
    lbl.userData.near = true
    if (b.id === 'collection') mkBang('collection', b.cx, lift + 2.4, b.cz, vill)
    vill.add(lbl); kitLabels.push(lbl)
  }

  // ---------- 나무(인스턴싱) · 꽃 · 구름 ----------
  const trunkG = track(new THREE.CylinderGeometry(0.16, 0.22, 1.5, 8))
  const leafG = track(new THREE.IcosahedronGeometry(1.0, 1))
  const trunks = new THREE.InstancedMesh(trunkG, mat(0x8a5a3a), TREES.length)
  const leaves = new THREE.InstancedMesh(leafG, mat(0x4fb36a), TREES.length * 2)
  trunks.castShadow = leaves.castShadow = true
  const m4 = new THREE.Matrix4()
  TREES.forEach(([x, z], i) => {
    m4.compose(new THREE.Vector3(x, 0.75, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); trunks.setMatrixAt(i, m4)
    const s1 = TREE_R * 2.2 + rnd() * 0.3
    m4.compose(new THREE.Vector3(x, 2.0, z), new THREE.Quaternion(), new THREE.Vector3(s1, s1, s1)); leaves.setMatrixAt(i * 2, m4)
    const s2 = s1 * 0.72
    m4.compose(new THREE.Vector3(x, 2.9, z), new THREE.Quaternion(), new THREE.Vector3(s2, s2, s2)); leaves.setMatrixAt(i * 2 + 1, m4)
  })
  vill.add(trunks, leaves)

  const FLOWERS = 150
  const flowerM = track(new THREE.MeshStandardMaterial({ roughness: 0.7 }))
  const flowers = new THREE.InstancedMesh(track(new THREE.SphereGeometry(0.13, 8, 6)), flowerM, FLOWERS)
  const palette = [0xff8fb1, 0xfff07a, 0xffffff, 0xb28bff, 0xff9d5c]
  const col = new THREE.Color()
  let placed = 0
  for (let tries = 0; tries < 1200 && placed < FLOWERS; tries++) {
    const x = (rnd() * 2 - 1) * (WORLD_HALF - 0.8), z = (rnd() * 2 - 1) * (WORLD_HALF - 0.8)
    if (blocked(x, z, 0.9)) continue
    if (Math.hypot(x, z) < PLAZA_R + 0.4) continue
    if (BUILDINGS.some((b) => Math.abs(x - b.cx) < b.w / 2 + 3.2 && Math.abs(z - b.cz) < b.d / 2 + 3.2)) continue
    m4.compose(new THREE.Vector3(x, 0.12, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1))
    flowers.setMatrixAt(placed, m4); col.setHex(palette[placed % palette.length]); flowers.setColorAt(placed, col); placed++
  }
  flowers.count = placed
  vill.add(flowers)

  const clouds = []
  const cloudM = mat(0xffffff, { roughness: 1, transparent: true, opacity: 0.92 })
  const cloudG = track(new THREE.SphereGeometry(1, 10, 8))
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Group()
    for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(cloudG, cloudM); s.scale.set(1.8 + rnd(), 0.9 + rnd() * 0.4, 1.2); s.position.set(k * 1.5 - 2, rnd() * 0.4, rnd() * 0.8); c.add(s) }
    const ang = (i / 6) * Math.PI * 2 + rnd() * 0.5, rad = 30 + rnd() * 8 // 마을 바깥을 천천히 도는 구름(카메라와 마을 사이를 가리지 않게)
    c.userData.ang = ang; c.userData.rad = rad
    c.position.set(Math.cos(ang) * rad, 5 + rnd() * 4, Math.sin(ang) * rad)
    vill.add(c); clouds.push(c)
  }

  // ---------- 마당 인형 (분수에서 소환한 인형이 통통 튀며 돌아다닌다) ----------
  const yard = createYard(vill, { getCount: getOwnedCount, track })
  yard.setIds(initialYard)

  // ---------- 내 캐릭터 ----------
  const player = new THREE.Group()
  const body = new THREE.Group()
  player.add(body)
  let disposeAvatar = null
  // 내 캐릭터를 (다시) 올린다. 만들기를 막 끝냈거나 옷장에서 옷을 바꾸고 돌아왔을 때도 같은 함수로 새로 고친다
  //  2026-12-03: 몸이 넥슨 공식 3D GLB 라서 읽어 오는 동안(수백 ms) 귀여운 대체 인물을 세워 두고, 도착하면 갈아 끼운다.
  let avTok = 0
  let avUpdate = null
  function fallbackBody() {
    const g = new THREE.Group()
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.46, 16, 14)), mat(0xfbe5d6)); head.position.y = 1.45
    const hair = new THREE.Mesh(track(new THREE.SphereGeometry(0.49, 16, 10, 0, Math.PI * 2, 0, Math.PI / 1.8)), mat(0x4a3224)); hair.position.y = 1.5
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.34, 0.4, 0.7, 14)), mat(0x5aa0ff)); torso.position.y = 0.85
    const legs = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.34, 0.5, 14)), mat(0x34406a)); legs.position.y = 0.3
    for (const m of [head, hair, torso, legs]) m.castShadow = true
    g.add(head, hair, torso, legs)
    return g
  }
  function mountAvatar() {
    const tok = ++avTok
    try { disposeAvatar && disposeAvatar() } catch {}
    disposeAvatar = null
    avUpdate = null
    for (const c of [...body.children]) body.remove(c)
    const placeholder = fallbackBody()
    body.add(placeholder)
    const st = getAvatarState && getAvatarState()
    if (!st) return
    Promise.resolve()
      .then(() => buildFromStateAsync(JSON.parse(JSON.stringify(st))))
      .then((built) => {
        if (tok !== avTok) { try { built.dispose() } catch {} ; return }
        const av = built.av && (built.av.isObject3D ? built.av : built.av.root)
        if (!av) return
        av.scale.set(1.4, 1.4, 1.4)
        av.traverse((n) => { if (n.isMesh) { n.castShadow = true } })
        body.remove(placeholder)
        body.add(av)
        disposeAvatar = built.dispose
        avUpdate = built.update || null
      })
      .catch((e) => console.warn('[village] avatar', e))
  }
  mountAvatar()
  // 2026-11-21: 머리 위에 내 닉네임 표시(다른 손님 이름표와 같은 빌보드 방식)
  const nameTag = makeLabelSprite('', '', { bg: '#fff6ea', fg: '#2b2140', px: 30, aspect: 2.6, track })
  nameTag.position.set(0, 2.25, 0); player.add(nameTag); kitLabels.push(nameTag)
  nameTag.userData.label.keep = true // 내 이름표는 버튼 뒤에 걸려도 숨기지 않는다(labels.js 의 겹침 처리)
  function refreshNameTag() {
    const st = getAvatarState && getAvatarState()
    const lang = getLang() === 'en' ? 'en' : 'ko'
    const name = (st && st.name) || NAME_DEFAULT[lang]
    nameTag.material.map.dispose?.()
    const fresh = makeLabelSprite(name, '', { bg: '#fff6ea', fg: '#2b2140', px: 30, aspect: 2.6, track })
    nameTag.material.map = fresh.material.map
    nameTag.material.needsUpdate = true
    nameTag.userData.label.aspect = fresh.userData.label.aspect
  }
  refreshNameTag()
  const shadowBlob = new THREE.Mesh(track(new THREE.CircleGeometry(0.62, 20)), track(new THREE.MeshBasicMaterial({ color: 0x1d1436, transparent: true, opacity: 0.25 })))
  shadowBlob.rotation.x = -Math.PI / 2; shadowBlob.position.y = 0.04
  player.add(shadowBlob)
  player.position.set(START.x, 0, START.z)
  player.rotation.y = START.yaw
  scene.add(player)

  // 목적지 표시(탭 이동)
  const marker = new THREE.Mesh(track(new THREE.RingGeometry(0.3, 0.42, 24)), track(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })))
  marker.rotation.x = -Math.PI / 2; marker.position.y = 0.08; marker.visible = false
  scene.add(marker)

  // 내 캐릭터 표시: 발밑 노란 링(늘) + 머리 위 [나] 화살표(안내 중일 때만). 처음 들어왔을 때 '어디에 있는지'가 한눈에 보이게
  const youRing = new THREE.Mesh(track(new THREE.RingGeometry(0.62, 0.8, 32)), track(new THREE.MeshBasicMaterial({ color: 0xffd23c, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })))
  youRing.rotation.x = -Math.PI / 2; youRing.position.y = 0.07
  player.add(youRing)
  const youArrow = makeLabelSprite('나', '', { bg: '#ffd23c', fg: '#2b2140', px: 38, aspect: 1.5, track })
  youArrow.position.set(0, 2.85, 0); youArrow.visible = false
  player.add(youArrow); kitLabels.push(youArrow)
  if (youArrow.userData && youArrow.userData.label) youArrow.userData.label.keep = true
  // 목적지 안내 불빛: 바닥 링 + 위로 솟는 빛기둥 + 통통 튀는 화살표. 튜토리얼이 '여기로 가세요'를 가리킬 때 쓴다
  const beacon = new THREE.Group()
  const bRing = new THREE.Mesh(track(new THREE.RingGeometry(0.9, 1.15, 40)), track(new THREE.MeshBasicMaterial({ color: 0x45e08a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })))
  bRing.rotation.x = -Math.PI / 2; bRing.position.y = 0.09
  const bBeam = new THREE.Mesh(track(new THREE.CylinderGeometry(0.75, 0.75, 4.2, 24, 1, true)), track(new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })))
  bBeam.position.y = 2.1
  const bArrow = new THREE.Mesh(track(new THREE.ConeGeometry(0.5, 0.9, 4)), track(new THREE.MeshBasicMaterial({ color: 0x45e08a })))
  bArrow.rotation.x = Math.PI // 아래를 가리킨다
  bArrow.position.y = 4.9
  beacon.add(bRing, bBeam, bArrow); beacon.visible = false
  scene.add(beacon)
  let beaconId = null
  function beaconPos(id) {
    if (area === 'village') {
      if (id === 'fountain') return { x: FOUNTAIN_SPOT.x, z: FOUNTAIN_SPOT.z }
      const b = BUILDINGS.find((q) => q.id === id)
      return b ? doorFront(b) : null
    }
    const sp = spotsOf(area).find((q) => q.id === id)
    return sp ? { x: sp.x, z: sp.z } : null
  }
  function refreshBeacon() {
    const p = beaconId && beaconPos(beaconId)
    beacon.visible = !!p
    if (p) beacon.position.set(p.x, 0, p.z)
  }

  // ---------- 집 안 (내 집으로 들어가면 마을 대신 보인다) ----------
  const room = buildHouseInterior(kit)
  room.visible = false
  scene.add(room)
  if (xmas) { const hx = buildHouseXmas(kit, { hx: HOUSE.half.x, hz: HOUSE.half.z, track }); room.add(hx.group); (room.userData.updaters ||= []).push(hx.update) }
  // 집 안 붐힐마을 데코: 물풍선·아케이드 배너·포스터·물방울 (계절과 무관하게 늘 켠다)
  { const bhRoom = buildBoomhillHouse(kit, { hx: HOUSE.half.x, hz: HOUSE.half.z, track }); room.add(bhRoom.group); (room.userData.updaters ||= []).push(bhRoom.update) }
  const roomSpots = room.children.filter((c) => c.userData.spotId)
  const colRoom = createCollectionRoom(kit, { track, getLang })
  scene.add(colRoom.group)
  let area = 'village'
  let roomFrom = 'home' // 지금 있는 방이 어느 건물 안인지(나갈 때 그 건물 문 앞으로)
  let introZoomed = false // 2026-11-21: 첫 로그인 집 화면은 확대 상태로 시작, 조이스틱을 움직이면 전체 화면으로 줌아웃
  let slowZoomT = 0 // >0 인 동안은 dist 보간을 천천히(부드럽게) — 첫 줌아웃 연출용
  // 장소별 기본 카메라 거리. 가로 화면(폭>높이)은 위아래가 짧아 방·마을이 작게 보이므로 가까이 둔다
  const landscape = () => viewW / Math.max(1, viewH) > 1.1
  const baseDist = (a) => ({ house: 6.5, village: 20, collection: 24 }[a] || 30) * (landscape() ? 0.72 : 1) // 2026-11-22: 집 카메라 각도를 눕히면서(1.05->0.45) 거리도 재조정(13->6.5, door 안 가려짐 유지). 마을 기본 줌도 사용자가 보낸 사진 수준으로(30->20)
  const SKY = new THREE.Color(xmas ? 0xaec6e6 : 0xbfe6ff), INDOOR = new THREE.Color(0xffe3c8)
  function setArea(a) {
    area = a
    introZoomed = false // 다시 들어올 때는 보통 거리로(첫 로그인 전용 확대 효과)
    slowZoomT = 0
    vill.visible = a === 'village'
    room.visible = a === 'house'
    colRoom.group.visible = a === 'collection'
    const indoor = a !== 'village'
    scene.background = indoor ? INDOOR : SKY
    scene.fog = indoor ? null : new THREE.Fog(xmas ? 0xaec6e6 : 0xbfe6ff, 38, 90)
    sun.intensity = indoor ? 0.75 : 2.4 // 2026-11-21: 집·실내가 너무 밝다는 피드백으로 낮춤(기존 1.1)
    hemi.intensity = indoor ? 0.7 : 1.05
    // 실내: 위 조명만 있으면 턱·코 아래가 어둡게 그늘져 무섭다 → 아래쪽 반사광을 따뜻하고 밝게, 햇빛은 카메라 쪽 낮은 각도에서 비춘다
    hemi.groundColor.setHex(indoor ? 0xffe3cc : 0x9cc99a)
    if (indoor) sun.position.set(0, 9, 16); else sun.position.set(-12, 22, 10)
    if (a === 'house') { tDist = baseDist('house'); tPitch = 0.45; tYaw = 0; yaw = 0; pitch = 0.45 } else if (a === 'collection') { tDist = baseDist('collection'); tPitch = 1.1; tYaw = 0; yaw = 0; pitch = 1.1; dist = tDist } else { tDist = baseDist('village'); tPitch = 0.98 } // 방 전체가 좌우 버튼 사이에 들어오게 멀리서. 2026-11-22: 집 첫 시점은 정면(얼굴)이 보이게 각도를 눕힘(1.05->0.45, 정수리만 보이던 문제)
    player.visible = true
    target = null; path = []; marker.visible = false; pendingEnter = null
    nearId = null; doorArmed = false
    applyShift(); refreshBeacon()
    try { renderer.compile(scene, camera) } catch {} // 새 장소의 셰이더를 로딩 화면이 덮은 동안 미리 만들어 첫 장면에서 끊기지 않게
  }

  // ---------- 입력 ----------
  const joy = { x: 0, y: 0 }
  const keys = new Set()
  const onKey = (e, down) => {
    const k = e.key.toLowerCase()
    const map = { w: 'u', arrowup: 'u', s: 'd', arrowdown: 'd', a: 'l', arrowleft: 'l', d: 'r', arrowright: 'r' }
    if (!map[k]) return
    down ? keys.add(map[k]) : keys.delete(map[k])
    target = null; path = []; marker.visible = false; pendingEnter = null
  }
  const kd = (e) => onKey(e, true), ku = (e) => onKey(e, false)
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku)

  let yaw = 0, pitch = 0.98, dist = 44
  let tYaw = 0, tPitch = 0.98, tDist = 27 // 처음엔 멀리서 시작해 가까이 내려온다
  let target = null // 탭 이동 목적지(마지막 점, 표시용)
  let path = [] // 목적지까지 돌아가는 길(길 찾기 결과)
  function setDest(x, z) {
    const p = findPath(player.position.x, player.position.z, x, z, { area })
    if (!p.length) { target = null; path = []; marker.visible = false; return false }
    path = p
    target = p[p.length - 1]
    marker.position.set(target.x, 0.08, target.z); marker.visible = true
    return true
  }
  let pendingEnter = null // 도착하면 들어갈 건물
  const pointers = new Map()
  let dragMoved = 0, downAt = null, pinch0 = 0
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const el = renderer.domElement

  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  function pick(clientX, clientY) {
    const r = el.getBoundingClientRect()
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    if (area === 'village') { const yid = yard.pick(ndc, camera); if (yid) return { doll: yid } }
    if (area !== 'village') {
      const hit = ray.intersectObjects(area === 'collection' ? colRoom.spotObjects() : roomSpots, true)[0]
      if (hit) { let o = hit.object; while (o && !o.userData.spotId) o = o.parent; if (o) return { spot: spotsOf(area).find((sp) => sp.id === o.userData.spotId) } }
    } else {
      const hit = ray.intersectObjects(buildingGroups, true)[0]
      if (hit) { let o = hit.object; while (o && !o.userData.buildingId) o = o.parent; if (o) return { building: BUILDINGS.find((b) => b.id === o.userData.buildingId) || { id: o.userData.buildingId } } }
    }
    const gp = new THREE.Vector3()
    if (ray.ray.intersectPlane(groundPlane, gp)) return { point: gp }
    return null
  }
  const onDown = (e) => {
    el.setPointerCapture?.(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) { dragMoved = 0; downAt = { x: e.clientX, y: e.clientY, t: performance.now() } }
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y) }
  }
  const onMove = (e) => {
    const p = pointers.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p.x, dy = e.clientY - p.y
    p.x = e.clientX; p.y = e.clientY
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinch0) tDist = Math.max(area === 'house' ? 7 : 9, Math.min(area === 'village' ? 44 : area === 'collection' ? 42 : 40, tDist * (pinch0 / d)))
      pinch0 = d; dragMoved = 99
      return
    }
    dragMoved += Math.abs(dx) + Math.abs(dy)
    if (dragMoved > 8) { tYaw -= dx * 0.008; tPitch = Math.max(0.35, Math.min(1.25, tPitch + dy * 0.005)) }
  }
  const onUp = (e) => {
    const had = pointers.delete(e.pointerId)
    if (!had) return
    if (fly) { pointers.clear(); return }
    if (pointers.size === 0 && downAt && dragMoved <= 8 && performance.now() - downAt.t < 450) {
      const hit = pick(e.clientX, e.clientY)
      if (hit?.doll) yard.poke(hit.doll)
      else if (hit?.building) goTo(hit.building.id)
      else if (hit?.spot) goSpot(hit.spot.id)
      else if (hit?.point) { pendingEnter = null; const H = area === 'house' ? HOUSE.half : area === 'collection' ? COLLECTION.half : { x: WORLD_HALF, z: WORLD_HALF, zMax: WORLD_ZMAX }; setDest(Math.max(-H.x, Math.min(H.x, hit.point.x)), Math.max(-H.z, Math.min(H.zMax ?? H.z, hit.point.z))) }
    }
    downAt = null
  }
  const onWheel = (e) => { e.preventDefault(); tDist = Math.max(area === 'house' ? 7 : 9, Math.min(area === 'village' ? 44 : area === 'collection' ? 42 : 40, tDist + e.deltaY * 0.012)) }
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove)
  el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp)
  el.addEventListener('wheel', onWheel, { passive: false })

  // ---------- 프레임 ----------
  let nearId = null
  let stuckT = 0
  let walkClock = 0
  let faceYaw = START.yaw
  const clock = new THREE.Clock()
  let paused = false
  let lastFire = 0
  let doorArmed = false
  // ---- 비행기 이륙 연출: [출발]을 누르면 탑승(캐릭터 사라짐) → 활주로를 달려(화면 먼 쪽으로) 가속 → 기수를 들고 떠오른다. 카메라는 비행기를 따라간다 ----
  const planeG = buildingGroups.find((g) => g.userData.buildingId === 'plane') || null
  const aircraft = planeG?.userData.aircraft || null
  const planeBase = aircraft ? { x: aircraft.position.x, y: aircraft.position.y, z: aircraft.position.z, rz: aircraft.rotation.z } : null
  const flyWorld = new THREE.Vector3()
  let fly = null
  const TAKEOFF_ACC = 9, TAKEOFF_ROLL = 2.5, TAKEOFF_MS = 3.7
  function takeoff(done) {
    if (!aircraft || fly || area !== 'village') return false
    fly = { t: 0, done, fired: false }
    player.visible = false; marker.visible = false; target = null; path = []; pendingEnter = null
    if (nearId) { nearId = null; onNearDoor(null) }
    tYaw = 0.75; tPitch = 0.55; tDist = 30
    return true
  }
  function resetTakeoff() {
    if (!aircraft || !fly) return
    fly = null
    aircraft.position.set(planeBase.x, planeBase.y, planeBase.z); aircraft.rotation.z = planeBase.rz
    player.visible = true; tYaw = 0; tPitch = 0.98; tDist = 30
  }

  function frame() {
    if (dead) return
    raf = requestAnimationFrame(frame)
    step(Math.min(0.05, clock.getDelta()), clock.elapsedTime)
  }
  // 한 프레임 진행(그리기 포함). rAF 가 멈춘 숨은 탭·시험에서도 tick() 으로 직접 돌릴 수 있게 분리
  let simT = 0
  function step(dt, t = (simT += dt)) {
    if (dead) return
    if (fly) {
      fly.t += dt
      const T = fly.t, R = TAKEOFF_ROLL
      const run = T <= R ? 0.5 * TAKEOFF_ACC * T * T : 0.5 * TAKEOFF_ACC * R * R + TAKEOFF_ACC * R * (T - R) + 1.5 * (T - R) ** 2
      const lift = T > 2.4 ? 5 * (T - 2.4) ** 2 : 0
      aircraft.position.set(planeBase.x + run, planeBase.y + lift, planeBase.z) // 기체만 로컬 코(+x) 방향으로 활주; 활주로는 고정
      aircraft.rotation.z = T > 2.1 ? Math.min(0.5, (T - 2.1) * 0.6) : planeBase.rz // 기수 들기
      if (T * 1000 >= TAKEOFF_MS * 1000 && !fly.fired) { fly.fired = true; fly.done && fly.done() }
    }
    if (!paused && !fly) {
      // 입력 → 이동 벡터(카메라 기준)
      let ix = joy.x, iy = joy.y
      if (keys.has('l')) ix -= 1; if (keys.has('r')) ix += 1; if (keys.has('u')) iy -= 1; if (keys.has('d')) iy += 1
      let mx = 0, mz = 0
      const mag = Math.min(1, Math.hypot(ix, iy))
      if (mag > 0.08) {
        if (introZoomed) { introZoomed = false; tDist = Math.max(32, baseDist('house') * 1.5); tPitch = 1.0; slowZoomT = 1.4 } // 조이스틱을 움직이면 전체 화면으로 부드럽게(1.4초) 줌아웃 — 방 전체가 보이게 각도도 같이 세움(0.45->1.0)
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw)
        mx = fx * -iy + rx * ix; mz = fz * -iy + rz * ix
        const l = Math.hypot(mx, mz) || 1
        mx = (mx / l) * mag; mz = (mz / l) * mag
        target = null; path = []; marker.visible = false; pendingEnter = null
      } else if (path.length) {
        const wp = path[0]
        const dx = wp.x - player.position.x, dz = wp.z - player.position.z
        const d = Math.hypot(dx, dz)
        if (d > 0.1) tYaw = Math.atan2(dx, dz) // 2026-11-21: [이동]으로 목적지를 고르면 카메라도 그 방향으로 자연스럽게 돌아간다
        if (d < (path.length > 1 ? 0.35 : 0.22)) {
          path.shift()
          if (!path.length) {
            target = null; marker.visible = false
            if (pendingEnter) { const pe = pendingEnter; pendingEnter = null; fire(pe) }
          }
        } else { const k = Math.min(1, d / (SPEED * dt + 1e-6)); mx = (dx / d) * k; mz = (dz / d) * k } // 한 프레임에 목표점을 넘어서지 않게(빨라진 속도 + 낮은 fps 에서 왔다갔다 방지)
      }
      if (mx || mz) {
        const r = resolveMove(player.position.x, player.position.z, mx * SPEED * dt, mz * SPEED * dt, PLAYER_R, area)
        const moved = Math.hypot(r.x - player.position.x, r.z - player.position.z)
        // 막혀서 한참 못 가면 포기(0.6초)
        if (path.length) { stuckT = moved < SPEED * dt * 0.5 ? stuckT + dt : 0; if (stuckT > 0.6) { target = null; path = []; marker.visible = false; pendingEnter = null; stuckT = 0 } } else stuckT = 0
        player.position.x = r.x; player.position.z = r.z
        let da = Math.atan2(mx, mz) - faceYaw
        da = ((da + Math.PI * 3) % (Math.PI * 2)) - Math.PI
        faceYaw += da * Math.min(1, dt * 14)
        walkClock += dt * 17
        body.position.y = Math.abs(Math.sin(walkClock)) * 0.14
        body.rotation.z = Math.sin(walkClock) * 0.05
      } else { body.position.y *= 0.8; body.rotation.z *= 0.8 }
      if (avUpdate) avUpdate(dt, !!(mx || mz)) // GLB 걷기·서기 애니메이션
      player.rotation.y = faceYaw
    }
    // 문 감지
    const d = area !== 'village' ? spotAt(player.position.x, player.position.z, area) : doorAt(player.position.x, player.position.z) || fountainAt(player.position.x, player.position.z)
    const id = d ? `${area}:${d.id}` : null
    if (fly) { if (nearId) { nearId = null; onNearDoor(null) } } else if (id !== nearId) { nearId = id; onNearDoor(d) }
    // 출입구(건물 문·집 문·컬렉션 룸 출구)에 다가서면 바로 들어가고 나간다. 방금 나온 문 앞에서 다시 들어가지 않게, 문 범위 밖을 한 번 밟은 뒤부터 켜진다
    if (fly) { /* 이륙 중: 문 자동 입장 없음 */ } else if (!d) doorArmed = true
    else if (doorArmed && d.id !== 'plane' && (d.route === 'house' || d.route === 'collection' || d.route === 'exit' || (area === 'village' && d.route !== 'summon'))) { doorArmed = false; if (performance.now() - lastFire > 600) { lastFire = performance.now(); target = null; path = []; marker.visible = false; pendingEnter = null; onEnter(d) } }
    // 카메라
    yaw += (tYaw - yaw) * Math.min(1, dt * 8); pitch += (tPitch - pitch) * Math.min(1, dt * 8)
    if (slowZoomT > 0) { slowZoomT -= dt; dist += (tDist - dist) * Math.min(1, dt * 2.2) } // 첫 줌아웃은 1.4초간 천천히
    else dist += (tDist - dist) * Math.min(1, dt * 8)
    if (fly && aircraft) aircraft.getWorldPosition(flyWorld)
    const cx = fly ? flyWorld.x : player.position.x, cz = fly ? flyWorld.z : player.position.z
    const fx = area === 'house' ? cx * 0.35 : cx, fz = area === 'house' ? cz * 0.35 + 0.3 : cz // 집 안은 방 전체가 보이게 카메라가 덜 따라간다 (컬렉션 룸은 길어서 끝까지 따라간다)
    camera.position.set(fx + Math.sin(yaw) * Math.cos(pitch) * dist, 1.2 + Math.sin(pitch) * dist, fz + Math.cos(yaw) * Math.cos(pitch) * dist)
    camera.lookAt(fx, fly ? flyWorld.y + 2.5 : 1.0, fz)
    // 장식 애니메이션
    water.scale.setScalar(1 + Math.sin(t * 2) * 0.015)
    spray.position.y = 1.75 + Math.sin(t * 3) * 0.08
    fHint.position.y = 3.0 + Math.abs(Math.sin(t * 2.4)) * 0.35
    marker.scale.setScalar(1 + Math.sin(t * 6) * 0.12)
    if (area === 'village') {
      for (const u of updaters) u(t)
      if (snow) snow.update(dt, t, player.position.x, player.position.z)
      const pu = yard.update(t, dt, player.position, camera)
      spray.scale.setScalar(1 + pu * 0.9); water.scale.setScalar(1 + pu * 0.06)
    }
    else if (area === 'house') for (const u of room.userData.updaters || []) u(t)
    else colRoom.update(t)
    for (const c of clouds) { c.userData.ang += dt * 0.02; c.position.x = Math.cos(c.userData.ang) * c.userData.rad; c.position.z = Math.sin(c.userData.ang) * c.userData.rad }
    // 가까이 가면 나타나는 이름표(건물·분수): 10m 안 100% → 17m 밖 0%
    if (area === 'village') for (const sp of kitLabels) {
      if (!sp.userData.near) continue
      sp.getWorldPosition(_lp)
      const dd = Math.hypot(_lp.x - player.position.x, _lp.z - player.position.z)
      const a = Math.max(0, Math.min(1, (17 - dd) / 7))
      sp.material.opacity = a; sp.visible = a > 0.03
    }
    for (const id in bangs) { const b = bangs[id]; if (b.userData.on) b.position.y = b.userData.bangBase + Math.abs(Math.sin(t * 5)) * 0.4 }
    if (beacon.visible) { const k2 = 1 + Math.sin(t * 4) * 0.12; bRing.scale.set(k2, k2, k2); bArrow.position.y = 4.4 + Math.abs(Math.sin(t * 4)) * 0.7; bBeam.material.opacity = 0.2 + Math.abs(Math.sin(t * 2)) * 0.15 }
    youRing.scale.setScalar(1 + Math.sin(t * 4) * 0.06)
    if (youArrow.visible) youArrow.position.y = 2.85 + Math.abs(Math.sin(t * 5)) * 0.3
    const avoid = hudRects()
    scaleLabels(kitLabels, camera, viewH, avoid, viewW)
    if (area === 'village') scaleLabels(yard.labels, camera, viewH, avoid, viewW)
    if (area === 'collection') scaleLabels(colRoom.labels, camera, viewH, avoid, viewW)
    renderer.render(scene, camera)
  }

  // 건물 문 앞까지 걸어가서 들어간다 (오른쪽 건물 칩·건물 탭 공통)
  function goTo(id) {
    if (id === 'fountain' && area === 'village') { pendingEnter = { kind: 'building', id }; if (!setDest(FOUNTAIN_SPOT.x, FOUNTAIN_SPOT.z)) pendingEnter = null; return }
    const b = BUILDINGS.find((x) => x.id === id)
    if (!b || area !== 'village') return
    const f = doorFront(b)
    pendingEnter = { kind: 'building', id }
    if (!setDest(f.x, f.z)) pendingEnter = null
  }
  // 집 안 상호작용 지점(문·옷장·장난감) 앞까지 걸어가서 쓴다
  function goSpot(id) {
    const sp = spotsOf(area).find((x) => x.id === id)
    if (!sp || area === 'village') return
    pendingEnter = { kind: 'spot', id }
    if (!setDest(sp.x, sp.z)) pendingEnter = null
  }

  function fire(pe) {
    if (performance.now() - lastFire < 600) return // 더블탭으로 두 번 들어가지 않게
    lastFire = performance.now()
    const o = pe.kind === 'spot' ? spotsOf(area).find((x) => x.id === pe.id) : (BUILDINGS.find((x) => x.id === pe.id) || (pe.id === 'fountain' ? FOUNTAIN_SPOT : null))
    if (o) onEnter(o)
  }

  // 집 안을 화면 위쪽으로 밀어 올린다(houseShift = 화면 높이 비율): 홈과 같은 자리의 버튼 열이 옷장·집게 기계를 가리지 않게
  let viewW = 0, viewH = 0
  // 화면 가장자리 버튼·조이스틱·미니맵의 사각형(캔버스 기준) — 0.4초마다 다시 잰다. 월드 이름표가 이 위에 겹치면 숨긴다(labels.js)
  let _hud = [], _hudT = 0
  function hudRects() {
    const now = performance.now()
    if (now - _hudT < 400) return _hud
    _hudT = now
    try {
      const cr = container.getBoundingClientRect(), root = container.closest('.vl-pg') || container.parentElement || document
      _hud = [...root.querySelectorAll('button, .vl-joy, .vl-minimap')].filter((e) => !container.contains(e)).map((e) => {
        const r = e.getBoundingClientRect(); const cs = getComputedStyle(e)
        if (r.width < 6 || r.height < 6 || cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return null
        return { l: r.left - cr.left - 2, t: r.top - cr.top - 2, r: r.right - cr.left + 2, b: r.bottom - cr.top + 2 }
      }).filter(Boolean)
    } catch { _hud = [] }
    return _hud
  }
  let wasLand = false
  function applyShift() {
    if (area === 'house' && houseShift && viewW) camera.setViewOffset(viewW, viewH, 0, Math.round(viewH * houseShift), viewW, viewH)
    else camera.clearViewOffset()
    camera.updateProjectionMatrix()
  }
  function resize() {
    const w = container.clientWidth || window.innerWidth, h = container.clientHeight || window.innerHeight
    renderer.setSize(w, h, false)
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'
    camera.aspect = w / h
    camera.fov = w / h < 0.75 ? 52 : 40 // 세로 화면은 좌우가 좁아 시야를 넓힌다
    viewW = w; viewH = h
    const land = w / h > 1.1
    if (land !== wasLand) { wasLand = land; tDist = baseDist(area) } // 가로↔세로가 바뀌면 그 화면에 맞는 거리로
    applyShift()
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
  ro?.observe(container)
  window.addEventListener('resize', resize)
  resize()
  if (startIn === 'house') { setArea('house'); player.position.set(HOUSE.spawn.x, 0, HOUSE.spawn.z); faceYaw = HOUSE.spawn.yaw; player.rotation.y = faceYaw; dist = tDist; yaw = 0; introZoomed = true } // 첫 로그인: 확대 상태로 시작(dist=tDist, 줌 애니메이션 없음), 움직이면 줌아웃
  frame()

  return {
    renderer,
    setJoystick(x, y) { joy.x = x; joy.y = y },
    enterNear() { // [들어가기] 버튼: 지금 가까운 문·옷장·장난감
      if (!nearId) return
      const { area: ar, id } = splitNearId(nearId)
      fire({ kind: ar === 'village' ? 'building' : 'spot', id })
    },
    enter(id) { fire({ kind: 'building', id }) },
    goTo,
    goSpot,
    getArea: () => area,
    // 느낌표 켜고 끄기('fountain' | 'collection')
    setBang(id, on) { const b = bangs[id]; if (!b) return; b.userData.on = !!on; b.visible = !!on; if (!on) b.position.y = b.userData.bangBase },
    // 튜토리얼 도우미: 내 캐릭터 머리 위 [나] 화살표 · 목적지 불빛(id 또는 null)
    showYou(on) { youArrow.visible = !!on },
    // 2026-11-23: 가이드가 옷장·문 같은 방 안 물건을 가리킬 때(조이스틱을 아직 안 움직였어도) 확대 상태면 방 전체가 보이게 줌아웃 —
    // 안내 문구는 옷장·출구를 말하는데 화면엔 캐릭터만 있어 "어디?" 하던 문제
    setBeacon(id) { beaconId = id || null; refreshBeacon(); if (id && introZoomed) { introZoomed = false; tDist = Math.max(32, baseDist('house') * 1.5); tPitch = 1.0; slowZoomT = 1.4 } },
    // 미니맵용: 내 위치·방향
    getMapState: () => ({ area, x: player.position.x, z: player.position.z, yaw: faceYaw }),
    // 내 집 안으로 / 밖으로(문 앞 마을에 서서 집을 등짐). 화면(village.js)이 페이드와 함께 부른다
    enterHouse() { roomFrom = 'home'; setArea('house'); player.position.set(HOUSE.spawn.x, 0, HOUSE.spawn.z); faceYaw = HOUSE.spawn.yaw; player.rotation.y = faceYaw },
    // 컬렉션 룸: 지금 모은 인형(view)대로 전시대를 새로 짓고 입구에서 시작한다. 도감에서 돌아왔을 때도 같은 함수로 새로 고친다(refreshCollection)
    enterCollection() {
      roomFrom = 'collection'
      const cv = getCollectionView()
      layoutCollection(cv.view.map((d) => ({ id: d.id, name: d.name })))
      colRoom.build(cv.view, { anyClaim: cv.anyClaim, spaceOpen: cv.spaceOpen })
      setArea('collection'); player.position.set(COLLECTION.spawn.x, 0, COLLECTION.spawn.z); faceYaw = COLLECTION.spawn.yaw; player.rotation.y = faceYaw
    },
    yard,
    takeoff,
    resetTakeoff,
    refreshAvatar: () => { mountAvatar(); refreshNameTag() },
    refreshCollection() { if (area !== 'collection') return; const cv = getCollectionView(); colRoom.build(cv.view, { anyClaim: cv.anyClaim, spaceOpen: cv.spaceOpen }) },
    exitRoom() {
      const b = buildingById(roomFrom); const f = doorFront(b)
      setArea('village'); player.position.set(f.x, 0, f.z)
      faceYaw = Math.atan2(f.x - b.door.x, f.z - b.door.z); player.rotation.y = faceYaw; yaw = tYaw = 0
    },
    exitHouse() { this.exitRoom() },
    // 다른 화면이 위에 덮이면 그리기를 멈춘다(배터리·GPU). 돌아오면 이어서
    setActive(on) {
      if (dead || on === !!raf) return
      if (on) { clock.getDelta(); frame() } else { cancelAnimationFrame(raf); raf = 0 }
    },
    setPaused(p) { paused = p; if (p) { joy.x = 0; joy.y = 0 } },
    teleport(x, z) { player.position.x = x; player.position.z = z; target = null; path = []; marker.visible = false },
    _dbg: () => ({ scene, camera }), // 시험용(?v3debug 일 때만 window.__v3 로 노출됨)
    setCam(y, d, p) { if (y != null) tYaw = y; if (d != null) tDist = d; if (p != null) tPitch = p }, // 시험용: 카메라 방향·거리·기울기
    getDims: () => ({ area, WORLD_HALF }),
    getPlayer: () => ({ x: player.position.x, z: player.position.z }),
    nearDoorId: () => (nearId ? splitNearId(nearId).id : null),
    tick(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) step(dt) }, // 시험용: rAF 없이 n 프레임 진행
    camera,
    get labelCount() { return kitLabels.length + colRoom.labels.length + yard.labels.length },
    destroy() {
      dead = true
      cancelAnimationFrame(raf)
      ro?.disconnect()
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku)
      el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('wheel', onWheel)
      try { disposeAvatar && disposeAvatar() } catch {}
      for (const o of disposables) o.dispose?.()
      colRoom.dispose(); yard.dispose()
      trunks.dispose(); leaves.dispose(); flowers.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
