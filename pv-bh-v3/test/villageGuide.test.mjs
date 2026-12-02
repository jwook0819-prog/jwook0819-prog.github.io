// 첫 방문 안내(튜토리얼) 데이터 점검: 모든 장소에 한/영 문구가 있고, 불빛이 가리키는 목적지가 실제로 있는지
import test from 'node:test'
import assert from 'node:assert/strict'
const { GUIDES } = await import('../src/village/guideData.js')
const { BUILDINGS, HOUSE, COLLECTION } = await import('../src/village/layout.js')

test('안내: 집·마을·컬렉션 룸·공방 4곳 모두 있고, 단계마다 한국어·영어 제목과 문구가 있다', () => {
  for (const k of ['house', 'village', 'collection', 'atelier']) {
    assert.ok(GUIDES[k] && GUIDES[k].length >= 2, k)
    for (const st of GUIDES[k]) {
      for (const f of ['title', 'text']) { assert.ok(st[f].ko && st[f].en, `${k}.${f}`) }
      assert.ok(st.text.ko.length < 140, `${k} 문구가 너무 길다`)
    }
  }
})

test('안내: 불빛(beacon)은 그 장소에 실제로 있는 목적지를 가리킨다', () => {
  const houseIds = new Set(HOUSE.spots.map((s) => s.id))
  const villageIds = new Set([...BUILDINGS.map((b) => b.id), 'fountain'])
  const colIds = new Set(COLLECTION.spots.map((s) => s.id))
  for (const st of GUIDES.house) if (st.beacon) assert.ok(houseIds.has(st.beacon), st.beacon)
  for (const st of GUIDES.village) if (st.beacon) assert.ok(villageIds.has(st.beacon), st.beacon)
  for (const st of GUIDES.collection) if (st.beacon) assert.ok(colIds.has(st.beacon), st.beacon)
})

test('안내: 집 안내의 마지막 단계는 출구, 마을 안내의 마지막 단계는 인형뽑기방을 가리킨다', () => {
  assert.equal(GUIDES.house.at(-1).beacon, 'exit')
  assert.equal(GUIDES.village.at(-1).beacon, 'arcade')
})
