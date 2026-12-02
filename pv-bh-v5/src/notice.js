// 원격 공지: 검증·고르기 순수 함수 (import 없음, node 시험 가능). 형식 설명은 docs/NOTICE_JSON.md
export const NOTICE_ID_MAX = 40
export const NOTICE_TITLE_MAX = 40
export const NOTICE_BODY_MAX = 300
export const NOTICE_LIST_MAX = 20

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
// 실제 있는 날짜인지 (2026-02-30 같은 값은 거른다)
export function validDate(s) {
  if (typeof s !== 'string') return false
  const m = DATE_RE.exec(s)
  if (!m) return false
  const y = +m[1], mo = +m[2], d = +m[3]
  const dt = new Date(Date.UTC(y, mo - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
}

// 오늘 날짜(한국 시간, KST) 'YYYY-MM-DD'
export function kstToday(nowMs) {
  return new Date(nowMs + 9 * 3600 * 1000).toISOString().slice(0, 10)
}

const clip = (s, n) => {
  const a = Array.from(s)
  return a.length > n ? a.slice(0, n).join('') : s
}

// {ko,en} 또는 문자열(ko 로 본다) → { ko, en } (없는 언어는 키 생략)
function langText(v, max) {
  const out = {}
  if (typeof v === 'string') v = { ko: v }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out
  for (const k of ['ko', 'en']) {
    if (typeof v[k] === 'string' && v[k].trim()) out[k] = clip(v[k].trim(), max)
  }
  return out
}

// 서버에서 받은 값(객체 또는 JSON 문자열) → 정규화한 목록. 형식이 틀린 항목만 버리고, 전체가 틀리면 빈 목록
export function parseNotices(json) {
  let data = json
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return [] }
  }
  if (!data || typeof data !== 'object' || !Array.isArray(data.notices)) return []
  const out = []
  const ids = new Set()
  for (const it of data.notices) {
    if (out.length >= NOTICE_LIST_MAX) break
    if (!it || typeof it !== 'object') continue
    const id = typeof it.id === 'string' ? it.id.trim() : ''
    if (!id || Array.from(id).length > NOTICE_ID_MAX || ids.has(id)) continue
    const title = langText(it.title, NOTICE_TITLE_MAX)
    const body = langText(it.body, NOTICE_BODY_MAX)
    if (!title.ko && !title.en) continue
    const hasFrom = it.from !== undefined && it.from !== null
    const hasUntil = it.until !== undefined && it.until !== null
    if (hasFrom && !validDate(it.from)) continue
    if (hasUntil && !validDate(it.until)) continue
    ids.add(id)
    out.push({ id, title, body, from: hasFrom ? it.from : '', until: hasUntil ? it.until : '' })
  }
  return out
}

const pickLang = (o, lang) => (lang === 'en' ? o.en || o.ko : o.ko || o.en) || ''

// 기간(from~until, 양끝 포함) 안이고 아직 안 본 공지 중 가장 최근(from 이 늦은, 같으면 목록 뒤쪽) 1건. 없으면 null
export function pickNotice(list, seenIds, todayStr, lang) {
  if (!Array.isArray(list) || !validDate(todayStr)) return null
  const seen = new Set(Array.isArray(seenIds) ? seenIds : [])
  let best = null
  for (const n of list) {
    if (!n || seen.has(n.id)) continue
    if (n.from && todayStr < n.from) continue
    if (n.until && todayStr > n.until) continue
    if (!best || (n.from || '') >= (best.from || '')) best = n
  }
  if (!best) return null
  return { id: best.id, title: pickLang(best.title, lang), body: pickLang(best.body, lang) }
}
