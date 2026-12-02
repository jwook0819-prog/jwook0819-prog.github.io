// 미래로 저장된 시간 기록 복구 (R4). 신뢰 시각 T 를 새로 받은 직후 1회 부른다.
// 시계를 먼 미래로 맞췄다 되돌린 정직한 사용자가 출석·퀘스트·광고 횟수가 멈추는 것을 풀어 준다. 코인·진행·구매 기록은 손대지 않는다.
// 5일 이내의 미래는 그대로 둔다(당겨 받은 만큼 기다리게 함). 새 규칙(72시간 한도)으로는 5일 넘는 미래를 만들 수 없다.
import { RECOVER_AHEAD, localDay } from './clock.js?v=15'

const DAY_MS = 24 * 3600 * 1000

// rec = { lastRefill, attendance: {last, plusDay, nudgeDay}, questsDate, adsDate } 를 제자리에서 고치고 바뀐 항목 이름 배열을 돌려준다
export function recoverFutureRecords(rec, T) {
  const changed = []
  const limit = localDay(T + RECOVER_AHEAD)
  if (Number.isFinite(rec.lastRefill) && rec.lastRefill > T + RECOVER_AHEAD) {
    rec.lastRefill = T
    changed.push('lastRefill')
  }
  const a = rec.attendance
  if (a) {
    if (a.last && a.last > limit) {
      a.last = localDay(T - DAY_MS) // 오늘 바로 받을 수 있게 한다
      changed.push('attendance.last')
    }
    if (a.plusDay && a.plusDay > limit) {
      a.plusDay = ''
      changed.push('attendance.plusDay')
    }
    if (a.nudgeDay && a.nudgeDay > limit) {
      a.nudgeDay = ''
      changed.push('attendance.nudgeDay')
    }
  }
  if (rec.questsDate && rec.questsDate > limit) {
    rec.questsDate = ''
    changed.push('quests.date')
  }
  if (rec.adsDate && rec.adsDate > limit) {
    rec.adsDate = ''
    changed.push('ads.date')
  }
  return changed
}
