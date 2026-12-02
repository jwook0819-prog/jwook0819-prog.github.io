// 상점 캐릭터 탭의 목록·카드 상태·미리보기·구매 로직 (순수 파일: DOM·three 없음 → node 에서 그대로 시험). 기획서 §5-4
//  - 목록은 부위(slot)·등급(grade) 필터로 거른다. 카드는 보유/착용/구매 가능 상태만 있다.
//  - 팝업의 3D 미리보기는 '그 아이템을 입은 내 캐릭터' 임시 복사본(previewWith)이며 저장하지 않는다.
import { SLOTS, GRADES, CATALOG, itemOf } from './avatarData.js?v=22'
import { equipItem, buyItem, planBuyItem, ensure, defaultAvatar } from './avatar.js?v=22'

// 화면에 그릴 캐릭터: 만들기 전(또는 저장에 없음)이면 기본 몸(m)·속옷 차림. 저장은 건드리지 않는다
export function viewAvatar(a) {
  const d = defaultAvatar()
  const x = a && typeof a === 'object' ? a : {}
  return { ...d, ...x, body: x.body || 'm', equip: { ...d.equip, ...(x.equip || {}) }, owned: Array.isArray(x.owned) ? x.owned : [] }
}

// 카드 하나의 표시 상태. opts.all = 개발용(3D 미완성도 열어 보기)
//  equipped(착용 중) · owned(보유) · buy(살 수 있음) · hidden(판매 중지 + 미보유, 또는 3D 미완성)
export function cardState(s, item, opts = {}) {
  const a = ensure(s)
  if (a.owned.includes(item.id)) return a.equip[item.slot] === item.id ? 'equipped' : 'owned'
  if (item.retired) return 'hidden'
  if (item.event) return 'hidden' // 이벤트 선물은 판매하지 않는다(우편함으로만)
  if (!item.enabled && !opts.all) return 'hidden'
  return 'buy'
}

// 목록: 부위(slot, 'all' 이면 전체) · 등급(grade, 'all' 이면 전체) 필터. 등급 낮은 순 → 같은 등급은 가격 낮은 순
export function listItems(s, { slot = 'all', grade = 'all' } = {}, opts = {}) {
  return CATALOG.filter((it) => (slot === 'all' || it.slot === slot) && (grade === 'all' || it.grade === grade) && cardState(s, it, opts) !== 'hidden').sort(
    (x, y) => GRADES.indexOf(x.grade) - GRADES.indexOf(y.grade) || x.price - y.price || SLOTS.indexOf(x.slot) - SLOTS.indexOf(y.slot),
  )
}

// 등급 칩에 보여 줄 등급들: 목록에 아이템이 하나라도 있는 등급만(전설이 비어 있으면 숨김)
export function gradesWithItems(s, opts = {}) {
  const have = new Set(listItems(s, {}, opts).map((it) => it.grade))
  return GRADES.filter((g) => have.has(g))
}

// 미리보기에 그릴 상태: 저장된 모습 위에 그 아이템만 덧입힌 복사본(저장 안 함)
export function previewWith(avatar, id) {
  const it = itemOf(id)
  const equip = { ...avatar.equip }
  if (it) equip[it.slot] = id
  return { ...avatar, equip }
}

// 보유한 아이템을 바로 입힌다(저장됨). 반환 { ok }
export function wear(s, id) {
  const it = itemOf(id)
  const a = ensure(s)
  if (!it || !a.owned.includes(id)) return { ok: false }
  equipItem(s, id, it.slot)
  return { ok: true, slot: it.slot }
}

// 구매 정보: 가격·내 코인·산 뒤 잔액·모자란 코인
export function purchaseInfo(s, id, opts = {}) {
  const p = planBuyItem(s, id, opts)
  const have = Number.isFinite(s.coins) ? Math.max(0, Math.floor(s.coins)) : 0
  return { ...p, have, after: Math.max(0, have - p.price) }
}

// 구매 실행(코인 차감 + 보유 + 자동 착용)
export const purchase = (s, id, opts = {}) => buyItem(s, id, { ...opts, autoEquip: true })

export const BIG_PRICE = 30000 // 이 가격 이상이면 팝업에 '코인이 쓰여요' 한 줄을 더 보인다

// 실패 이유 → 문구 키 (화면이 t() 로 바꾼다)
export const BUY_FAIL_KEY = {
  server: 'scBuyServer', coins: 'scBuyCoins', owned: 'scBuyOwned', disabled: 'scBuyFail', retired: 'scBuyRetired',
  notmade: 'scNeedMake', free: 'scBuyFree', unknown: 'scBuyFail',
}
