// 자동 새로고침 무한 반복 방지 (순수 함수). history = 최근 새로고침 시각(ms) 배열.
export const RELOAD_WINDOW_MS = 30000
export const RELOAD_MAX = 2

// 30초 안에 이미 RELOAD_MAX 번 새로고침했으면 false(안내만 한다)
export function canAutoReload(history, now) {
  const list = Array.isArray(history) ? history : []
  const recent = list.filter((x) => typeof x === 'number' && Number.isFinite(x) && now - x >= 0 && now - x < RELOAD_WINDOW_MS)
  return recent.length < RELOAD_MAX
}

// 새 기록 배열(오래된 것은 버린다)
export function pushReload(history, now) {
  const list = Array.isArray(history) ? history : []
  return [...list.filter((x) => typeof x === 'number' && Number.isFinite(x) && now - x >= 0 && now - x < RELOAD_WINDOW_MS), now]
}
