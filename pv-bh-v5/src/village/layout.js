// 마을 배치 데이터 + 이동 충돌 판정 (순수 함수 — THREE·DOM 없이 단위 테스트한다)
// 좌표: x 오른쪽(+), z 아래쪽(+, 남쪽), 단위 m. 지면은 중심 (0,0), 반폭 WORLD_HALF.
// 두 구역: 'village'(바깥 마을) · 'house'(내 집 안). 충돌·이동 함수는 area 로 고른다.
import { XMAS_PROPS, XMAS_HOUSE } from './theme.js?v=23'
export const WORLD_HALF = 24 // 2026-11-21: 마을을 더 넓게(기존 18)
export const WORLD_ZMAX = 68 // 남쪽(+z)은 68m 까지 — 집·상점 아래 넓은 공터(건물보다 큰 비행기와 활주로)
export const PLAYER_R = 0.45
export const START = { x: 0, z: 13.5, yaw: Math.PI } // 마을에서 집 밖으로 나오지 않고 바로 시작할 때(하니스 등)
export const DOOR_RANGE = 1.9 // 문 중심에서 이 거리 안이면 [들어가기]가 뜬다

// route: 입장 시 열 화면 이름(앱 nav). 'studio' 는 신규 전시 공방, 'house' 는 내 집 안으로 들어간다(마을 장면 전환).
// 건물은 앞면이 +z(남쪽) 기준으로 만들고 facing 에 따라 돌린다. 옆 건물은 정사각형이라 돌려도 발자국이 같다.
const mk = (o) => {
  const door = o.facing === 'E' ? { x: o.cx + o.w / 2, z: o.cz } : o.facing === 'W' ? { x: o.cx - o.w / 2, z: o.cz } : o.facing === 'N' ? { x: o.cx, z: o.cz - o.d / 2 } : { x: o.cx, z: o.cz + o.d / 2 }
  if (o.doorDx) door.x += o.doorDx // 문이 건물 가운데가 아닌 경우(비행기 문은 코 쪽)
  if (o.doorDz) door.z += o.doorDz
  return { ...o, door }
}
export const BUILDINGS = [
  mk({ id: 'arcade', chip: { ko: '인형뽑기', en: 'Arcade' }, route: 'stagemap', icon: '🎮', name: { ko: '인형뽑기방', en: 'Claw Arcade' }, sub: { ko: '게임 시작', en: 'Play' }, cx: 0, cz: -14, w: 11, d: 7.5, h: 5, wall: 0xff7eb6, roof: 0x8e2f9c, facing: 'S' }),
  mk({ id: 'collection', chip: { ko: '컬렉션', en: 'Collection' }, route: 'collection', icon: '📚', name: { ko: '컬렉션 룸', en: 'Collection Room' }, sub: { ko: '수집한 인형 전시', en: 'Your dolls on display' }, cx: -14, cz: -4, w: 7.5, d: 7.5, h: 4.2, wall: 0x9fd4ff, roof: 0x2f6fb0, facing: 'E' }),
  mk({ id: 'atelier', chip: { ko: '전시공방', en: 'Atelier' }, route: 'studio', icon: '🧱', name: { ko: '전시 공방', en: 'Display Atelier' }, sub: { ko: '인형을 쌓고 전시', en: 'Build & display' }, cx: 14, cz: -4, w: 7.5, d: 7.5, h: 4.2, wall: 0xffc65c, roof: 0xb86a14, facing: 'W' }),
  mk({ id: 'home', chip: { ko: '내 집', en: 'Home' }, route: 'house', icon: '🏠', name: { ko: '내 집', en: 'My House' }, sub: { ko: '옷·집게', en: 'Outfit & claw' }, cx: -14, cz: 8, w: 6.5, d: 6.5, h: 3.6, wall: 0xc5f2d2, roof: 0xd6603a, facing: 'E' }),
  mk({ id: 'plane', chip: { ko: '비밀의 섬', en: 'Secret Isle' }, route: 'supporterisle', icon: '✈️', name: { ko: '비밀의 섬', en: 'Secret Isle' }, sub: { ko: '전용기 타고 출발', en: 'Fly there' }, cta: { ko: '✈️ 비밀의 섬으로 출발!', en: '✈️ Fly to Secret Isle!' }, cx: 0, cz: 28, w: 3.4, d: 22, h: 7, wall: 0xffffff, roof: 0xffd166, facing: 'W', doorDz: 6.4 }), // 코와 활주로가 남쪽(+z, 화면 가까운 쪽)을 향한다
  mk({ id: 'shop', chip: { ko: '상점', en: 'Shop' }, route: 'shop', icon: '🛍️', name: { ko: '상점', en: 'Shop' }, sub: { ko: '코인·꾸미기', en: 'Coins & items' }, cx: 14, cz: 8, w: 6.5, d: 6.5, h: 3.6, wall: 0xffb38a, roof: 0x7a4bd1, facing: 'W' }),
]

// 건물 말고 막아야 하는 것: 분수(원), 나무(원). 장식 나무는 village3d 가 같은 목록으로 그린다.
export const FOUNTAIN = { x: 0, z: 0, r: 2.0 }
export const PLAZA_R = 6.2
export const TREES = [
  [-17, -16], [17, -16], [-17, 15], [17, 15], [-16, 30], [16, 30], [-13, 44], [13, 44], [-8, -5], [8, -5], [-16.5, 1.8], [16.5, 1.8],
  [-4.2, 8], [4.2, 8], [-11.5, 15.5], [11.5, 15.5], [-9.5, -12], [9.5, -12], [-8, 12.5], [8, 12.5], [-16.5, -9.5], [16.5, -9.5],
  // 2026-11-21: 마을이 넓어진 만큼(WORLD_HALF 18->24) 바깥 테두리에 나무를 더 심어 빈 공터로 보이지 않게
  [-23, -16], [23, -16], [-23, 15], [23, 15], [-22, 30], [22, 30], [-21, 2], [21, 2], [-22, -22], [22, -22], [-21, 50], [21, 50],
]
export const TREE_R = 0.6

// ---------- 내 집 안 ----------
export const HOUSE = {
  half: { x: 8.3, z: 7.0 }, // 2026-11-21: 집을 더 넓게(기존 6.4x5.4, 약 1.3배) — 방 반폭(벽 안쪽)
  spawn: { x: 0, z: -0.5, yaw: 0 }, // 처음 시작하는 자리: 러그 위, 문(앞, +z)을 보고 선다
  // 가구 충돌 상자 (x0,x1,z0,z1): 전부 벽에 붙어 있다. 침대(뒤·왼쪽) · 책상(뒤·오른쪽) · 책장(왼쪽) · 집게 보관함(왼쪽 앞) · 옷장(오른쪽)
  boxes: [
    { id: 'bed', x0: -8.3, x1: -5.8, z0: -7.0, z1: -3.8 },
    { id: 'desk', x0: 1.7, x1: 4.3, z0: -7.0, z1: -5.5 },
    { id: 'wardrobe', x0: 7.3, x1: 8.3, z0: -2.4, z1: 0.0 },
    { id: 'shelf', x0: -8.3, x1: -7.6, z0: -1.7, z1: 0.2 },
    { id: 'clawbox', x0: -8.3, x1: -7.2, z0: 1.7, z1: 3.5 },
  ],
  circles: [{ id: 'plant', x: 7.2, z: 5.2, r: 0.5 }, { id: 'plant2', x: -7.2, z: 5.9, r: 0.45 }],
  // 상호작용: range 안에 들어가면 버튼이 뜬다. exit 는 마을로 나간다
  spots: [
    { id: 'exit', x: 0, z: 6.1, range: 1.8, route: 'exit', icon: '🚪', name: { ko: '밖으로 나가기', en: 'Go outside' } },
    // 집의 역할: 옷 꾸미기(옷장) + 집게 고르기(집게 보관함). 둘 다 캐릭터 화면을 열되 탭이 다르다 (0 아이템·옷 / 2 집게). 게임 시작은 인형뽑기방·[게임 시작] 버튼이 맡는다
    { id: 'wardrobe', x: 6.2, z: -1.2, range: 1.6, route: 'charpage', params: { tab: 0 }, icon: '👕', name: { ko: '옷장 · 옷 꾸미기', en: 'Wardrobe · Outfits' } },
    { id: 'clawbox', x: -6.3, z: 2.6, range: 1.5, route: 'charpage', params: { tab: 2 }, icon: '🧰', name: { ko: '집게 보관함 · 집게 고르기', en: 'Claw case' } },
  ],
}

// ---------- 컬렉션 룸 (2026-11-21 개편) ----------
// 가운데 통로 양옆(좌우)으로 부스(전시대)가 마주 본다. 한국이 문(남쪽)에서 가장 가깝고, 일본·프랑스… 순서로 안쪽(북쪽)으로 이어진다.
//  - 짝수 번째(한국·프랑스…)는 왼쪽, 홀수 번째(일본·미국…)는 오른쪽. 같은 줄에 좌우가 한 쌍.
//  - 부스 하나 = 길이(z) 3.8 x 깊이(x) 2.6. 줄 간격 4.4. 방은 원점 기준 대칭(blocked 가 |x|,|z| 로 벽을 판정)이라 위아래 여유를 같게 맞춘다.
//  - 입구(남쪽 문) 양옆에 도감 책상(오른쪽)·빛 단계 안내판(왼쪽). 부스 앞(통로 쪽 가장자리)에 서면 그 나라 도감이 열려 보상을 받을 수 있다.
//  - 우주 행성 부스는 우주 히든이 열렸을 때만 같은 방식으로 이어서 서고, 그 전에는 북쪽 벽을 커튼이 가린다(collection3d.js).
export const BOOTH_W = 3.8, BOOTH_D = 2.6, BOOTH_PITCH = 4.4, AISLE = 5.6, SIDE_ROOM = 0
export const STAND_W = BOOTH_W, STAND_D = BOOTH_D // (옛 이름 호환)
export const COLLECTION = { half: { x: 4.8, z: 14 }, stands: [], boxes: [], circles: [], spots: [], spawn: { x: 0, z: 12, yaw: Math.PI }, exit: { x: 0, z: 12.7 }, desk: { x: 3.4, z: 11.8 }, legend: { x: -3.4, z: 11.8 } }
export function layoutCollection(defs) {
  const n = defs.length
  const rows = Math.max(1, Math.ceil(n / 2))
  const T = (rows - 1) * BOOTH_PITCH + BOOTH_W + 1.4 + 5.0 // 북쪽 여유 1.4 · 남쪽 문 쪽 여유 5.0(책상·안내판이 통로 입구를 막지 않도록)
  const halfZ = Math.max(8, T / 2)
  const zNear = halfZ - 5.0 - BOOTH_W / 2 // 문에서 가장 가까운 줄(한국)의 부스 중심 z
  const C = COLLECTION
  C.half = { x: AISLE / 2 + BOOTH_D + SIDE_ROOM, z: halfZ } // 부스는 양쪽 벽에 딱 붙는다(SIDE_ROOM=0)
  C.exit = { x: 0, z: halfZ - 1.3 }
  C.spawn = { x: 0, z: halfZ - 2.0, yaw: Math.PI }
  C.desk = { x: 3.4, z: halfZ - 2.2 }
  C.legend = { x: -3.4, z: halfZ - 2.2 }
  const cx = AISLE / 2 + BOOTH_D / 2
  C.stands = defs.map((d, i) => {
    const side = i % 2 === 0 ? -1 : 1
    return { ...d, i, side, row: Math.floor(i / 2), x: side * cx, z: zNear - Math.floor(i / 2) * BOOTH_PITCH }
  })
  C.boxes = C.stands.map((q) => ({ id: `stand:${q.id}`, x0: q.x - BOOTH_D / 2, x1: q.x + BOOTH_D / 2, z0: q.z - BOOTH_W / 2, z1: q.z + BOOTH_W / 2 }))
  C.circles = [{ id: 'desk', x: C.desk.x, z: C.desk.z, r: 0.75 }, { id: 'legend', x: C.legend.x, z: C.legend.z, r: 0.65 }]
  C.spots = [
    { id: 'exit', x: C.exit.x, z: C.exit.z, range: 1.6, route: 'exit', icon: '🚪', name: { ko: '밖으로 나가기', en: 'Go outside' } },
    { id: 'desk', x: C.desk.x - 1.3, z: C.desk.z, range: 1.4, route: 'dex', icon: '📖', name: { ko: '도감 · 보상', en: 'Collection book' }, cta: { ko: '📖 도감 · 보상 받기', en: '📖 Collection & rewards' } },
    // 부스 앞 통로 가장자리: 통로 한가운데에서는 잡히지 않고(양쪽이 헷갈리지 않게), 한쪽으로 다가서면 그쪽 부스가 잡힌다
    ...C.stands.map((q) => ({ id: `stand:${q.id}`, standId: q.id, x: q.side * (AISLE / 2 - 0.6), z: q.z, range: 1.1, route: 'dex', country: q.id, icon: '🏆', name: q.name, cta: { ko: `🏆 ${q.name.ko} 부스 · 도감`, en: `🏆 ${q.name.en} booth` } })),
  ]
  return C
}
layoutCollection(['korea', 'japan', 'france', 'usa', 'brazil', 'australia', 'newzealand', 'canada'].map((id) => ({ id, name: { ko: id, en: id } })))

// ---------- 마당 분수 (인형 소환) ----------
// 마을 가운데 분수 남쪽 가장자리에 서면 [인형 소환]이 뜬다. 모은 인형을 분수에서 마당으로 소환해 통통 튀며 돌아다니게 한다 (yard3d.js).
export const FOUNTAIN_SPOT = { id: 'fountain', x: 0, z: 3.2, range: 1.7, route: 'summon', icon: '⛲', name: { ko: '소환 분수', en: 'Summon fountain' }, cta: { ko: '⛲ 인형 소환하기', en: '⛲ Summon dolls' } }
export const fountainAt = (x, z) => (Math.hypot(x - FOUNTAIN_SPOT.x, z - FOUNTAIN_SPOT.z) < FOUNTAIN_SPOT.range ? FOUNTAIN_SPOT : null)

// 크리스마스 장식(큰 트리·눈사람·가로등)을 장애물에 넣을지. 마을 화면이 테마가 켜졌을 때 setXmasProps(true) 로 켠다(꺼지면 예전 그대로)
let xmasProps = false
export const setXmasProps = (on) => { xmasProps = !!on }
const AREAS = {
  village: { half: { x: WORLD_HALF, z: WORLD_HALF, zMax: WORLD_ZMAX }, rects: () => BUILDINGS.map((b) => ({ x0: b.cx - b.w / 2, x1: b.cx + b.w / 2, z0: b.cz - b.d / 2, z1: b.cz + b.d / 2 })), circles: () => [FOUNTAIN, ...TREES.map(([x, z]) => ({ x, z, r: TREE_R })), ...(xmasProps ? XMAS_PROPS : [])] },
  house: { get half() { return HOUSE.half }, rects: () => (xmasProps ? [...HOUSE.boxes, XMAS_HOUSE.fireplace.box] : HOUSE.boxes), circles: () => (xmasProps ? [...HOUSE.circles, { id: 'xtree', ...XMAS_HOUSE.tree }] : HOUSE.circles) },
  collection: { get half() { return COLLECTION.half }, rects: () => COLLECTION.boxes, circles: () => COLLECTION.circles },
}
export const spotsOf = (area) => (area === 'collection' ? COLLECTION.spots : HOUSE.spots)

// 원(x,z,반지름 r)이 장애물과 겹치는가
export function blocked(x, z, r = PLAYER_R, area = 'village') {
  const A = AREAS[area]
  if (Math.abs(x) > A.half.x - r || z < -A.half.z + r || z > (A.half.zMax ?? A.half.z) - r) return true
  for (const q of A.rects()) {
    const nx = Math.max(q.x0, Math.min(x, q.x1))
    const nz = Math.max(q.z0, Math.min(z, q.z1))
    if ((x - nx) ** 2 + (z - nz) ** 2 < r * r) return true
  }
  for (const c of A.circles()) if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r) ** 2) return true
  return false
}

// (x,z)에서 (dx,dz)만큼 가려 할 때 장애물에 막히면 벽을 따라 미끄러진다. 한 번에 너무 멀리 가면 쪼개서 검사(터널링 방지)
export function resolveMove(x, z, dx, dz, r = PLAYER_R, area = 'village') {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2))
  let px = x
  let pz = z
  for (let i = 0; i < steps; i++) {
    const sx = dx / steps
    const sz = dz / steps
    if (!blocked(px + sx, pz + sz, r, area)) { px += sx; pz += sz } else if (!blocked(px + sx, pz, r, area)) px += sx
    else if (!blocked(px, pz + sz, r, area)) pz += sz
  }
  return { x: px, z: pz }
}

// 문 근처인가 → 건물 또는 null (가장 가까운 문)
export function doorAt(x, z) {
  let best = null
  let bd = DOOR_RANGE
  for (const b of BUILDINGS) {
    const d = Math.hypot(x - b.door.x, z - b.door.z)
    if (d < bd) { bd = d; best = b }
  }
  return best
}

// 집 안·컬렉션 룸: 가까운 상호작용 지점(문·옷장·집게 보관함·전시대) 또는 null
export function spotAt(x, z, area = 'house') {
  let best = null
  let bd = Infinity
  for (const sp of spotsOf(area)) {
    const d = Math.hypot(x - sp.x, z - sp.z)
    if (d < sp.range && d < bd) { bd = d; best = sp }
  }
  return best
}

// 가까운 지점 표식 `${area}:${id}` 를 나눈다. id 에 ':' 가 있어도(stand:korea) 첫 ':' 에서만 나눈다
export function splitNearId(nearId) {
  const k = nearId.indexOf(':')
  return { area: nearId.slice(0, k), id: nearId.slice(k + 1) }
}
export const buildingById = (id) => BUILDINGS.find((b) => b.id === id) || null
export const tr = (obj, lang) => (obj && (obj[lang] || obj.ko)) || ''

// 문 바깥 서는 자리(건물 앞 1.3m)
export const doorFront = (b) => ({ x: b.door.x + (b.facing === 'E' ? 1.3 : b.facing === 'W' ? -1.3 : 0), z: b.door.z + (b.facing === 'S' ? 1.3 : b.facing === 'N' ? -1.3 : 0) })

// 시작 지점·모든 문 앞·집 안 시작 자리가 막혀 있지 않은지 점검용
export function spawnOk() {
  return !blocked(START.x, START.z) && BUILDINGS.every((b) => { const f = doorFront(b); return !blocked(f.x, f.z) }) && !blocked(HOUSE.spawn.x, HOUSE.spawn.z, PLAYER_R, 'house') && HOUSE.spots.every((sp) => !blocked(sp.x, sp.z, PLAYER_R, 'house')) && !blocked(COLLECTION.spawn.x, COLLECTION.spawn.z, PLAYER_R, 'collection') && COLLECTION.spots.every((sp) => !blocked(sp.x, sp.z, PLAYER_R, 'collection'))
}

// ---------- 길 찾기 (탭 이동·건물 칩): 격자 A* + 직선 단축 ----------
// 격자 간격 step(m)로 막힌 곳을 피해 (x1,z1)까지 가는 길을 돌려준다. 도착점이 막혀 있으면 가장 가까운 빈 칸으로 옮긴다. 못 가면 [].
export function findPath(x0, z0, x1, z1, { step = 0.5, r = PLAYER_R + 0.2, area = 'village' } = {}) { // 몸 반지름보다 여유를 둬서 장애물 모서리에 끼지 않게
  const H = Math.max(AREAS[area].half.x, AREAS[area].half.z, AREAS[area].half.zMax || 0)
  const n = Math.round((H * 2) / step) + 1
  const toI = (v) => Math.round((v + H) / step)
  const toV = (i) => i * step - H
  const free = (i, j) => i >= 0 && j >= 0 && i < n && j < n && !blocked(toV(i), toV(j), r, area)
  const nearestFree = (i, j) => {
    if (free(i, j)) return [i, j]
    for (let d = 1; d < 12; d++) for (let a = -d; a <= d; a++) for (let b = -d; b <= d; b++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== d) continue
      if (free(i + a, j + b)) return [i + a, j + b]
    }
    return null
  }
  const s = nearestFree(toI(x0), toI(z0))
  const g = nearestFree(toI(x1), toI(z1))
  if (!s || !g) return []
  const id = (i, j) => i * n + j
  const gs = new Map([[id(s[0], s[1]), 0]])
  const from = new Map()
  const open = [[0, s[0], s[1]]]
  const h = (i, j) => Math.hypot(i - g[0], j - g[1])
  const push = (e) => { open.push(e); let k = open.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (open[p][0] <= open[k][0]) break; ;[open[p], open[k]] = [open[k], open[p]]; k = p } }
  const pop = () => {
    const top = open[0]; const last = open.pop()
    if (open.length) { open[0] = last; let k = 0; for (;;) { let l = 2 * k + 1; const rr = l + 1; if (l >= open.length) break; if (rr < open.length && open[rr][0] < open[l][0]) l = rr; if (open[k][0] <= open[l][0]) break; ;[open[k], open[l]] = [open[l], open[k]]; k = l } }
    return top
  }
  let found = false
  while (open.length) {
    const [, ci, cj] = pop()
    if (ci === g[0] && cj === g[1]) { found = true; break }
    const cg = gs.get(id(ci, cj))
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if (!a && !b) continue
      const ni = ci + a, nj = cj + b
      if (!free(ni, nj)) continue
      if (a && b && (!free(ci + a, cj) || !free(ci, cj + b))) continue // 모서리 가로지르기 금지
      const ng = cg + Math.hypot(a, b)
      if (ng < (gs.get(id(ni, nj)) ?? Infinity)) { gs.set(id(ni, nj), ng); from.set(id(ni, nj), id(ci, cj)); push([ng + h(ni, nj), ni, nj]) }
    }
  }
  if (!found) return []
  const cells = []
  for (let k = id(g[0], g[1]); k !== undefined; k = from.get(k)) cells.push({ x: toV(Math.floor(k / n)), z: toV(k % n) })
  cells.reverse()
  // 직선으로 갈 수 있는 구간은 건너뛴다(지그재그 제거)
  const clear = (a, b) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z)
    const m = Math.max(1, Math.ceil(len / 0.25))
    for (let t = 1; t <= m; t++) if (blocked(a.x + ((b.x - a.x) * t) / m, a.z + ((b.z - a.z) * t) / m, r, area)) return false
    return true
  }
  const out = []
  let cur = { x: x0, z: z0 }
  let k = 0
  while (k < cells.length) {
    let far = k
    for (let q = cells.length - 1; q > k; q--) if (clear(cur, cells[q])) { far = q; break }
    out.push(cells[far]); cur = cells[far]; k = far + 1
  }
  // 마지막 점은 원래 도착점에 최대한 가깝게(도착점이 비어 있으면 정확히 그 점)
  if (!blocked(x1, z1, r, area) && clear(out.length > 1 ? out[out.length - 2] : { x: x0, z: z0 }, { x: x1, z: z1 })) out[out.length - 1] = { x: x1, z: z1 }
  return out
}
