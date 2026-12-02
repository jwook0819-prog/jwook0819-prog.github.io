// 아이템 시각 레지스트리 (순수: three 를 불러오지 않는다 → node 시험 가능). avatarVisual.js 가 ({ env: { DEV: false, MODE: 'production', BASE_URL: './' } }).glob 으로 모은 파일들을 여기로 합친다.
// 계약: 각 avatarItems_*.js 는 `export const ITEM_VISUALS = { '<아이템id>': (av, helpers) => ({ covers: [...], dispose?: fn }) | void }`
export function mergeItemModules(mods) {
  const out = {}
  for (const m of Object.values(mods || {})) {
    const v = m && m.ITEM_VISUALS
    if (v && typeof v === 'object') for (const [id, fn] of Object.entries(v)) if (typeof fn === 'function') out[id] = fn
  }
  return out
}

// 착용 아이템을 붙인다. 미등록 id 는 건너뛰고(가림도 없음), 함수가 던지면 그 아이템만 건너뛴다.
// 반환 { covers: [...], disposers: [...], applied: [id...] }
export function attachItems(av, equipIds, registry, helpers) {
  const covers = []
  const disposers = []
  const applied = []
  for (const id of equipIds) {
    const fn = id && registry[id]
    if (!fn) continue
    try {
      const r = fn(av, helpers)
      applied.push(id)
      if (r && Array.isArray(r.covers)) covers.push(...r.covers)
      if (r && typeof r.dispose === 'function') disposers.push(r.dispose)
    } catch (e) {
      console.warn('avatar item failed', id, e)
    }
  }
  return { covers: [...new Set(covers)], disposers, applied }
}
