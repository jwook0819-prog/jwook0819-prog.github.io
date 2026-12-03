// 캐릭터 페이지의 순수 로직 (DOM·three 없음 → node 에서 그대로 시험). 아이템 탭 목록과 입기/벗기 토글.
import { GRADES, SLOTS, CATALOG, itemOf } from './avatarData.js?v=35'
import { equipItem, unequip, ensure } from './avatar.js?v=35'

// 내가 가진 아이템 중 그 부위(slot) 것: 등급 낮은 순 → 가격 낮은 순. 카탈로그에 없는(다음 버전) id 는 건너뛴다
export function itemsFor(s, slot) {
  const a = ensure(s)
  return CATALOG.filter((it) => it.slot === slot && a.owned.includes(it.id)).sort((x, y) => GRADES.indexOf(x.grade) - GRADES.indexOf(y.grade) || x.price - y.price)
}

// 입고 있으면 벗고, 아니면 입는다(보유한 것만). 반환 { ok, worn }
export function toggleWear(s, id) {
  const it = itemOf(id)
  if (!it) return { ok: false }
  const a = ensure(s)
  if (!a.owned.includes(id)) return { ok: false }
  if (a.equip[it.slot] === id) return { ...unequip(s, it.slot), worn: false }
  return { ...equipItem(s, id, it.slot), worn: true }
}

// 각 부위에 가진 아이템이 있는지 (빈 상태 표시용)
export const slotHasItems = (s) => Object.fromEntries(SLOTS.map((sl) => [sl, itemsFor(s, sl).length > 0]))
