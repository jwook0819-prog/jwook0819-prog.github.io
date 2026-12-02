function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

export function createSnapshot(snapshots, name, dollId, overrides, now = Date.now(), fur = {}) {
  const cleanName = String(name || '').trim() || `중간저장 ${snapshots.length + 1}`
  const item = {
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    name: cleanName,
    dollId,
    savedAt: now,
    overrides: clone(overrides),
    fur: clone(fur || {}), // 인형 전체 털 설정(길이·모량 등)도 함께 보관
  }
  return [...snapshots, item]
}

export function loadSnapshot(snapshots, id) {
  const found = snapshots.find((item) => item.id === id)
  return found ? clone(found) : null
}

export function renameSnapshot(snapshots, id, name) {
  const cleanName = String(name || '').trim()
  if (!cleanName) return snapshots
  return snapshots.map((item) => item.id === id ? { ...item, name: cleanName } : item)
}

export function deleteSnapshot(snapshots, id) {
  return snapshots.filter((item) => item.id !== id)
}
