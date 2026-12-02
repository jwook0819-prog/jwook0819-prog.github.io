// 캐릭터 페이지 로직·집게 사용 단계(clawUse) 단위 시험 (node:test)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tierOf, useTier, setUse, clampUse, canChooseFingers, fingersOf, activeTier, buyNext, CLAW_TIER_MAX } from '../src/clawUpgrade.js'
import { defaultAvatar, finishMake } from '../src/avatar/avatar.js'
import { STARTER_IDS } from '../src/avatar/avatarData.js'
import { itemsFor, toggleWear, slotHasItems } from '../src/avatar/charpageLogic.js'

test('clawUse: 옛 저장(필드 없음)은 가진 최고 단계 = 이전 동작', () => {
  for (const t of [0, 1, 2, 3, 4]) {
    assert.equal(useTier({ clawTier: t }), t)
    assert.equal(activeTier({ clawTier: t }), t)
  }
  assert.equal(clampUse(undefined), -1)
  assert.equal(clampUse(-5), -1)
  assert.equal(clampUse('2'), -1)
})

test('clawUse: 가진 단계보다 높은 값은 가진 최고 단계로 보정, 낮은 값은 그대로', () => {
  assert.equal(useTier({ clawTier: 2, clawUse: 4 }), 2)
  assert.equal(useTier({ clawTier: 3, clawUse: 1 }), 1)
  assert.equal(useTier({ clawTier: 3, clawUse: 0 }), 0)
  assert.equal(useTier({ clawTier: 4, clawUse: 99 }), 4)
})

test('setUse: 가진 단계만 고를 수 있고, 최고 단계를 고르면 자동(-1)으로 저장', () => {
  const s = { clawTier: 3, clawUse: -1 }
  assert.equal(setUse(s, 4).ok, false)
  assert.equal(s.clawUse, -1)
  assert.equal(setUse(s, 1).ok, true)
  assert.equal(s.clawUse, 1)
  assert.equal(useTier(s), 1)
  assert.equal(setUse(s, 3).ok, true)
  assert.equal(s.clawUse, -1)
  assert.equal(setUse(s, -1).ok, false)
})

test('전설 보유자: 전설을 쓰면 3발/4발 선택, 낮은 단계를 쓰면 선택 불가·그 단계 발 수', () => {
  const s = { clawTier: CLAW_TIER_MAX, clawUse: -1, clawFingers: 4 }
  assert.equal(canChooseFingers(s), true)
  assert.equal(activeTier(s), 4)
  s.clawFingers = 3
  assert.equal(activeTier(s), 4) // 3발이어도 전설 외형·특전 그대로 (영웅으로 내려가지 않음)
  assert.equal(fingersOf(s), 3)
  setUse(s, 2)
  assert.equal(canChooseFingers(s), false)
  assert.equal(activeTier(s), 2)
  assert.equal(fingersOf(s), 3)
})

test('업그레이드를 사면 새 단계를 바로 쓴다(자동)', () => {
  const s = { coins: 5000, paid: [], clawTier: 0, clawUse: 0 }
  assert.equal(buyNext(s).ok, true)
  assert.equal(s.clawTier, 1)
  assert.equal(useTier(s), 1)
})

const madeAv = () => { const s = { coins: 0, paid: [], avatar: defaultAvatar() }; finishMake(s, { body: 'f', skin: 2, hair: 1 }); return s }

test('charpage: 보유 아이템만 부위별로 나오고, 빈 부위는 비어 있다', () => {
  const s = madeAv()
  assert.deepEqual(itemsFor(s, 'hat').map((x) => x.id), ['hat_free_cap'])
  s.avatar.owned = ['top_free_tee']
  assert.equal(itemsFor(s, 'hat').length, 0)
  assert.deepEqual(slotHasItems(s), { hat: false, top: true, bottom: false, shoes: false, acc: false })
  s.avatar.owned = [...STARTER_IDS, 'hat_unknown_future']
  assert.equal(itemsFor(s, 'hat').length, 1) // 모르는 id 는 건너뜀
})

test('charpage: 누르면 입기/벗기 토글, 모든 부위 벗기 가능, 미보유는 거부', () => {
  const s = madeAv()
  assert.equal(s.avatar.equip.top, '') // 만들기 직후는 빈 몸
  assert.deepEqual(toggleWear(s, 'top_free_tee'), { ok: true, slot: 'top', worn: true })
  assert.equal(s.avatar.equip.top, 'top_free_tee')
  assert.equal(toggleWear(s, 'top_free_tee').worn, false)
  assert.equal(s.avatar.equip.top, '')
  assert.equal(toggleWear(s, 'hat_basic_beanie').ok, false) // 안 가진 것
  assert.equal(toggleWear(s, 'nope').ok, false)
  for (const id of STARTER_IDS) toggleWear(s, id)
  for (const id of STARTER_IDS) assert.equal(toggleWear(s, id).worn, false) // 전부 벗기
  assert.deepEqual(Object.values(s.avatar.equip), ['', '', '', '', ''])
})
