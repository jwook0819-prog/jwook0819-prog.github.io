// 상점 캐릭터 탭 로직 시험 (목록 필터·카드 상태·팝업 미리보기·구매/장착). tryon.js 는 DOM 없는 순수 파일. 실행: npm run test:unit
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { itemOf, CATALOG, GRADES } from '../src/avatar/avatarData.js'
import { defaultAvatar, finishMake, buyItem } from '../src/avatar/avatar.js'
import { addPaid, paidLeft, freeCoins } from '../src/wallet.js'
import { cardState, listItems, gradesWithItems, previewWith, wear, purchaseInfo, purchase, BUY_FAIL_KEY, BIG_PRICE } from '../src/avatar/tryon.js'
import { readFileSync } from 'node:fs'

const made = (coins = 0) => {
  const s = { coins, paid: [], avatar: defaultAvatar() }
  assert.ok(finishMake(s, { body: 'f', skin: 2, hair: 1 }).ok)
  return s
}
const ALL = { all: true, ignoreEnabled: true }

test('미리보기: 그 아이템을 입은 임시 복사본, 저장은 그대로', () => {
  const s = made(9999)
  const before = JSON.stringify(s)
  const pv = previewWith(s.avatar, 'hat_basic_straw')
  assert.equal(pv.equip.hat, 'hat_basic_straw')
  assert.equal(JSON.stringify(s), before)
  assert.notEqual(s.avatar.equip.hat, 'hat_basic_straw')
})

test('목록 필터: 부위·등급, 등급 낮은 순 → 가격 순, 판매 중지·3D 미완성은 숨김', () => {
  const s = made(0)
  const all = listItems(s, {}, ALL)
  assert.equal(all.length, CATALOG.filter((x) => !x.retired && !x.event).length) // 이벤트 선물(산타 모자)은 상점 목록에 없다
  for (let i = 1; i < all.length; i++) assert.ok(GRADES.indexOf(all[i - 1].grade) <= GRADES.indexOf(all[i].grade))
  const hats = listItems(s, { slot: 'hat' }, ALL)
  assert.ok(hats.length > 0 && hats.every((x) => x.slot === 'hat'))
  const epic = listItems(s, { grade: 'epic' }, ALL)
  assert.ok(epic.every((x) => x.grade === 'epic'))
  const both = listItems(s, { slot: 'hat', grade: 'common' }, ALL)
  assert.ok(both.every((x) => x.slot === 'hat' && x.grade === 'common'))
  itemOf('hat_basic_beanie').retired = true
  assert.ok(!listItems(s, { slot: 'hat' }, ALL).some((x) => x.id === 'hat_basic_beanie'))
  itemOf('hat_basic_beanie').retired = false
  const cape = itemOf('top_rare_cape'); cape.enabled = false
  try {
    assert.equal(cardState(s, cape), 'hidden')
    assert.ok(!listItems(s, { slot: 'top' }).some((x) => x.id === 'top_rare_cape'))
    assert.equal(cardState(s, cape, ALL), 'buy')
  } finally { cape.enabled = true }
})

test('등급 칩: 아이템 있는 등급만(빈 전설은 숨김)', () => {
  const s = made(0)
  const gs = gradesWithItems(s, ALL)
  assert.ok(gs.includes('common') && gs.includes('epic'))
  for (const g of gs) assert.ok(listItems(s, { grade: g }, ALL).length > 0)
  assert.equal(gs.includes('legend'), CATALOG.some((x) => x.grade === 'legend' && !x.retired))
})

test('카드 상태: 착용 중 · 보유 · 구매 가능', () => {
  const s = made(0)
  s.avatar.owned.push('hat_free_cap', 'hat_basic_beanie')
  s.avatar.equip.hat = 'hat_free_cap'
  assert.equal(cardState(s, itemOf('hat_free_cap'), ALL), 'equipped')
  assert.equal(cardState(s, itemOf('hat_basic_beanie'), ALL), 'owned')
  assert.equal(cardState(s, itemOf('hat_basic_straw'), ALL), 'buy')
})

test('보유 아이템 장착: 저장됨 / 안 가진 건 거절', () => {
  const s = made(0)
  s.avatar.owned.push('hat_basic_beanie')
  assert.ok(wear(s, 'hat_basic_beanie').ok)
  assert.equal(s.avatar.equip.hat, 'hat_basic_beanie')
  assert.equal(cardState(s, itemOf('hat_basic_beanie'), ALL), 'equipped')
  assert.equal(wear(s, 'hat_basic_straw').ok, false)
  assert.equal(s.avatar.equip.hat, 'hat_basic_beanie')
})

test('구매 흐름: 정보 → 구매 → 자동 착용 · 무료/유료 섞어 정확 차감', () => {
  const s = made(0)
  s.coins = 1000
  addPaid(s, { orderId: 'A', productId: 'p', bought: 1700, at: 1000 })
  let p = purchaseInfo(s, 'hat_basic_beanie', ALL)
  assert.deepEqual([p.ok, p.price, p.have, p.after], [true, 1000, 2700, 1700])
  const r = purchase(s, 'hat_basic_beanie', ALL)
  assert.ok(r.ok && r.equipped)
  assert.equal(s.coins, 1700); assert.equal(freeCoins(s), 0); assert.equal(paidLeft(s), 1700)
  assert.equal(s.avatar.equip.hat, 'hat_basic_beanie')
  assert.equal(cardState(s, itemOf('hat_basic_beanie'), ALL), 'equipped')
  p = purchaseInfo(s, 'top_fancy_dino', ALL) // 6000
  assert.deepEqual([p.ok, p.reason, p.need], [false, 'coins', 4300])
  const snap = JSON.stringify(s)
  assert.equal(purchase(s, 'top_fancy_dino', ALL).reason, 'coins')
  assert.equal(JSON.stringify(s), snap)
  assert.equal(purchaseInfo(s, 'hat_basic_beanie', ALL).reason, 'owned')
})

test('서버 모드: 구매 거절·상태 불변·안내 문구 연결', () => {
  const s = made(99999)
  const snap = JSON.stringify(s)
  const r = purchase(s, 'hat_basic_straw', { ...ALL, serverOn: true })
  assert.equal(r.ok, false); assert.equal(r.reason, 'server')
  assert.equal(JSON.stringify(s), snap)
  assert.equal(BUY_FAIL_KEY.server, 'scBuyServer')
  assert.equal(buyItem(s, 'hat_basic_straw', { ...ALL, serverOn: true }).reason, 'server')
})

test('만들기 전(made false): 구매 거절 notmade', () => {
  const s = { coins: 99999, paid: [], avatar: defaultAvatar() }
  assert.equal(purchaseInfo(s, 'hat_basic_straw', ALL).reason, 'notmade')
})

test('큰 금액 기준과 문구 키가 한국어·영어 모두 있다', () => {
  assert.equal(BIG_PRICE, 30000)
  const src = readFileSync(new URL('../src/ui/i18n.js', import.meta.url), 'utf8')
  for (const k of ['scAll', 'scEmpty', 'scFGrade', 'scFSlot', 'scBoughtTitle', 'scBuyBtn', 'scWearDo', 'scBigNote', 'scGoCoins', 'scNeedCoins', ...Object.values(BUY_FAIL_KEY)]) {
    assert.equal((src.match(new RegExp(`^  ${k}: `, 'gm')) || []).length, 2, k) // ko·en 한 번씩
  }
})
