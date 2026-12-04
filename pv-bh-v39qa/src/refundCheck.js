// 환불 신청서의 요건 확인 (순수 함수, 기준 = 환불정책 refundL1~L5). 최종 처리는 사람이 한다.
//   reason: 'change'(단순 변심) | 'error'(결제 오류·중복 결제) | 'minor'(미성년자 결제) | 'defect'(상품 설명과 다르거나 결함) | 'etc'(기타)
//   결과: { ok, kind, code }  ok=false 면 접수하지 않고 code 문구를 보여 준다.
//   kind 'auto' = 요건 충족, 'review' = 사람이 확인(법정 사유·기록 없음 등. 여기서 걸러내지 않는다)
import { lotView, kstDay } from './wallet.js?v=39'

//   usedAt = 권리형(해금권·광고 제거·패스)의 구매 시각 이후 사용 시작 시각(ms, 없으면 0. usage.js usedAtFor). 출석 플러스는 항상 0 (7일 안 환불)
export function checkRefund({ entry, lot, lost, coin, reason, usedAt = 0, now = Date.now() }) {
  if (!entry) return { ok: false, kind: 'no', code: 'rfNoOrder' }
  if (reason === 'error' || reason === 'minor' || reason === 'defect') return { ok: true, kind: 'review', code: 'rfReview' }
  if (coin) {
    if (lot) {
      const v = lotView(lot, now)
      if (v.left <= 0) return { ok: false, kind: 'no', code: 'rfUsed' }
      return { ok: true, kind: 'auto', code: v.within7 ? 'rfCoinWithin7' : 'rfCoinAfter7', left: v.left, bought: v.bought }
    }
    if (lost) return { ok: true, kind: 'review', code: 'rfLost' }
    return { ok: true, kind: 'review', code: 'rfNoData' }
  }
  const within = kstDay(entry.at) + 7 >= kstDay(now)
  if (!within) return { ok: false, kind: 'no', code: 'rfRightAfter7' }
  if (usedAt > 0) return { ok: false, kind: 'no', code: 'rfRightUsed' } // 사용을 시작한 권리형: 청약철회 제한 (기록이 없으면 사용 전으로 본다)
  return { ok: true, kind: 'auto', code: 'rfRightWithin7' }
}
