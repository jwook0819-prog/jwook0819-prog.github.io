// 스테이지 리셋: 이미 뽑은 만큼 같은 종류를 배치에서 뺀다
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resetLayout } from '../src/resetLayout.js'
import { STAGE_COUNTRY_IDS, stageCount, getStage, isQuestDone } from '../src/stage.js'

const L = (...ids) => ids.map((id, i) => ({ id, x: i, z: 0 }))

test('뽑은 만큼 같은 종류를 뒤쪽부터 뺀다', () => {
  const r = resetLayout(L('a', 'b', 'a', 'a', 'b'), { a: 2 })
  assert.deepEqual(r.layout.map((x) => x.id), ['a', 'b', 'b'])
  assert.equal(r.removed, 2)
  assert.equal(r.layout[0].x, 0) // 앞쪽 항목이 남는다
})

test('뽑은 게 없으면 배치 그대로', () => {
  const lay = L('a', 'b')
  const r = resetLayout(lay, {})
  assert.equal(r.layout.length, 2)
  assert.equal(r.removed, 0)
  assert.notEqual(r.layout, lay) // 원본을 건드리지 않는다
})

test('배치보다 많이 뽑았어도(다른 종류 포함) 있는 만큼만 뺀다', () => {
  const r = resetLayout(L('a', 'b'), { a: 5, z: 3 })
  assert.deepEqual(r.layout.map((x) => x.id), ['b'])
})

test('빼면 목표를 못 채우는 경우 배치를 줄이지 않는다', () => {
  const r = resetLayout(L('a', 'a'), { a: 1 }, () => false)
  assert.equal(r.layout.length, 2)
  assert.equal(r.fallback, true)
})

// 실제 스테이지 전수: 몇 개를 뽑은 뒤 리셋해도, 남은 배치를 모두 뽑으면 목표를 채울 수 있어야 한다
test('모든 스테이지: 리셋 후에도 클리어 가능 (목표 개수 = 배치 수 스테이지 포함)', () => {
  let checked = 0
  for (const cid of STAGE_COUNTRY_IDS) {
    for (let no = 1; no <= stageCount(cid); no++) {
      const st = getStage(cid, no)
      // 배치 앞에서부터 k 개를 뽑았다고 가정 (k = 0, 1, 절반, 전부-1)
      for (const k of [0, 1, Math.floor(st.layout.length / 2), st.layout.length - 1]) {
        const got = {}
        for (const x of st.layout.slice(0, k)) got[x.id] = (got[x.id] || 0) + 1
        const totals = () => ({ ...got })
        const can = (rest) => {
          const all = totals()
          for (const x of rest) all[x.id] = (all[x.id] || 0) + 1
          return isQuestDone(st.quest, all, { bestGrab: rest.length })
        }
        if (!can(st.layout)) continue // 처음부터 못 깨는 스테이지는 이 시험 대상 아님
        const r = resetLayout(st.layout, got, can)
        assert.ok(can(r.layout), `${cid}-${no} k=${k}`)
        checked++
      }
    }
  }
  assert.ok(checked > 100)
})
