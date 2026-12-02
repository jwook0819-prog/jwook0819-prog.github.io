// 우편함(크리스마스 산타 모자 선물): 기간·한 번만·보유 기록·입기·판매 안 함
import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultAvatar, finishMake, owns, equippedOf } from '../src/avatar/avatar.js'
import { listMails, hasUnclaimed, hasNews, claimMail, equipGift, mailboxOpen } from '../src/mailbox.js'
import { cardState, listItems } from '../src/avatar/tryon.js'
import { planBuyItem } from '../src/avatar/avatar.js'
import { itemOf } from '../src/avatar/avatarData.js'
import { XMAS_GIFT_ID } from '../src/village/theme.js'

const IN = new Date(2026, 11, 20).getTime(), OUT = new Date(2027, 1, 1).getTime()
const mk = () => ({ coins: 0, paid: [], avatar: defaultAvatar() })

test('우편함: 시즌(12/1~1/10)에만 열리고, 테스트 빌드는 항상 열린다', () => {
  assert.equal(mailboxOpen(IN), true)
  assert.equal(mailboxOpen(OUT), false)
  assert.equal(mailboxOpen(OUT, true), true)
  assert.deepEqual(listMails(mk(), { now: OUT }), [])
  assert.equal(hasUnclaimed(mk(), { now: OUT }), false)
})

test('받기: 한 번만, 보유·새 표시, 상태가 new→claimed, 기간 밖에는 못 받는다', () => {
  const s = mk()
  assert.equal(hasUnclaimed(s, { now: IN }), true)
  assert.equal(listMails(s, { now: IN })[0].state, 'new')
  assert.equal(listMails(s, { now: IN }).length, 2)
  assert.deepEqual(claimMail(s, 'xmas2026_santa', { now: OUT }), { ok: false, reason: 'closed' })
  assert.equal(owns(s, XMAS_GIFT_ID), false)
  const r = claimMail(s, 'xmas2026_santa', { now: IN })
  assert.deepEqual(r, { ok: true, itemIds: [XMAS_GIFT_ID], itemId: XMAS_GIFT_ID })
  assert.equal(owns(s, XMAS_GIFT_ID), true)
  assert.ok(s.avatar.fresh.includes(XMAS_GIFT_ID))
  assert.equal(listMails(s, { now: IN })[0].state, 'claimed')
  assert.equal(hasUnclaimed(s, { now: IN }), true) // 산타 옷 우편이 남아 있다
  assert.deepEqual(claimMail(s, 'xmas2026_santa', { now: IN }), { ok: false, reason: 'claimed' }) // 두 번째는 거부
  assert.equal(s.avatar.owned.filter((x) => x === XMAS_GIFT_ID).length, 1)
  assert.deepEqual(claimMail(s, 'nope', { now: IN }), { ok: false, reason: 'unknown' })
})

test('입기: 캐릭터를 만든 뒤에만 되고 모자 칸에 들어간다. 코인은 건드리지 않는다', () => {
  const s = mk()
  claimMail(s, 'xmas2026_santa', { now: IN })
  assert.deepEqual(equipGift(s, 'xmas2026_santa'), { ok: false, reason: 'notmade' })
  assert.ok(finishMake(s, { body: 'f', skin: 2, hair: 1, name: '' }).ok)
  assert.equal(equipGift(s, 'xmas2026_santa').ok, true)
  assert.equal(equippedOf(s).hat, XMAS_GIFT_ID)
  assert.equal(s.coins, 0)
})

test('산타 모자는 이벤트 선물: 상점·시착 목록에 안 나오고 살 수 없다(보유하면 캐릭터 화면에는 나온다)', () => {
  const s = mk()
  const it = itemOf(XMAS_GIFT_ID)
  assert.ok(it && it.event && it.slot === 'hat' && it.free)
  assert.equal(cardState(s, it), 'hidden')
  assert.ok(!listItems(s, { slot: 'hat' }).some((x) => x.id === XMAS_GIFT_ID))
  assert.equal(planBuyItem(s, XMAS_GIFT_ID).ok, false)
  claimMail(s, 'xmas2026_santa', { now: IN })
  assert.notEqual(cardState(s, it), 'hidden')
})

test('산타 옷 우편: 윗옷·바지를 같이 받고, 입기는 세 부위 모두 입힌다', () => {
  const s = mk()
  const r = claimMail(s, 'xmas2026_outfit', { now: IN })
  assert.equal(r.ok, true)
  assert.deepEqual(r.itemIds, ['top_event_santa', 'bottom_event_santa'])
  assert.ok(owns(s, 'top_event_santa') && owns(s, 'bottom_event_santa'))
  assert.deepEqual(claimMail(s, 'xmas2026_outfit', { now: IN }), { ok: false, reason: 'claimed' })
  claimMail(s, 'xmas2026_santa', { now: IN })
  assert.equal(hasUnclaimed(s, { now: IN }), false)
  assert.ok(finishMake(s, { body: 'f', skin: 2, hair: 1, name: '' }).ok)
  assert.equal(equipGift(s, 'xmas2026_outfit').ok, true)
  assert.equal(equippedOf(s).top, 'top_event_santa')
  assert.equal(equippedOf(s).bottom, 'bottom_event_santa')
})

test('새 소식: 안 받은 선물이나 안 읽은 편지가 있을 때만 true (받고 읽으면 사라진다)', () => {
  const s = mk()
  const read = new Set()
  assert.equal(hasNews(s, { now: OUT }, read), false) // 기간 밖
  assert.equal(hasNews(s, { now: IN }, read), true)
  claimMail(s, 'xmas2026_santa', { now: IN }); claimMail(s, 'xmas2026_outfit', { now: IN })
  assert.equal(hasNews(s, { now: IN }, read), true) // 받았어도 안 읽은 편지가 남음
  read.add('xmas2026_santa'); read.add('xmas2026_outfit')
  assert.equal(hasNews(s, { now: IN }, read), false)
})
