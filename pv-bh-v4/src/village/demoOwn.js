// 데모 편의: 개발 서버(하니스)에서 주소에 ?village=all 이 있을 때만 모든 인형을 3개씩 가진 것으로 보고 공방에서 쓴다.
// 출시 빌드(isUnlimited() 가 항상 false, DEV 도 false)에서는 실제 보유 수량만 쓴다.
import { countOf } from '../collection.js'

// 2026-11-21: 테스트 빌드라고 모든 인형을 주지 않는다 — 공방에는 내가 뽑은 인형만 전시할 수 있다. 시험이 필요하면 개발 서버에서 ?village=all 을 붙인다.
export const demoAll = () => {
  if (!import.meta.env.DEV) return false
  try { return new URLSearchParams(location.search).get('village') === 'all' } catch { return false }
}
export const effectiveOwned = (id) => (demoAll() ? Math.max(countOf(id), 3) : countOf(id))
