import test from 'node:test'
import assert from 'node:assert/strict'
import { glowLevel, glowLook, nextGlowAt, GLOW_STEPS } from '../src/village/collectionGlow.js'
import { COLLECTION, layoutCollection, spotAt, blocked, findPath, spawnOk, BOOTH_W, BOOTH_PITCH, AISLE, FOUNTAIN_SPOT, fountainAt, splitNearId } from '../src/village/layout.js'

test('모은 개수가 많을수록 빛 단계가 올라간다 (1개 없음 · 2 · 4 · 8)', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 7, 8, 30].map(glowLevel), [0, 0, 1, 1, 2, 2, 3, 3])
  assert.equal(glowLook(1), null)
  assert.ok(glowLook(8).pillar > 0 && glowLook(8).rainbow)
  assert.ok(glowLook(4).sparks > glowLook(2).sparks && glowLook(8).sparks > glowLook(4).sparks)
  assert.equal(glowLevel(undefined), 0)
  assert.deepEqual(GLOW_STEPS, [2, 4, 8])
})

test('다음 빛 단계까지 남은 개수', () => {
  assert.deepEqual([1, 2, 3, 4, 7, 8, 12].map(nextGlowAt), [1, 2, 1, 4, 1, 0, 0])
})

const ids = (n) => Array.from({ length: n }, (_, i) => ({ id: ['korea', 'japan', 'france', 'usa', 'brazil', 'australia', 'newzealand', 'canada', 'moon', 'mars', 'jupiter', 'saturn'][i], name: { ko: `s${i}`, en: `s${i}` } }))

test('컬렉션 룸: 부스가 통로 좌우로 마주 서고, 한국이 문에서 가장 가깝다', () => {
  for (const n of [8, 12]) {
    layoutCollection(ids(n))
    assert.equal(COLLECTION.stands.length, n)
    assert.ok(spawnOk(), '시작 자리·모든 지점이 막히지 않아야 한다')
    const [korea, japan, france] = COLLECTION.stands
    assert.equal(korea.id, 'korea')
    assert.ok(korea.x < 0 && japan.x > 0 && france.x < 0, '짝수 번째는 왼쪽, 홀수 번째는 오른쪽')
    assert.equal(korea.z, japan.z, '한 줄에 좌우 한 쌍')
    for (const q of COLLECTION.stands) {
      assert.ok(Math.abs(q.x) > AISLE / 2, '통로 안으로 들어오지 않는다')
      assert.ok(q.z <= korea.z + 1e-9, '한국이 문(+z)에 가장 가깝다')
    }
    // 줄이 올라갈수록 문에서 멀어진다 (한국 → 일본(같은 줄) → 프랑스 …)
    for (let i = 2; i < n; i += 2) assert.ok(Math.abs(COLLECTION.stands[i].z - (COLLECTION.stands[i - 2].z - BOOTH_PITCH)) < 1e-9)
    assert.ok(korea.z < COLLECTION.exit.z && korea.z + BOOTH_W / 2 < COLLECTION.exit.z, '문 앞 공간이 있다')
    assert.ok(COLLECTION.stands.at(-1).z - BOOTH_W / 2 > -COLLECTION.half.z, '맨 안쪽 부스 뒤에도 벽까지 여유')
    for (const sp of COLLECTION.spots) {
      const p = findPath(COLLECTION.spawn.x, COLLECTION.spawn.z, sp.x, sp.z, { area: 'collection' })
      assert.ok(p.length > 0, `${sp.id} 로 가는 길`)
    }
  }
  layoutCollection(ids(8))
})

test('컬렉션 룸: 통로 한가운데에서는 아무 부스도 안 잡히고, 한쪽으로 다가서면 그 쪽 나라 도감이 잡힌다', () => {
  layoutCollection(ids(4))
  const k = COLLECTION.stands[0], j = COLLECTION.stands[1]
  assert.equal(spotAt(0, k.z, 'collection'), null, '통로 가운데')
  const left = spotAt(-(AISLE / 2 - 0.6), k.z, 'collection'), right = spotAt(AISLE / 2 - 0.6, j.z, 'collection')
  assert.equal(left?.country, 'korea'); assert.equal(left?.route, 'dex')
  assert.equal(right?.country, 'japan')
  for (const sp of COLLECTION.spots) assert.equal(blocked(sp.x, sp.z, 0.45, 'collection'), false, sp.id)
  assert.equal(blocked(k.x, k.z, 0.45, 'collection'), true, '부스 안으로는 못 걷는다')
  assert.equal(spotAt(COLLECTION.exit.x, COLLECTION.exit.z, 'collection')?.route, 'exit')
  assert.equal(spotAt(COLLECTION.desk.x - 1.3, COLLECTION.desk.z, 'collection')?.id, 'desk')
  layoutCollection(ids(8))
})

test('마당 분수: 분수 남쪽에 서면 소환 지점이 잡히고 막혀 있지 않다', () => {
  assert.equal(fountainAt(FOUNTAIN_SPOT.x, FOUNTAIN_SPOT.z)?.route, 'summon')
  assert.equal(fountainAt(0, 9), null)
  assert.equal(blocked(FOUNTAIN_SPOT.x, FOUNTAIN_SPOT.z), false)
  assert.ok(findPath(0, 13.5, FOUNTAIN_SPOT.x, FOUNTAIN_SPOT.z).length > 0)
})

test('가까운 지점 표식: id 에 콜론이 있어도(전시대) 나라 id 까지 온전히 나뉜다', () => {
  assert.deepEqual(splitNearId('collection:stand:korea'), { area: 'collection', id: 'stand:korea' })
  assert.deepEqual(splitNearId('house:wardrobe'), { area: 'house', id: 'wardrobe' })
  assert.deepEqual(splitNearId('village:arcade'), { area: 'village', id: 'arcade' })
})

import { sanitizeYard, countScale, toggleYard, launchVelocity, ballisticAt, hopHeight, squash, pickWander, yardScale } from '../src/village/yardModel.js'

test('마당 소환: 누르면 소환 → 다시 누르면 돌려보내기, 마리 수 제한은 없다', () => {
  let r = toggleYard([], 'mongle'); assert.deepEqual([r.ids, r.action], [['mongle'], 'summon'])
  r = toggleYard(r.ids, 'rabbit'); assert.deepEqual(r.ids, ['mongle', 'rabbit'])
  r = toggleYard(r.ids, 'mongle'); assert.deepEqual([r.ids, r.action], [['rabbit'], 'dismiss'])
  let ids = Array.from({ length: 40 }, (_, i) => `d${i}`)
  r = toggleYard(ids, 'extra'); assert.equal(r.action, 'summon'); assert.equal(r.ids.length, 41)
  assert.equal(toggleYard(ids, 'd0').action, 'dismiss')
})

test('마당 인형 크기: 많이 모을수록 커진다(1개 ×1.0 → 8개 이상 ×1.6, 그 이상은 더 안 커진다)', () => {
  assert.equal(countScale(1), 1)
  assert.ok(countScale(2) > 1 && countScale(4) > countScale(2) && countScale(8) > countScale(4))
  assert.ok(Math.abs(countScale(8) - 1.6) < 1e-9 && countScale(99) === countScale(8))
  assert.equal(countScale(0), 1)
})

test('마당 소환: 저장 목록은 가진 인형만, 중복 없이, 최대 마리까지', () => {
  const own = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])
  assert.deepEqual(sanitizeYard(['a', 'a', 'zzz', 'b', 7, null], (id) => own.has(id)), ['a', 'b'])
  assert.equal(sanitizeYard([...own], (id) => own.has(id)).length, own.size, '제한 없이 가진 만큼')
  assert.deepEqual(sanitizeYard('깨진 값', () => true), [])
})

test('분수에서 던진 인형은 정확히 목표에 착지한다', () => {
  const from = { x: 0, y: 1.9, z: 0 }, to = { x: 4.2, y: 0, z: -3.1 }, T = 0.9, g = 16
  const v = launchVelocity(from, to, T, g)
  const end = ballisticAt(from, v, T, g)
  assert.ok(Math.abs(end.x - to.x) < 1e-9 && Math.abs(end.y - to.y) < 1e-9 && Math.abs(end.z - to.z) < 1e-9)
  const mid = ballisticAt(from, v, T / 2, g)
  assert.ok(mid.y > from.y, '포물선으로 위로 솟았다가 내려온다')
})

test('통통 움직임: 바닥에서 높이 0 · 가장 높을 때 amp, 바닥에서는 납작하고 공중에서는 길쭉', () => {
  assert.ok(hopHeight(0) < 1e-9 && hopHeight(Math.PI) < 1e-9)
  assert.ok(Math.abs(hopHeight(Math.PI / 2, 0.4) - 0.4) < 1e-9)
  assert.ok(squash(0).sy < 1 && squash(Math.PI / 2).sy > 1)
  assert.ok(Math.abs(squash(0).sxz * Math.sqrt(squash(0).sy) - 1) < 1e-9, '부피 유지(가로는 세로의 역수 제곱근)')
})

test('마당 걷기 목표: 막힌 곳은 피하고, 다 막히면 제자리', () => {
  let n = 0; const rnd = () => ((n = (n * 7 + 3) % 11) / 11)
  const p = pickWander(rnd, { x: 1, z: 1 }, (x, z) => x < 0)
  assert.ok(p.x >= 0)
  assert.deepEqual(pickWander(rnd, { x: 5, z: 6 }, () => true), { x: 5, z: 6 })
  assert.ok(yardScale(0.32, 0.69) <= 1.6 && yardScale(1.5, 0.76) < 1)
})
