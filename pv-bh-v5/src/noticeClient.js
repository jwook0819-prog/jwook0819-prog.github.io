// 원격 공지 가져오기·표시. 정적 JSON 파일을 읽기만 한다(식별값·쿠키·추가 헤더 없음, 실패는 조용히 무시).
import { NOTICE_JSON_URL } from './supportConfig.js?v=33'
import { parseNotices, pickNotice, kstToday } from './notice.js?v=33'
import { getLang } from './ui/i18n.js?v=33'
import { fetchNoticeRaw } from './noticeFetch.js?v=33'

const KEY = 'omg_notice_v1' // 게임 저장(omg_save)과 별도. { seen:[id...](최대 20), checked:'YYYY-MM-DD' }
const SEEN_MAX = 20

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    return { seen: Array.isArray(v.seen) ? v.seen.filter((x) => typeof x === 'string').slice(-SEEN_MAX) : [], checked: typeof v.checked === 'string' ? v.checked : '' }
  } catch {
    return { seen: [], checked: '' }
  }
}
function save(st) {
  try { localStorage.setItem(KEY, JSON.stringify({ seen: st.seen.slice(-SEEN_MAX), checked: st.checked })) } catch { /* 저장 실패는 무시 */ }
}

// 공지 파일 요청은 noticeFetch.js (시계 확인과 같은 요청을 나눠 쓴다. 안드로이드는 네이티브 요청, 그 밖은 fetch)
async function fetchJson() {
  const raw = await fetchNoticeRaw()
  return raw ? raw.data : null
}

// 홈이 맨 위일 때까지 기다렸다가(2초 간격, 최대 5분) 공지 팝업을 띄운다. 플레이·다른 팝업 위에는 띄우지 않는다
function whenHome(nav, fn) {
  let tries = 0
  const tick = () => {
    if (nav.top()?.name === 'home') return fn()
    if (++tries < 150) setTimeout(tick, 2000)
  }
  tick()
}

// 홈 진입 후 한 번 호출 (await 하지 않는다). 하루 1회만 확인한다
export async function checkNotice(nav, { force = false } = {}) {
  try {
    if (!NOTICE_JSON_URL) return
    const today = kstToday(Date.now())
    const st = load()
    if (!force && st.checked === today) return
    const data = await fetchJson()
    if (data == null) return // 실패·오프라인: 오늘 확인한 것으로 치지 않는다(다음 실행 때 다시)
    const pick = pickNotice(parseNotices(data), st.seen, today, getLang())
    if (!pick) {
      st.checked = today
      save(st)
      return
    }
    // 공지가 있으면 팝업을 닫을 때 기록한다(띄우기 전에 앱이 꺼지면 다음 실행 때 다시 보인다)
    whenHome(nav, () => nav.push('notice', { ...pick, onClose: () => {
      const cur = load()
      if (!cur.seen.includes(pick.id)) cur.seen.push(pick.id)
      cur.checked = today
      save(cur)
    } }))
  } catch { /* 조용히 무시 */ }
}
