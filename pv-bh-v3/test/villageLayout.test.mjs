import test from 'node:test'
import assert from 'node:assert/strict'
import { BUILDINGS, START, WORLD_HALF, WORLD_ZMAX, HOUSE, blocked, resolveMove, doorAt, spotAt, doorFront, spawnOk, buildingById, DOOR_RANGE } from '../src/village/layout.js'

test('시작 지점과 모든 문 앞은 막혀 있지 않다', () => {
  assert.equal(spawnOk(), true)
  assert.equal(blocked(START.x, START.z), false)
})

test('건물 5채 + 비밀의 섬 비행기, route 가 겹치지 않고 신규 공방(studio)을 포함한다', () => {
  assert.equal(BUILDINGS.length, 6)
  assert.equal(new Set(BUILDINGS.map((b) => b.route)).size, 6)
  assert.equal(buildingById('plane').route, 'supporterisle')
  assert.ok(HOUSE.spots.some((s) => s.route === 'charpage') && HOUSE.spots.some((s) => s.route === 'exit'))
  assert.ok(buildingById('atelier').route === 'studio')
  for (const r of ['collection', 'stagemap', 'house', 'shop']) assert.ok(BUILDINGS.some((b) => b.route === r), r) // 내 집은 집 안으로(옷장→charpage)
})

test('건물끼리 겹치지 않는다', () => {
  for (const a of BUILDINGS) for (const b of BUILDINGS) {
    if (a === b) continue
    const ox = Math.abs(a.cx - b.cx) < (a.w + b.w) / 2
    const oz = Math.abs(a.cz - b.cz) < (a.d + b.d) / 2
    assert.equal(ox && oz, false, `${a.id}/${b.id}`)
  }
})

test('건물 안으로는 들어갈 수 없고 벽을 따라 미끄러진다', () => {
  const b = buildingById('arcade')
  // 남쪽 벽(z = cz + d/2) 바로 앞에서 북쪽으로 밀어도 벽을 못 넘는다
  const wallZ = b.cz + b.d / 2
  const r = resolveMove(-4.5, wallZ + 0.5, 0, -3)
  assert.ok(r.z >= wallZ + 0.44, `z=${r.z}`)
  // 대각선으로 밀면 x 는 계속 간다(미끄러짐)
  const s = resolveMove(-4.5, wallZ + 0.5, 1, -1)
  assert.ok(s.x > -4.5)
})

test('월드 밖으로 나갈 수 없다', () => {
  const r = resolveMove(0, 17, 0, 5)
  assert.ok(r.z <= WORLD_ZMAX)
  assert.equal(blocked(WORLD_HALF + 1, 0), true)
  assert.equal(blocked(0, WORLD_ZMAX + 1), true)
  assert.equal(blocked(0, -WORLD_HALF - 1), true)
})

test('분수 중앙은 막혀 있다', () => {
  assert.equal(blocked(0, 0), true)
})

test('빠르게 움직여도 건물을 통과하지 않는다(터널링 방지)', () => {
  const r = resolveMove(-9.5, 1.5, -4, -5) // 컬렉션 룸 한가운데로 크게 점프
  assert.equal(blocked(r.x, r.z), false)
})

test('문 앞에서만 문 판정이 된다', () => {
  const b = buildingById('shop')
  assert.equal(doorAt(b.door.x - 0.9, b.door.z)?.id, 'shop')
  assert.equal(doorAt(0, 13.5), null)
  assert.ok(DOOR_RANGE > 1)
})

import { findPath, PLAYER_R } from '../src/village/layout.js'

test('길 찾기: 서쪽 집 → 동쪽 상점, 분수·건물을 돌아서 간다', () => {
  const a = buildingById('home'), b = buildingById('shop')
  const fa = doorFront(a), fb = doorFront(b)
  const p = findPath(fa.x, fa.z, fb.x, fb.z)
  assert.ok(p.length >= 2, '경로가 있다')
  // 모든 구간이 장애물과 겹치지 않는다
  let prev = { x: fa.x, z: fa.z }
  for (const q of p) {
    for (let t = 0; t <= 20; t++) assert.equal(blocked(prev.x + ((q.x - prev.x) * t) / 20, prev.z + ((q.z - prev.z) * t) / 20, PLAYER_R * 0.9), false)
    prev = q
  }
  assert.ok(Math.hypot(prev.x - fb.x, prev.z - fb.z) < 0.6)
})

test('길 찾기: 모든 문 앞에서 모든 문 앞까지 갈 수 있다', () => {
  const pts = BUILDINGS.map((b) => doorFront(b))
  for (const a of pts) for (const b of pts) if (a !== b) assert.ok(findPath(a.x, a.z, b.x, b.z).length > 0)
})

test('길 찾기: 막힌 곳을 찍으면 가장 가까운 빈 곳으로, 월드 밖은 빈 배열이 아니라 가장자리로', () => {
  const p = findPath(START.x, START.z, 0, 0) // 분수 한가운데
  assert.ok(p.length > 0)
  const last = p[p.length - 1]
  assert.equal(blocked(last.x, last.z), false)
})

test('길 따라 걷기 시뮬레이션: 모든 문 앞끼리 끼지 않고 도착한다 (village3d 의 이동 규칙과 같은 방식)', () => {
  const pts = BUILDINGS.map((b) => ({ id: b.id, ...doorFront(b) }))
  for (const a of [{ id: 'start', x: START.x, z: START.z }, ...pts]) for (const b of pts) {
    if (a.id === b.id) continue
    const path = findPath(a.x, a.z, b.x, b.z)
    let x = a.x, z = a.z, t = 0, stuck = 0
    while (path.length && t < 40) {
      const wp = path[0]
      const dx = wp.x - x, dz = wp.z - z, d = Math.hypot(dx, dz)
      if (d < (path.length > 1 ? 0.35 : 0.22)) { path.shift(); continue }
      const dt = 1 / 60
      const r = resolveMove(x, z, (dx / d) * 5.2 * dt, (dz / d) * 5.2 * dt)
      stuck = Math.hypot(r.x - x, r.z - z) < 5.2 * dt * 0.5 ? stuck + dt : 0
      assert.ok(stuck < 0.6, `${a.id}→${b.id} 끼임 (${x.toFixed(2)},${z.toFixed(2)})`)
      x = r.x; z = r.z; t += dt
    }
    assert.ok(t < 40 && Math.hypot(x - b.x, z - b.z) < 0.6, `${a.id}→${b.id} 도착 못 함 (${x.toFixed(2)},${z.toFixed(2)})`)
  }
})

test('집 안: 시작 자리·상호작용 지점은 막혀 있지 않고, 가구는 통과할 수 없다', () => {
  assert.equal(blocked(HOUSE.spawn.x, HOUSE.spawn.z, 0.45, 'house'), false)
  for (const sp of HOUSE.spots) assert.equal(blocked(sp.x, sp.z, 0.45, 'house'), false, sp.id)
  assert.equal(blocked(-6.5, -5.0, 0.45, 'house'), true) // 침대 위
  assert.equal(blocked(HOUSE.half.x + 1, 0, 0.45, 'house'), true) // 벽 밖
  const r = resolveMove(0, 2, 0, 6, 0.45, 'house') // 문 쪽으로 세게 밀어도 벽(남쪽)을 못 넘는다
  assert.ok(r.z <= HOUSE.half.z)
})

test('집 안: 문 앞에서 exit, 옷장 앞에서 charpage 가 잡힌다', () => {
  assert.equal(spotAt(0, 5.9)?.id, 'exit')
  assert.equal(spotAt(5.9, -1.0)?.route, 'charpage')
  assert.equal(spotAt(0, 0), null)
})

test('집의 역할: 옷장은 캐릭터 화면 [아이템] 탭, 집게 보관함은 [집게] 탭을 연다 (게임 시작은 집 안에서 하지 않는다)', () => {
  const w = HOUSE.spots.find((x) => x.id === 'wardrobe'), t = HOUSE.spots.find((x) => x.id === 'clawbox')
  assert.deepEqual([w.route, w.params?.tab], ['charpage', 0])
  assert.deepEqual([t.route, t.params?.tab], ['charpage', 2])
  assert.ok(!HOUSE.spots.some((x) => x.route === 'stagemap'))
  assert.equal(spotAt(t.x, t.z)?.id, 'clawbox')
})

test('집 안 길 찾기: 시작 자리에서 모든 상호작용 지점까지', () => {
  for (const sp of HOUSE.spots) {
    const p = findPath(HOUSE.spawn.x, HOUSE.spawn.z, sp.x, sp.z, { area: 'house' })
    assert.ok(p.length > 0, sp.id)
  }
})

test('마을은 이전보다 넓고 모든 건물이 지면 안에 있다', () => {
  assert.ok(WORLD_HALF >= 17)
  for (const b of BUILDINGS) assert.ok(Math.abs(b.cx) + b.w / 2 < WORLD_HALF && b.cz + b.d / 2 < WORLD_ZMAX && b.cz - b.d / 2 > -WORLD_HALF, b.id)
  const pl = buildingById('plane'); assert.ok(Math.max(pl.w, pl.d) > 11 && pl.h > 5, '비행기는 가장 큰 건물(아케이드 11x5)보다 크다')
})

test('비행기: 코와 활주로가 남쪽(화면 가까운 쪽)을 향하고 문 앞은 걸어갈 수 있다', () => {
  const pl = buildingById('plane')
  assert.equal(pl.facing, 'W', '코와 활주로가 남쪽(+z, 화면 가까운 쪽)')
  assert.ok(pl.cz + pl.d / 2 < WORLD_ZMAX, '꼬리까지 지면 안')
  assert.ok(pl.cz - pl.d / 2 > 16, '비행기 공터가 마을(집·상점 z≈11)과 겹치지 않는다')
  assert.equal(pl.door.x, pl.cx - pl.w / 2)
  const f = doorFront(pl); assert.equal(blocked(f.x, f.z), false)
  assert.equal(blocked(0, pl.cz), true, '기체 안으로는 못 걷는다')
  assert.equal(doorAt(f.x, f.z)?.id, 'plane')
})

test('집은 넓고 정돈돼 있다: 가구는 전부 벽에 붙고 가운데(러그 둘레 반경 2m)는 비어 있다', () => {
  assert.ok(HOUSE.half.x >= 6 && HOUSE.half.z >= 5)
  for (const q of HOUSE.boxes) assert.ok(q.x0 <= -HOUSE.half.x + 0.01 || q.x1 >= HOUSE.half.x - 0.01 || q.z0 <= -HOUSE.half.z + 0.01 || q.z1 >= HOUSE.half.z - 0.01, q.id)
  for (let a = 0; a < 16; a++) assert.equal(blocked(HOUSE.spawn.x + Math.cos(a) * 2, HOUSE.spawn.z + 0.4 + Math.sin(a) * 2, 0.45, 'house'), false)
})

test('비행기 주기장이 마을 남쪽 큰길과 이어진다(코앞): 문까지 걸어서 간다', () => {
  const p = buildingById('plane')
  assert.ok(p.cz - 12.5 <= 17 && p.door.z < 40, `주기장 북쪽 끝 ${p.cz - 12.5}, 문 ${p.door.z}`)
  const f = doorFront(p)
  assert.ok(findPath(0, 6.4, f.x, f.z).length > 0)
})

test('크리스마스 장식: 켜면 큰 트리·눈사람·가로등이 막히고, 문 앞·시작 자리·큰길·모든 길 찾기는 그대로 된다', async () => {
  const { XMAS_PROPS, inXmasSeason } = await import('../src/village/theme.js')
  const L = await import('../src/village/layout.js')
  const pts = L.BUILDINGS.map((b) => ({ id: b.id, ...L.doorFront(b) }))
  const before = L.blocked(XMAS_PROPS[0].x, XMAS_PROPS[0].z)
  L.setXmasProps(true)
  try {
    assert.equal(before, false, '꺼져 있으면 트리 자리는 비어 있다')
    for (const p of XMAS_PROPS) assert.equal(L.blocked(p.x, p.z, 0.1), true, p.id)
    assert.equal(L.blocked(L.START.x, L.START.z), false)
    for (const p of pts) assert.equal(L.blocked(p.x, p.z), false, `${p.id} 문 앞`)
    for (const a of pts) for (const b of pts) { if (a === b) continue; const path = L.findPath(a.x, a.z, b.x, b.z); assert.ok(path.length > 0, `${a.id}→${b.id}`) }
    const q = L.findPath(L.START.x, L.START.z, 0, 0); assert.ok(q.length > 0)
    // 장식끼리·건물·기존 나무와 겹치지 않는다
    for (const p of XMAS_PROPS) {
      for (const t of L.TREES) assert.ok(Math.hypot(p.x - t[0], p.z - t[1]) > p.r + L.TREE_R + 0.2, `${p.id} 가 나무와 겹침`)
      for (const b of L.BUILDINGS) assert.ok(Math.abs(p.x - b.cx) > b.w / 2 + p.r || Math.abs(p.z - b.cz) > b.d / 2 + p.r, `${p.id} 가 ${b.id} 와 겹침`)
      assert.ok(Math.hypot(p.x - L.FOUNTAIN.x, p.z - L.FOUNTAIN.z) > p.r + L.FOUNTAIN.r, `${p.id} 가 분수와 겹침`)
    }
  } finally { L.setXmasProps(false) }
  assert.equal(L.blocked(XMAS_PROPS[0].x, XMAS_PROPS[0].z), false)
  // 시즌: 12/1~1/10
  assert.equal(inXmasSeason(new Date(2026, 10, 30, 12).getTime()), false)
  assert.equal(inXmasSeason(new Date(2026, 11, 1, 0, 5).getTime()), true)
  assert.equal(inXmasSeason(new Date(2027, 0, 10, 23, 59).getTime()), true)
  assert.equal(inXmasSeason(new Date(2027, 0, 11, 0, 1).getTime()), false)
})
