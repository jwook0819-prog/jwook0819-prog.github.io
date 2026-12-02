// 아이템 30개가 모두 3D 모양(ITEM_VISUALS)을 가지고 있는지 확인 (활성화된 아이템에 모양이 빠지면 안 됨)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CATALOG } from '../src/avatar/avatarData.js'
import { ITEM_VISUALS as basic } from '../src/visual/avatarItems_basic.js'
import { ITEM_VISUALS as country } from '../src/visual/avatarItems_country.js'
import { ITEM_VISUALS as fancy } from '../src/visual/avatarItems_fancy.js'
import { ITEM_VISUALS as fun } from '../src/visual/avatarItems_fun.js'

const ALL = { ...basic, ...country, ...fancy, ...fun }

test('카탈로그 30개가 전부 활성화이고 3D 모양이 있다', () => {
  assert.equal(CATALOG.length, 83)
  for (const slot of ['hat', 'top', 'bottom', 'shoes', 'acc']) assert.equal(CATALOG.filter((x) => x.cat === 'fun' && x.slot === slot).length, 10)
  const missing = CATALOG.filter((x) => x.enabled && typeof ALL[x.id] !== 'function').map((x) => x.id)
  assert.deepEqual(missing, [])
  assert.equal(CATALOG.filter((x) => !x.enabled).length, 0)
})

test('3D 모양 id 중 카탈로그에 없는 것이 없다', () => {
  const ids = new Set(CATALOG.map((x) => x.id))
  const extra = Object.keys(ALL).filter((id) => !ids.has(id))
  assert.deepEqual(extra, [])
})
