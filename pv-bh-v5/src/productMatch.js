// RevenueCat/Play 가 돌려준 상품 목록을 앱 상품 ID 에 맞춘다 (순수 함수).
// 응답 identifier 가 앱 ID 와 정확히 같으면 그것을 우선, 없으면 'appId:...' (첫 ':' 앞이 앱 ID) 형태를 보조로 인정한다.
// 반환: Map(앱 상품 ID → 응답 원본 객체). 원본 객체는 가공하지 않는다(구매 호출에 그대로 넘기기 위해).
export function baseId(identifier) {
  if (typeof identifier !== 'string') return ''
  const i = identifier.indexOf(':')
  return i < 0 ? identifier : identifier.slice(0, i)
}

export function matchProductIds(appIds, responseProducts) {
  const out = new Map()
  if (!Array.isArray(appIds) || !Array.isArray(responseProducts)) return out
  const list = responseProducts.filter((p) => p && typeof p === 'object' && typeof p.identifier === 'string' && p.identifier)
  for (const id of appIds) {
    if (typeof id !== 'string' || !id) continue
    const exact = list.find((p) => p.identifier === id)
    if (exact) {
      out.set(id, exact)
      continue
    }
    const pref = list.find((p) => baseId(p.identifier) === id)
    if (pref) out.set(id, pref)
  }
  return out
}
