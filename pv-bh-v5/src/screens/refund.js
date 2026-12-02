// 약관·정책 / 구매·환불 안내 / 환불 신청서 화면 (설정 > 도움말·정보 > 약관·정책 안내 > 구매·환불 안내 > 환불 신청서)
//   'legalinfo'  = 개인정보처리방침·이용약관 링크 + [구매·환불 안내] 들어가기
//   'refundinfo' = 짧은 안내 + [환불 신청서] + 환불정책 링크
//   'refundform' = 구매 건·사유 선택 → 앱이 요건을 먼저 확인 → 요건이 맞을 때만 접수 메일이 만들어진다 (checkRefund, refundCheck.js)
//   요건이 안 맞아도 결제 오류·중복 결제 / 미성년자 결제 사유는 사람이 확인하도록 접수된다 (법정 사유는 자동으로 걸러내지 않는다)
import { h } from '../ui/dom.js?v=16'
import { t } from '../ui/i18n.js?v=16'
import { popupShell } from '../ui/popup.js?v=16'
import { getPurchaseLog, getPaidLots, getLostLots, getAppUserId } from '../iap.js?v=16'
import { IAP_PRODUCTS } from '../iapConfig.js?v=16'
import { buildRefundMailto, buildRefundText, SUPPORT_EMAIL, TERMS_URL, REFUND_URL, PRIVACY_URL } from '../supportConfig.js?v=16'
import { checkRefund } from '../refundCheck.js?v=16'
import { usedAtFor } from '../usage.js?v=16'
import * as store from '../storage.js?v=16'
import { openMail, copyText } from './contact.js?v=16'
import { productLabel } from './purchases.js?v=16'

const REASONS = [
  ['change', 'rfReasonChange'],
  ['error', 'rfReasonError'],
  ['minor', 'rfReasonMinor'],
  ['defect', 'rfReasonDefect'],
  ['etc', 'rfReasonEtc'],
]
const pad = (n) => String(n).padStart(2, '0')
const fmtDate = (at) => {
  const d = new Date(at)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// 약관·정책 안내: 설정 > 도움말·정보 > [약관·정책 안내] 안쪽. 방침·이용약관 링크와 [구매·환불 안내] 들어가기만 둔다 (환불 신청서는 한 단계 더 안쪽)
function legalPopup(ctx) {
  return () => {
    const link = (key, url) => h('button', { type: 'button', class: `btn btn-sub pp-btn${url ? '' : ' soon'}`, onclick: () => (url ? window.open(url, '_blank') : ctx.toast(t('setLinkSoon'))) }, t(key))
    const ui = popupShell(
      { title: t('lgTitle'), tone: 'purple', onBackdrop: () => ctx.nav.back(), cls: 'settings-sheet' },
      link('setPrivacy', PRIVACY_URL),
      link('setTerms', TERMS_URL),
      h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.push('refundinfo') }, t('setBuyInfo')),
      h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.back() }, t('close')),
    )
    return { el: ui.el }
  }
}

function infoPopup(ctx) {
  return () => {
    const link = (key, url) => h('button', { type: 'button', class: `btn btn-sub pp-btn${url ? '' : ' soon'}`, onclick: () => (url ? window.open(url, '_blank') : ctx.toast(t('setLinkSoon'))) }, t(key))
    const ui = popupShell(
      { title: t('biTitle'), tone: 'purple', onBackdrop: () => ctx.nav.back(), cls: 'settings-sheet' },
      h('p', { class: 'pp-body' }, t('biBody')),
      h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: () => ctx.nav.push('refundform', {}) }, t('biForm')),
      link('setRefund', REFUND_URL),
      h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.back() }, t('close')),
    )
    return { el: ui.el }
  }
}

function formPopup(ctx) {
  return (params) => {
    const log = getPurchaseLog()
    const lots = new Map(getPaidLots().map((l) => [l.orderId, l]))
    const lost = new Set(getLostLots().map((l) => l.orderId))
    const isCoin = (id) => IAP_PRODUCTS.some((p) => p.id === id && p.type === 'consumable')
    let idx = Math.max(0, log.findIndex((e) => e.orderId === (params && params.orderId)))
    let reason = 'change'
    let agree = false
    let busy = false

    const orderSel = h('select', { class: 'rf-select' }, log.map((e, i) => h('option', { value: String(i) }, `${productLabel(e.id)} · ${fmtDate(e.at)}`)))
    orderSel.value = String(idx)
    orderSel.addEventListener('change', () => {
      idx = Number(orderSel.value)
      update()
    })
    const reasonSel = h('select', { class: 'rf-select' }, REASONS.map(([v, k]) => h('option', { value: v }, t(k))))
    reasonSel.addEventListener('change', () => {
      reason = reasonSel.value
      update()
    })
    const chk = h('input', { type: 'checkbox', class: 'rf-chk' })
    chk.addEventListener('change', () => {
      agree = chk.checked
      update()
    })
    const result = h('p', { class: 'rf-result' })
    const send = h('button', { type: 'button', class: 'btn btn-primary pp-btn rf-send' }, t('rfSend'))
    const copyBtn = h('button', { type: 'button', class: 'btn btn-sub pp-btn rf-copy' }, t('rfCopy'))
    const preview = h('textarea', { class: 'rf-preview', readonly: '', rows: '5', 'aria-label': t('rfPreview') })
    const addrBtn = h('button', { type: 'button', class: 'rf-addr-btn' }, t('rfAddrCopy'))
    let userId = '-'
    getAppUserId().then((u) => { userId = u || '-'; if (log.length) update() }, () => {})

    const usedAtOf = (e) => (e && !isCoin(e.id) ? usedAtFor(e.id, e.at, store.get().usage) : 0) // 권리형의 사용 시작 시각(구매 시각 이후 기록만)
    function verdict() {
      const e = log[idx]
      return checkRefund({ entry: e, lot: e ? lots.get(e.orderId) : null, lost: e ? lost.has(e.orderId) : false, coin: e ? isCoin(e.id) : false, reason, usedAt: usedAtOf(e) })
    }
    function update() {
      const v = verdict()
      result.textContent = t(v.code)
      result.className = `rf-result ${v.ok ? 'ok' : 'no'}`
      const can = v.ok && agree && !busy
      for (const b of [send, copyBtn]) {
        b.disabled = !can
        b.classList.toggle('disabled', !can)
      }
      const e = log[idx]
      preview.value = e ? buildRefundText(formData(v, e)) : ''
    }
    // 메일과 복사가 같은 양식을 쓴다
    function formData(v, e) {
      const lot = lots.get(e.orderId)
      return {
        version: ctx.version,
        userId,
        orderId: e.orderId,
        productLabel: productLabel(e.id),
        boughtAt: e.at,
        reasonLabel: t(REASONS.find((r) => r[0] === reason)[1]),
        verdictLabel: t(v.code),
        bought: lot ? lot.bought : 0,
        left: lot ? lot.left : 0,
        usedAt: usedAtOf(e),
      }
    }
    copyBtn.addEventListener('click', async () => {
      const v = verdict()
      const e = log[idx]
      if (busy || !v.ok || !agree || !e) return
      const ok = await copyText(buildRefundText(formData(v, e)))
      ctx.toast(ok ? t('rfCopied', { mail: SUPPORT_EMAIL }) : t('rfCopyFail'))
    })
    addrBtn.addEventListener('click', async () => {
      const ok = await copyText(SUPPORT_EMAIL)
      ctx.toast(ok ? t('rfAddrCopied') : t('contactMailFail', { mail: SUPPORT_EMAIL }))
    })
    send.addEventListener('click', async () => {
      const v = verdict()
      const e = log[idx]
      if (busy || !v.ok || !agree || !e) return
      busy = true
      update()
      try {
        userId = await getAppUserId()
        const url = buildRefundMailto(formData(v, e))
        await openMail(ctx, null, url)
      } catch {
        // 메일 열기 실패는 조용히 (다시 누를 수 있다)
      }
      busy = false
      update()
    })

    const body = log.length
      ? [
          h('label', { class: 'rf-label' }, t('rfOrder')),
          orderSel,
          h('label', { class: 'rf-label' }, t('rfReason')),
          reasonSel,
          result,
          h('label', { class: 'rf-agree' }, chk, h('span', {}, t('rfAgree'))),
          send,
          copyBtn,
          h('label', { class: 'rf-label' }, t('rfPreview')),
          preview,
          h('div', { class: 'rf-addr' }, h('span', { class: 'rf-addr-txt' }, `${t('rfTo')}: ${SUPPORT_EMAIL}`), addrBtn),
        ]
      : [h('p', { class: 'pp-body pur-empty' }, t('purEmpty'))]
    const ui = popupShell(
      { title: t('rfTitle'), tone: 'purple', onBackdrop: () => ctx.nav.back(), cls: 'settings-sheet' },
      ...body,
      h('p', { class: 'pur-note' }, t('rfNote')),
      h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.back() }, t('close')),
    )
    if (log.length) update()
    return { el: ui.el }
  }
}

let registered = false
export function registerRefundScreens(ctx) {
  if (registered) return
  registered = true
  ctx.nav.register('legalinfo', { kind: 'popup', create: legalPopup(ctx) })
  ctx.nav.register('refundinfo', { kind: 'popup', create: infoPopup(ctx) })
  ctx.nav.register('refundform', { kind: 'popup', create: formPopup(ctx) })
}
