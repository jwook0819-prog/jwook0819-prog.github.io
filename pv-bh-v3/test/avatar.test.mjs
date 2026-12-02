// 캐릭터 꾸미기 단위 시험 (node:test). 실행: npm run test:unit
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CATALOG, CATALOG_BY_ID, SLOTS, STARTER_SET, STARTER_IDS, GRADES, SKIN_IDS, HAIR_IDS, HAIR_COLOR_IDS, itemOf } from '../src/avatar/avatarData.js'
import {
  defaultAvatar, sanitizeAvatar, validateName, displayName, finishMake, changeLook, giveStarter, equipItem, unequip, buyItem, planBuyItem, hiddenParts,
} from '../src/avatar/avatar.js'
import { addPaid, paidLeft, freeCoins } from '../src/wallet.js'

const mk = (coins = 0) => ({ coins, paid: [], avatar: defaultAvatar() })
const made = (coins = 0) => { const s = mk(coins); assert.ok(finishMake(s, { body: 'f', skin: 2, hair: 1, name: '' }).ok); for (const id of STARTER_IDS) equipItem(s, id); return s } // 만들기 직후는 아무것도 안 입는다 → 다른 시험은 캐릭터 페이지에서 기본 세트를 입은 상태에서 시작
const buy = (s, id, o = {}) => buyItem(s, id, { ignoreEnabled: true, ...o })

test('카탈로그: 30개, id 규칙(슬롯 접두)·중복 없음·이름 한영·가격 표 값', () => {
  assert.equal(CATALOG.length, 83) // 33 + 웃음 50
  assert.equal(new Set(CATALOG.map((x) => x.id)).size, 83)
  const cnt = {}
  for (const x of CATALOG) {
    assert.ok(SLOTS.includes(x.slot) && x.id.startsWith(x.slot + '_'), x.id)
    assert.ok(/^[a-z]+(_[a-z0-9]+)+$/.test(x.id))
    assert.ok(x.name.ko && x.name.en && GRADES.includes(x.grade))
    assert.ok(Number.isInteger(x.price) && x.price >= 0)
    assert.equal(x.free, x.price === 0)
    cnt[x.cat] = (cnt[x.cat] || 0) + 1
  }
  assert.equal(cnt.free, 5)
  assert.equal(cnt.event, 3) // 크리스마스 이벤트 선물(산타 모자)
  assert.equal(cnt.doll, 2)
  assert.equal(cnt.fancy, 4)
  assert.equal(cnt.rare, 3)
  assert.equal(cnt.basic, 8)
  for (const c of ['kr', 'jp', 'fr', 'us', 'br', 'au', 'nz', 'ca']) assert.equal(cnt[c], 1, c)
  assert.equal(CATALOG_BY_ID.top_rare_cape.price, 20000)
  assert.equal(CATALOG_BY_ID.top_basic_hoodie.price, 1500)
  assert.deepEqual(STARTER_IDS.map((id) => itemOf(id).price), [0, 0, 0, 0, 0])
  assert.equal(SKIN_IDS.length, 6)
  assert.equal(HAIR_IDS.m.length + HAIR_IDS.f.length, 8)
  assert.equal(itemOf('__proto__'), null)
})

test('이름 검증: 한글 1~8·영문 1~12, 빈칸 허용, 특수문자·금칙어·개인정보 거부', () => {
  assert.deepEqual(validateName(''), { ok: true, name: '', reason: null })
  assert.equal(validateName('  ').ok, true)
  assert.equal(validateName('별이').name, '별이')
  assert.equal(validateName('가나다라마바사아').ok, true) // 8
  assert.equal(validateName('가나다라마바사아자').reason, 'long') // 9
  assert.equal(validateName('TravelerFriend').reason, 'long') // 영문 14
  assert.equal(validateName('TravelerFrie').ok, true) // 영문 12
  assert.equal(validateName('Mia  Kim').name, 'Mia Kim') // 가운데 공백 하나로
  for (const bad of ['ㅋㅋ', '별😀', 'a_b', '<b>', 'a@b']) assert.equal(validateName(bad).reason, 'chars', bad)
  for (const bad of ['시발', '시 발', '씨1발', '시시발', 'Fuuuck', 'f u c k', 'Sh1it', '개새끼']) assert.equal(validateName(bad).reason, 'bad', bad)
  assert.equal(validateName('12345').reason, 'private')
  assert.equal(validateName('별 1234 5').reason, 'private')
  assert.equal(validateName('별이123').ok, true)
  assert.equal(validateName(null).ok, true)
  assert.equal(validateName(42).name, '')
  assert.equal(displayName({ avatar: { name: '' } }, 'ko'), '여행자')
  assert.equal(displayName({ avatar: { name: '' } }, 'en'), 'Traveler')
  assert.equal(displayName({ avatar: { name: '별이' } }, 'en'), '별이')
})

test('만들기 확정: 값 검사, 실패하면 불변, 성공하면 made·선물(보유만, 장착 없음)', () => {
  const s = mk()
  const before = JSON.stringify(s)
  for (const c of [null, { body: 'x', skin: 1, hair: 0 }, { body: 'm', skin: 6, hair: 0 }, { body: 'm', skin: 1, hair: 4 }, { body: 'm', skin: 1, hair: 0, hairColor: 'zz' }, { body: 'm', skin: 1, hair: 0, name: '시발' }]) {
    assert.equal(finishMake(s, c).ok, false)
    assert.equal(JSON.stringify(s), before)
  }
  const r = finishMake(s, { body: 'm', skin: 4, hair: 3, hairColor: 'hc_blonde', name: '  별이 ' }, 1234)
  assert.deepEqual(r, { ok: true, gifted: true })
  const a = s.avatar
  assert.equal(a.made, true); assert.equal(a.madeAt, 1234); assert.equal(a.name, '별이'); assert.equal(a.hairColor, 'hc_blonde')
  assert.deepEqual(a.equip, { hat: '', top: '', bottom: '', shoes: '', acc: '' }) // 기본 속옷 차림 몸: 선물은 보유만
  assert.deepEqual([...a.owned].sort(), [...STARTER_IDS].sort())
  assert.ok(HAIR_COLOR_IDS.includes(a.hairColor))
  // 외형 다시 바꾸기는 무료, 선물은 다시 안 준다
  assert.equal(changeLook(s, { skin: 0 }).gifted, false)
  assert.equal(s.avatar.skin, 0); assert.equal(s.avatar.madeAt, 1234)
  assert.equal(changeLook(mk(), { skin: 0 }).reason, 'notmade')
})

test('선물은 이미 입고 있는 값을 건드리지 않는다(기존 저장 호환) + 모든 칸 비어도 됨', () => {
  const s = mk(); s.avatar.owned = ['top_free_tee']; s.avatar.equip.top = 'top_free_tee'
  assert.equal(giveStarter(s).gifted, true)
  assert.equal(s.avatar.equip.top, 'top_free_tee'); assert.equal(s.avatar.equip.hat, '')
  assert.equal(s.avatar.owned.length, 5)
  const t = made(); t.avatar.made = true
  for (const sl of SLOTS) assert.equal(unequip(t, sl).ok, true)
  sanitizeAvatar(t)
  assert.deepEqual(t.avatar.equip, { hat: '', top: '', bottom: '', shoes: '', acc: '' }) // 정리해도 다시 채우지 않는다
  assert.equal(equipItem(t, 'top_free_tee').ok, true) // 다시 입기 가능
})

test('기본 세트 선물은 한 번만: 벗었다가 다시 불러도, 이미 가진 사람도, 중복 보유 없음', () => {
  const s = made()
  unequip(s, 'hat'); unequip(s, 'acc')
  assert.equal(giveStarter(s).gifted, false)
  assert.equal(s.avatar.equip.hat, '') // 다시 입혀 주지 않는다
  assert.equal(s.avatar.owned.length, 5)
  // 기존 이용자(gift 없이 owned 에 일부만 가진 경우도 중복 없이)
  const t = mk(); t.avatar.owned = ['hat_free_cap']
  assert.equal(giveStarter(t).gifted, true)
  assert.equal(t.avatar.owned.length, 5)
  assert.equal(giveStarter(t).gifted, false)
})

test('구매: 코인만 차감(무료 먼저 → 오래된 유료), 보유·자동 착용, 새 아이템 표시', () => {
  const s = made(0)
  s.coins = 1000 // 무료 1000
  addPaid(s, { orderId: 'A', productId: 'p', bought: 1700, at: 1000 })
  addPaid(s, { orderId: 'B', productId: 'p', bought: 1700, at: 2000 })
  assert.equal(s.coins, 4400); assert.equal(freeCoins(s), 1000)
  let r = buy(s, 'hat_basic_beanie') // 1000: 무료 1000
  assert.equal(r.ok, true); assert.equal(r.equipped, true)
  assert.equal(s.coins, 3400); assert.equal(freeCoins(s), 0); assert.equal(paidLeft(s), 3400)
  assert.equal(s.paid[0].left, 1700); assert.equal(s.paid[1].left, 1700)
  assert.equal(s.avatar.equip.hat, 'hat_basic_beanie')
  assert.ok(s.avatar.owned.includes('hat_basic_beanie') && !s.avatar.fresh.includes('hat_basic_beanie')) // 자동 착용하면 새 표시 없음
  // 잔액 부족 검사: 코인을 1000 으로 줄여 놓고 1250 짜리를 산다
  s.paid[0].left = 0; s.paid[1].left = 1000; s.coins = 1000
  r = buy(s, 'top_basic_sweat', { autoEquip: false }) // 1250 > 1000
  assert.equal(r.reason, 'coins'); assert.equal(r.need, 250)
  assert.equal(s.coins, 1000)
  r = buy(s, 'bottom_basic_shorts', { autoEquip: false }) // 1000
  assert.equal(r.ok, true); assert.equal(r.equipped, false)
  assert.equal(s.avatar.equip.bottom, 'bottom_free_jeans')
  assert.equal(s.coins, 0); assert.equal(paidLeft(s), 0); assert.equal(s.paid[0].left, 0); assert.equal(s.paid[1].left, 0)
})

test('구매 거부: 중복·잔액 부족·무료·모름·서버 모드·미완성·만들기 전, 모두 상태 불변', () => {
  const s = made(10000)
  assert.equal(buy(s, 'hat_basic_straw').ok, true)
  const snap = JSON.stringify(s)
  assert.equal(buy(s, 'hat_basic_straw').reason, 'owned')
  assert.equal(buy(s, 'hat_free_cap').reason, 'owned') // 선물로 이미 보유
  assert.equal(buy(s, 'nope').reason, 'unknown')
  assert.equal(buy(s, 'hat_rare_crown').reason, 'coins') // 30,000
  { const it = itemOf('hat_basic_beanie'); it.enabled = false; try { assert.equal(buyItem(s, 'hat_basic_beanie', {}).reason, 'disabled') } finally { it.enabled = true } } // 3D 없는 자리표시(가정)는 기본으로 구매 불가
  assert.equal(buy(s, 'top_basic_sweat', { serverOn: true }).reason, 'server')
  assert.equal(JSON.stringify(s), snap)
  const t = mk(99999)
  assert.equal(buy(t, 'hat_basic_straw').reason, 'notmade')
  assert.equal(t.coins, 99999)
  const u = made(99999); u.avatar.owned = []
  assert.equal(buy(u, 'acc_free_backpack').reason, 'free') // 무료 아이템은 선물로만
  assert.equal(planBuyItem(made(5000), 'hat_basic_beanie', { ignoreEnabled: true }).ok, true)
})

test('순서 제약 없음: 비싼 것부터 사도 되고, 정확히 가격만큼 쓰면 0이 된다', () => {
  const s = made(20000)
  assert.equal(buy(s, 'top_rare_cape').ok, true)
  assert.equal(s.coins, 0)
  assert.equal(s.avatar.equip.top, 'top_rare_cape')
})

test('착용: 미보유 거부, 슬롯 호환 검사, 모든 칸 벗기 가능', () => {
  const s = made(5000)
  assert.equal(equipItem(s, 'hat_basic_straw').reason, 'notowned')
  assert.equal(s.avatar.equip.hat, 'hat_free_cap')
  assert.equal(equipItem(s, 'hat_free_cap', 'top').reason, 'slot')
  assert.equal(equipItem(s, 'zzz').reason, 'unknown')
  assert.equal(equipItem(s, 'hat_free_cap', 'hat').ok, true)
  for (const sl of ['top', 'bottom', 'shoes']) { assert.equal(unequip(s, sl).ok, true); assert.equal(s.avatar.equip[sl], ''); equipItem(s, STARTER_SET[sl]) }
  assert.equal(unequip(s, 'hat').ok, true); assert.equal(s.avatar.equip.hat, '')
  assert.equal(unequip(s, 'acc').ok, true)
  assert.equal(unequip(s, 'wing').reason, 'slot')
  buy(s, 'top_jp_yukata')
  assert.deepEqual(hiddenParts(s), ['bottom']) // 유카타는 하의를 가린다 (하의 장착값은 그대로)
  assert.equal(s.avatar.equip.bottom, 'bottom_free_jeans')
  assert.equal(s.avatar.fresh.length, 0) // 자동 착용하면 새 표시 해제
})

test('구버전 저장 호환: avatar 없음/깨짐 → 기본값, 모르는 아이템은 보유에 남김, 착용은 정리', () => {
  const s = { coins: 5 }
  sanitizeAvatar(s)
  assert.deepEqual(s.avatar, defaultAvatar())
  for (const bad of [null, 7, 'x', [], { made: 'yes', body: 'z', skin: 9, hair: -1, name: 3, owned: 'q', equip: 5, fresh: [1, null] }]) {
    const t = { avatar: bad }
    sanitizeAvatar(t)
    assert.deepEqual(t.avatar, defaultAvatar(), JSON.stringify(bad))
  }
  const t = {
    avatar: {
      made: true, gift: true, body: 'm', skin: 5, hair: 2, hairColor: 'bad', name: '시발', madeAt: 55,
      owned: ['hat_free_cap', 'hat_free_cap', 'future_item_x', 3, 'top_rare_cape'],
      equip: { hat: 'top_rare_cape', top: 'future_item_x', bottom: 'bottom_basic_skirt', shoes: '', acc: 'acc_free_backpack' },
    },
  }
  sanitizeAvatar(t)
  const a = t.avatar
  assert.deepEqual(a.owned.slice(0, 3), ['hat_free_cap', 'future_item_x', 'top_rare_cape'])
  assert.equal(a.name, ''); assert.equal(a.hairColor, 'hc_brown')
  assert.equal(a.equip.hat, '') // 슬롯이 다른 아이템
  assert.equal(a.equip.top, '') // 모르는 id → 빈 칸
  assert.equal(a.equip.bottom, '') // 미보유 → 빈 칸
  assert.equal(a.equip.shoes, '')
  assert.equal(a.equip.acc, '') // 미보유
  // 사본에 한 번 더 돌려도 같다(멱등)
  const copy = JSON.stringify(a)
  sanitizeAvatar(t)
  assert.equal(JSON.stringify(t.avatar), copy)
  // 500개 상한
  const big = { avatar: { owned: Array.from({ length: 800 }, (_, i) => 'x' + i) } }
  sanitizeAvatar(big)
  assert.equal(big.avatar.owned.length, 500)
})
