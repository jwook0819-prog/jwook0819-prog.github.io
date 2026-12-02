// 문의하기 안쪽 화면 모음: 문의 메일 보내기 · 회사 정보 · 오픈소스 라이선스 (대표 결정 F: 설정 첫 화면에는 두지 않는다)
//   'contact'  = [메일 보내기] + 회사 정보 / 오픈소스 라이선스 들어가기
//   'company'  = 회사 정보 (빈 항목은 숨김, 전부 비면 '준비 중')
//   'licenses' = 오픈소스 라이선스 목록
// 등록: settings.js 의 settingsPopup(ctx) 가 처음 만들어질 때 registerContactScreens(ctx) 를 한 번 부른다(app.js 를 건드리지 않으려는 임시 연결).
import { h } from '../ui/dom.js?v=22'
import { t } from '../ui/i18n.js?v=22'
import { popupShell } from '../ui/popup.js?v=22'
import { getPurchaseLog, getAppUserId, getPaidLots } from '../iap.js?v=22'
import { buildMailto, SUPPORT_EMAIL, COMPANY_INFO } from '../supportConfig.js?v=22'
import { LICENSES } from '../licenses.js?v=22'

// 주소 복사: 클립보드 API → (없거나 실패하면) 임시 textarea 로 복사. 어떤 경우에도 예외를 밖으로 던지지 않고 성공 여부만 돌려준다.
export async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // 권한이 없으면 아래 대체 방법으로
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'
    document.body.append(ta)
    ta.select()
    ta.setSelectionRange(0, text.length)
    const ok = document.execCommand && document.execCommand('copy')
    ta.remove()
    return !!ok
  } catch {
    return false
  }
}

// 메일 앱 열기. 메일 앱이 뜨면 이 화면이 가려지므로(visibilitychange·blur), 1.5초 안에 가려지지 않으면 메일 앱이 없다고 보고 주소를 복사해 알려 준다.
let mailPending = false // 폴백 타이머가 끝나기 전 다시 눌러도 토스트·복사가 한 번만 일어나게
// focusOrderId 가 있으면 구매 내역의 [이 구매 문의하기]: 그 주문 1건만 첨부. 없으면 최근 구매 3건의 잔량을 첨부한다.
// customUrl 이 있으면 (환불 신청서가 만든 mailto) 그대로 연다.
export async function openMail(ctx, focusOrderId, customUrl) {
  if (mailPending) return
  mailPending = true
  let userId
  let orderIds
  let url = customUrl
  try {
    if (!url) {
      userId = await getAppUserId() // 앞 8자만 (실패하면 '-')
      const recent = getPurchaseLog()
      orderIds = (focusOrderId ? recent.filter((e) => e.orderId === focusOrderId) : recent.slice(0, 3)).map((e) => e.orderId)
      if (focusOrderId && !orderIds.length) orderIds = [focusOrderId]
      const lots = getPaidLots().filter((l) => orderIds.includes(l.orderId))
      url = buildMailto({ version: ctx.version, orderIds, userId, lots })
    }
  } catch (err) {
    mailPending = false // 준비 중 실패하면 플래그를 풀어 다시 누를 수 있게
    throw err
  }
  let hidden = false
  const onHide = () => {
    if (document.hidden) hidden = true
  }
  const onBlur = () => {
    hidden = true
  }
  document.addEventListener('visibilitychange', onHide)
  window.addEventListener('blur', onBlur)
  window.location.href = url
  setTimeout(async () => {
    document.removeEventListener('visibilitychange', onHide)
    window.removeEventListener('blur', onBlur)
    try {
      if (hidden || document.hidden) return
      const ok = await copyText(SUPPORT_EMAIL)
      ctx.toast(ok ? t('contactCopied') : t('contactMailFail', { mail: SUPPORT_EMAIL }))
    } finally {
      mailPending = false
    }
  }, 1500)
}

function contactPopup(ctx) {
  return () => {
    let busy = false
    const sendBtn = h(
      'button',
      {
        type: 'button',
        class: 'btn btn-primary pp-btn',
        onclick: async () => {
          if (busy) return
          busy = true
          try {
            await openMail(ctx)
          } catch {
            // 메일 열기 실패는 조용히 (사용자는 다시 누를 수 있다)
          }
          busy = false
        },
      },
      t('contactSend'),
    )
    const ui = popupShell(
      { title: t('setContact'), tone: 'purple', onBackdrop: () => ctx.nav.back(), cls: 'settings-sheet' },
      h('p', { class: 'pp-body' }, t('contactBody')),
      sendBtn,
      h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.push('licenses') }, t('contactOss')),
      bizDetails(),
      h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.back() }, t('close')),
    )
    return { el: ui.el }
  }
}

// 회사 정보 항목 [라벨 키, COMPANY_INFO 키]
const COMPANY_ROWS = [
  ['coName', 'name'],
  ['coCeo', 'ceo'],
  ['coBizNo', 'bizNo'],
  ['coMailOrderNo', 'mailOrderNo'],
  ['coAddr', 'address'],
  ['coPhone', 'phone'],
  ['coEmail', 'email'],
]

// 사업자 정보: 눈에 띄지 않는 접힘 토글(기본 닫힘). 이메일은 연락 수단이라 따로 숨기지 않는다.
function bizDetails() {
  const rows = COMPANY_ROWS.filter(([, k]) => k !== 'email' && String(COMPANY_INFO[k] || '').trim()).map(([label, k]) =>
    h('div', { class: 'biz-row' }, h('span', {}, t(label)), h('b', {}, String(COMPANY_INFO[k]).trim())),
  )
  if (!rows.length) return null
  return h('details', { class: 'biz-details' }, h('summary', {}, t('contactCompany')), h('div', { class: 'biz-body' }, rows))
}

function companyPopup(ctx) {
  return () => {
    const rows = COMPANY_ROWS.filter(([, k]) => String(COMPANY_INFO[k] || '').trim()).map(([label, k]) =>
      h('div', { class: 'info-item' }, h('small', {}, t(label)), h('b', {}, String(COMPANY_INFO[k]).trim())),
    )
    const ui = popupShell(
      { title: t('contactCompany'), tone: 'purple', onBackdrop: () => ctx.nav.back(), cls: 'settings-sheet' },
      rows.length ? h('div', { class: 'info-list' }, rows) : h('p', { class: 'pp-body info-empty' }, t('companySoon')),
      h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: () => ctx.nav.back() }, t('close')),
    )
    return { el: ui.el }
  }
}

function licensesPopup(ctx) {
  return () => {
    const items = LICENSES.map((l) =>
      h(
        'div',
        { class: 'info-item' },
        h('b', {}, l.name),
        h('small', {}, `${t('ossLicense')}: ${l.license}${l.verified ? '' : ' [확인 필요]'}`),
        l.copyright ? h('small', {}, l.copyright) : null,
        h('small', {}, l.url),
      ),
    )
    const ui = popupShell(
      { title: t('contactOss'), tone: 'purple', onBackdrop: () => ctx.nav.back(), cls: 'settings-sheet' },
      h('p', { class: 'pp-body' }, t('ossLead')),
      h('div', { class: 'info-list' }, items),
      h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: () => ctx.nav.back() }, t('close')),
    )
    return { el: ui.el }
  }
}

let registered = false
export function registerContactScreens(ctx) {
  if (registered) return
  registered = true
  ctx.nav.register('contact', { kind: 'popup', create: contactPopup(ctx) })
  ctx.nav.register('company', { kind: 'popup', create: companyPopup(ctx) })
  ctx.nav.register('licenses', { kind: 'popup', create: licensesPopup(ctx) })
}
