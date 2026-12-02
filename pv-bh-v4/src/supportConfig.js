// 문의·약관 링크 설정 (한 곳에서만 바꾼다)
// 사업용 이메일 (대표 확인). 허용 목록 밖의 gmail 이 남아 있으면 tools/check-release.mjs 엄격 모드가 막는다
export const SUPPORT_EMAIL = 'njstudio0603@gmail.com'
export const MAIL_SUBJECT = '[한 판 더! 인형뽑기] 문의'

// 약관·개인정보처리방침·환불정책 웹 주소. 문서를 게시한 뒤 채운다. 빈 값이면 설정 화면에서 '준비 중'으로 표시된다.
// 이용약관·환불정책 주소는 정해진 값이다. 게시(웹 올리기)는 대표가 나중에 한다.
export const TERMS_URL = 'https://onemoregrab.github.io/omg-policy/terms.html'
export const PRIVACY_URL = 'https://onemoregrab.github.io/omg-policy/privacy.html'
export const REFUND_URL = 'https://onemoregrab.github.io/omg-policy/refund.html'
// 공지: 웹 공지 페이지(설정 > 공지)와 앱이 실행 때 읽는 정적 공지 파일(형식: docs/NOTICE_JSON.md). 파일이 아직 없으면 조용히 건너뛴다
// 공식 홈페이지(2026-11 개편). 약관·방침·환불정책(/omg-policy/)과 공지 JSON 주소는 배포된 앱이 쓰므로 그대로 둔다
export const HOME_URL = 'https://onemoregrab.github.io/'
export const SUPPORT_URL = 'https://onemoregrab.github.io/support/'
export const NOTICE_URL = 'https://onemoregrab.github.io/notice/'
export const NOTICE_JSON_URL = 'https://onemoregrab.github.io/omg-policy/notice.json'

// 회사(판매자) 정보. 설정 > 문의하기 > 회사 정보 화면에만 나온다(설정 첫 화면에는 노출하지 않음, 대표 결정 F).
// 빈 문자열인 항목은 화면에서 숨기고, 전부 비어 있으면 '준비 중'이 나온다. 출시 게이트(check-release)는 전부 비어 있으면 막는다.
// 대표가 알려 준 값 그대로 입력(사업자등록증·통신판매업 신고증 기준). 바꿀 때도 추측하지 않는다.
export const COMPANY_INFO = {
  name: 'NJ STudio', // 상호
  ceo: '김종욱', // 대표자
  bizNo: '840-37-01529', // 사업자등록번호
  mailOrderNo: '2026-서울강동-1664', // 통신판매업 신고번호
  address: '서울특별시 강동구 성내로15길 64-11', // 사업장 주소
  phone: '010-9426-4567', // 고객센터 전화
  email: 'njstudio0603@gmail.com', // 고객센터 이메일 (사업용 메일)
}

// 기기 요약 (개인정보 없음): 안드로이드 모델 + OS 버전, iOS 버전 등
export function deviceSummary() {
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || ''
  let m = ua.match(/Android ([\d.]+); ([^;)]+?)(?: Build|;|\))/)
  if (m) return `${m[2].trim()} / Android ${m[1]}`
  m = ua.match(/(iPhone|iPad).*OS ([\d_]+)/)
  if (m) return `${m[1]} / iOS ${m[2].replace(/_/g, '.')}`
  return ua.slice(0, 80) || 'unknown'
}

const p2 = (n) => String(n).padStart(2, '0')
const fmtAt = (at) => {
  const d = new Date(at)
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`
}

// 환불 신청 메일: 신청서 화면이 요건 확인을 마친 뒤에만 만든다. 제목에 [환불 신청]을 붙여 CS 가 분류하기 쉽게 한다.
// f = { version, userId, orderId, productLabel, boughtAt(ms), reasonLabel, verdictLabel, left, bought }
// 환불 신청서 본문(메일 본문·복사 양식이 똑같은 글을 쓴다)
export function buildRefundText(f) {
  const lines = [
    '[환불 신청서]',
    `상품: ${f.productLabel}`,
    `주문번호: ${f.orderId}`,
    `구매일시: ${fmtAt(f.boughtAt)} (기기 기준)`,
    `신청 사유: ${f.reasonLabel}`,
    `앱 자동 확인: ${f.verdictLabel}`,
  ]
  if (f.bought) lines.push(`구매 코인: ${f.bought} / 남은 유료 코인: ${f.left}`)
  if (f.usedAt) lines.push(`사용 시작: ${fmtAt(f.usedAt)} (기기 기준)`)
  lines.push('', '추가로 전할 내용(선택):', '', '', '----------', `이용자번호: ${f.userId || '-'}`, `App: v${f.version}`, `Device: ${deviceSummary()}`)
  return lines.join('\n')
}
export function buildRefundMailto(f) {
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('[한 판 더! 인형뽑기] 환불 신청')}&body=${encodeURIComponent(buildRefundText(f))}`
}

// 문의 메일 주소(mailto:) 만들기. orderIds = 최근 구매 주문번호 1~3개, userId = 이용자번호(iap.js getAppUserId, 앞 8자. 없으면 '-'),
// lots = 코인 팩 구매 건의 잔량 [{ orderId, productId, at, bought, left }] (CS 가 환불 대장에 옮겨 적는 근거. 가격은 넣지 않는다)
export function buildMailto({ version, orderIds, userId, lots }) {
  const lines = ['', '', '----------', `이용자번호: ${userId || '-'}`, `App: v${version}`, `Device: ${deviceSummary()}`]
  if (orderIds && orderIds.length) lines.push(`Orders: ${orderIds.join(', ')}`)
  if (lots && lots.length) {
    lines.push('', '[코인 구매 잔량]')
    for (const l of lots) lines.push(`주문번호: ${l.orderId} / 상품: ${l.productId} / 구매일시: ${fmtAt(l.at)} / 구매 코인: ${l.bought} / 남은 유료 코인: ${l.left}`)
    lines.push('(시각은 기기 기준이며, 환불 판정은 구글 플레이 주문 시각 기준입니다)')
  }
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(MAIL_SUBJECT)}&body=${encodeURIComponent(lines.join('\n'))}`
}
