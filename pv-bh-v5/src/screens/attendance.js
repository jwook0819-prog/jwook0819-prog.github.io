// 일일 출석 팝업: 실제 한 달 달력(7열 격자). 위에 이번 달 제목·출석 일수, 받은 날은 도장, 오늘 칸 반짝, 7·14·21·28일 주간 선물 상자(받음/대기/놓침), 말일 큰 월 개근 상자, [받기]. 홈에 처음 올 때 하루 1회 자동으로 뜨고, 상점 무료 코인 탭에서도 열 수 있다.
import { h, icon } from '../ui/dom.js?v=37'
import { t, getLang } from '../ui/i18n.js?v=37'
import { popupShell } from '../ui/popup.js?v=37'
import { attendanceView, claimAttendance, shouldNudgePlus, markNudgeDismissed } from '../attendance.js?v=37'

// QA 이슈#4: 스페인어·아랍어는 attMonthTitle 이 {mn}(월 이름)을 쓰도록 바꿔서, 숫자만 나오던 문제를 해결한다.
// 한국어·일본어·중국어(번체)는 "{m}월" 형식이 자연스러워 그대로 두고, 영어는 기존 MONTHS 그대로 쓴다.
const MONTHS = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  pt: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
}
const monthName = (m) => (MONTHS[getLang()] || MONTHS.en)[m - 1]

export function attendancePopup(ctx) {
  return () => {
    const grid = h('div', { class: 'att-grid' })
    const info = h('p', { class: 'pp-body att-info' })
    const btn = h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: onBtn })
    const head = h('div', { class: 'att-head' }) // 이번 달 제목 + N일 출석
    const weekInfo = h('p', { class: 'att-weekinfo' }) // 7·14·21·28일 주간 선물 안내
    const monthBox = h('p', { class: 'att-monthbox' }) // 월 개근 큰 선물 (개근 중 / 받음 / 놓침)
    const note = h('p', { class: 'att-note', hidden: true }) // 오늘 받으면 개근이 이어져요
    const plusTag =h('p', { class: 'att-plus-tag', hidden: true }, t('attPlusOn')) // 플러스 적용 중 표시
    const nudge = h('div', { class: 'att-nudge', hidden: true }) // 광고 제거 구매자용 작은 추천 (닫으면 7일간 숨김)
    const ui = popupShell({ title: t('attTitle'), tone: 'gold', onBackdrop: () => ctx.nav.back(), cls: 'att-sheet' }, head, info, grid, weekInfo, monthBox, note, plusTag, btn, nudge)
    let busy = false
    let nudgeOn = false

    function renderNudge() {
      nudge.hidden = !nudgeOn
      if (!nudgeOn) return
      nudge.replaceChildren(
        h('span', { class: 'att-nudge-text' }, t('attNudge')),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-sub att-nudge-go',
            onclick: () => {
              markNudgeDismissed() // 보러 간 뒤에도 7일은 다시 안 띄운다
              ctx.nav.back()
              setTimeout(() => ctx.nav.push('shop', { tab: 2 }), 30)
            },
          },
          t('attNudgeGo'),
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'att-nudge-x',
            'aria-label': t('close'),
            onclick: () => {
              markNudgeDismissed()
              nudgeOn = false
              renderNudge()
            },
          },
          '✕',
        ),
      )
    }

    function render(party = false) {
      const v = attendanceView()
      head.replaceChildren(
        h('b', { class: 'att-month' }, t('attMonthTitle', { m: v.month, mn: monthName(v.month) })),
        h('span', { class: 'att-count' }, v.missed === 0 ? `🔥 ${t('attCount', { n: v.count })}` : t('attCountMiss', { n: v.count, k: v.missed })),
      )
      grid.classList.toggle('party', party === true)
      grid.replaceChildren(
        ...v.cells.map((c) => {
          const glyph = c.gift ? h('span', { class: `att-gift ${c.kind === 'month' ? 'huge' : ''}`, 'aria-hidden': 'true' }, '🎁') : c.state === 'missed' ? h('span', { class: 'att-x', 'aria-hidden': 'true' }, '–') : icon('coin')
          return h(
            'div',
            { class: `att-cell ${c.state}${c.gift ? ` gift-${c.gift}` : ''}${c.kind === 'month' ? ' monthbox' : ''}` },
            h('small', {}, String(c.d)),
            glyph,
            c.state === 'got' && h('span', { class: 'att-stamp', 'aria-hidden': 'true' }, '✓'),
          )
        }),
      )
      weekInfo.textContent = `🎁 ${t('attWeekInfo', { n: v.weekBonus })}`
      const mg = v.monthGift
      monthBox.className = `att-monthbox ${mg}`
      monthBox.textContent = `🎁 ${mg === 'got' ? t('attMonthGot', { n: v.monthBonus }) : mg === 'missed' ? t('attMonthMiss', { n: v.monthBonus }) : t('attMonthOn', { n: v.monthBonus })}`
      note.hidden = !(v.can && v.perfect)
      note.textContent = t('attKeep')
      info.textContent = v.can ? t('attBody', { n: v.reward }) : v.hold ? t(v.hold === 'clock' ? 'clockFix' : 'clockNet') : t('attDone')
      plusTag.hidden = !v.plus
      renderNudge()
      btn.textContent = v.can ? t('attClaim') : t('ok')
    }

    function onBtn() {
      if (busy) return
      if (!attendanceView().can) return ctx.nav.back()
      busy = true
      const r = claimAttendance() // 받을 수 있는 상태에서만 지급 (하루 1회, 같은 날 두 번 눌러도 1회)
      busy = false
      if (!r) return ctx.nav.back()
      ctx.toast(t('attGot', { n: r.coins }) + (r.month ? ` ${t('attGotMonth')}` : r.weekly ? ` ${t('attGotWeek')}` : ''))
      render(r.weekly || r.month)
    }

    return {
      el: ui.el,
      show() {
        nudgeOn = shouldNudgePlus() // 닫기(✕)를 누르기 전까지는 열 때마다 보이고, 누르면 7일 숨김
        render()
      },
      relabel: () => render(),
    }
  }
}
