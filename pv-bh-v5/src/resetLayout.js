// 스테이지 리셋: 처음 배치에서 "이번 입장에서 이미 뽑은 만큼" 같은 종류를 뺀다 (뒤쪽 항목부터).
// 뽑은 개수는 목표 진행(kept+acquired)에 이미 들어 있으므로, 배치에 그대로 두면 같은 인형이 한 번 더 집계되고
// 목표 개수 = 배치 수인 스테이지는 오히려 뽑을 수 있는 양이 늘어난다.
// canClear(남은배치) 가 false 면(빼고 나면 목표를 못 채우는 경우) 안전하게 전체 배치를 그대로 돌려준다.
export function resetLayout(layout, acquired, canClear) {
  const left = { ...acquired }
  const drop = new Set()
  for (let i = layout.length - 1; i >= 0; i--) {
    const id = layout[i].id
    if (left[id] > 0) {
      left[id]--
      drop.add(i)
    }
  }
  const rest = layout.filter((_, i) => !drop.has(i))
  if (canClear && !canClear(rest)) return { layout: layout.slice(), removed: 0, fallback: true }
  return { layout: rest, removed: drop.size, fallback: false }
}
