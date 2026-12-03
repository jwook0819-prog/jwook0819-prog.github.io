// 퀘스트 화면: [일일] [업적] 탭. 일일 = 카드 3장 + 3개 완료 보너스, 업적 = 분류별 현재 단계 한 줄.
import { h, icon } from '../ui/dom.js?v=34'
import { t } from '../ui/i18n.js?v=34'
import { onTick } from '../ui/ticker.js?v=34'
import { pageHead } from '../ui/page.js?v=34'
import * as Q from '../quests.js?v=34'
import { holdReason } from '../clock.js?v=34'
import * as W from '../weekly.js?v=34'
import * as store from '../storage.js?v=34'
import { SERVER_ON } from '../server/config.js?v=34'

const ICON_BY_KIND = { drop: 'claw', dolls: 'gift', grade1: 'star', grade2: 'star', grade3: 'crown', kinds: 'book', grab2: 'claw', clear: 'quest', clearNoCont: 'quest' }
const ICON_BY_WEEKLY = { attend: 'clock', dolls: 'gift', clear: 'quest', drop: 'claw', ads: 'coin', kinds: 'book' }
const ICON_BY_ACHV = { dolls: 'gift', stages: 'quest', dex: 'book', stars: 'star', countries: 'globe', drops: 'claw' }

export function questsScreen(ctx) {
  return () => {
    const head = pageHead(ctx, t('quest'), { tone: 'pink' })
    let tab = 'daily'
    const tabBtn = (key, label) => h('button', { type: 'button', class: 'pg-tab', 'data-tab': key, onclick: () => setTab(key) }, label, h('i', { class: 'dot' }))
    const tabDaily = tabBtn('daily', t('tabDaily'))
    const tabWeekly = SERVER_ON ? null : tabBtn('weekly', t('tabWeekly')) // 주간은 로컬 모드 전용
    const tabAchv = tabBtn('achv', t('tabAchv'))
    const tabs = h('div', { class: 'pg-tabs' }, tabDaily, tabWeekly, tabAchv)
    const body = h('div', { class: 'pg-body' })
    const root = h('div', { class: 'pg pg-quests' }, head.el, tabs, body)

    function bar(value, target) {
      return h('div', { class: 'qc-bar' }, h('div', { class: 'qc-fill', style: `width:${Math.round((Math.min(value, target) / target) * 100)}%` }), h('span', { class: 'qc-num num' }, `${Math.min(value, target)}/${target}`))
    }

    // 카드 한 장: 아이콘 · 설명 · 진행 막대 · 보상 + [받기]. 카드를 누르면(받기 버튼 제외) 상세 팝업이 뜬다
    function card({ ico, text, value, target, reward, ready, claimed, onClaim, cls = '', onOpen }) {
      const btn = h(
        'button',
        { type: 'button', class: `btn qc-btn${ready ? ' btn-primary' : ' btn-sub'}`, disabled: !ready, onclick: onClaim },
        claimed ? h('span', { class: 'qc-check' }) : null,
        claimed ? t('claimed') : t('claim'),
      )
      return h(
        'div',
        {
          class: `qcard${ready ? ' ready' : ''}${claimed ? ' claimed' : ''} ${cls}`.trim(),
          onclick: onOpen ? (e) => { if (!e.target.closest('.qc-btn')) onOpen() } : null,
        },
        h('div', { class: 'qc-ico' }, icon(ico)),
        h('div', { class: 'qc-main' }, h('div', { class: 'qc-text' }, text), value == null ? null : bar(value, target)),
        h('div', { class: 'qc-side' }, h('div', { class: 'qc-reward' }, icon('coin'), h('b', { class: 'num' }, `+${reward}`)), btn),
      )
    }

    function claimToast(n) {
      if (n > 0) ctx.toast(t('gotCoins', { n }))
    }

    // 받기: 로컬 모드는 즉시 숫자, 서버 모드는 Promise (서버가 확인해 지급). 처리 중에는 중복 입력을 막는다
    let busy = false
    function doClaim(fn) {
      if (busy) return
      const r = fn()
      if (r && typeof r.then === 'function') {
        busy = true
        r.then(claimToast, (e) => ctx.toast(e && e.code === 'offline' ? t('srvNeedOnline') : t('srvError'))).finally(() => {
          busy = false
          render()
        })
        return
      }
      claimToast(r)
      render()
    }

    function resetLabel() {
      const mins = Q.minutesToReset()
      return mins >= 60 ? t('resetIn', { h: Math.floor(mins / 60), m: mins % 60 }) : t('resetInM', { m: mins })
    }

    let heldShown = null // 마지막으로 그린 시간 보상 보류 상태
    function renderDaily() {
      const list = Q.dailyList()
      const bonus = Q.bonusState()
      heldShown = holdReason()
      body.replaceChildren(
        ...(heldShown ? [h('p', { class: 'clock-line' }, t(heldShown === 'clock' ? 'clockFixLong' : 'clockNetLong'))] : []), // 보류가 아닐 때 null 을 넣으면 "null" 글자가 보인다
        h('div', { class: 'qd-top' }, h('b', { class: 'num qd-goal' }, t('todayGoal', { n: list.filter((r) => r.claimed).length })), h('span', { class: 'qd-reset' }, icon('clock'), resetLabel())),
        ...list.map((r) =>
          card({
            ico: ICON_BY_KIND[r.kind],
            text: t(`q_${r.kind}`, { n: r.target }),
            value: r.progress,
            target: r.target,
            reward: r.reward,
            ready: r.ready,
            claimed: r.claimed,
            onClaim: () => doClaim(() => Q.claimDaily(r.slot)),
            onOpen: () => ctx.nav.push('questDetail', { source: 'daily', slot: r.slot }),
          }),
        ),
        card({
          ico: 'gift',
          text: t('bonusTitle'),
          value: bonus.got,
          target: 3,
          reward: bonus.reward,
          ready: bonus.ready,
          claimed: bonus.claimed,
          cls: 'bonus',
          onClaim: () => doClaim(() => Q.claimBonus()),
        }),
      )
    }

    function weekResetLabel() {
      const mins = W.minutesToWeekReset()
      if (mins >= 1440) return t('resetInD', { d: Math.floor(mins / 1440), h: Math.floor((mins % 1440) / 60) })
      return mins >= 60 ? t('resetIn', { h: Math.floor(mins / 60), m: mins % 60 }) : t('resetInM', { m: mins })
    }
    function renderWeekly() {
      const list = W.weeklyList()
      heldShown = holdReason()
      body.replaceChildren(
        ...(heldShown ? [h('p', { class: 'clock-line' }, t(heldShown === 'clock' ? 'clockFixLong' : 'clockNetLong'))] : []), // 보류가 아닐 때 null 을 넣으면 "null" 글자가 보인다
        h('div', { class: 'qd-top' }, h('b', { class: 'num qd-goal' }, t('weekGoal', { n: list.filter((r) => r.claimed).length, m: list.length })), h('span', { class: 'qd-reset' }, icon('clock'), weekResetLabel())),
        ...list.map((r) =>
          card({
            ico: ICON_BY_WEEKLY[r.kind],
            text: t(r.id, { n: r.target }),
            value: r.progress,
            target: r.target,
            reward: r.reward,
            ready: r.ready,
            claimed: r.claimed,
            onClaim: () => doClaim(() => W.claimWeekly(r.id)),
            onOpen: () => ctx.nav.push('questDetail', { source: 'weekly', id: r.id }),
          }),
        ),
      )
    }

    function renderAchv() {
      body.replaceChildren(
        ...Q.achievementRows().map((r) => {
          if (r.done) {
            return h(
              'div',
              { class: 'qcard claimed', onclick: () => ctx.nav.push('questDetail', { source: 'achv', key: r.key }) },
              h('div', { class: 'qc-ico' }, icon(ICON_BY_ACHV[r.key])),
              h('div', { class: 'qc-main' }, h('div', { class: 'qc-text' }, t(`ac_${r.key}`)), h('div', { class: 'qc-sub' }, t('achvDone'))),
              h('div', { class: 'qc-side' }, h('span', { class: 'qc-check big' })),
            )
          }
          return card({
            ico: ICON_BY_ACHV[r.key],
            text: t(`a_${r.key}`, { n: r.target }),
            value: r.value,
            target: r.target,
            reward: r.reward,
            ready: r.ready,
            claimed: false,
            onClaim: () => doClaim(() => Q.claimAchievement(r.key)),
            onOpen: () => ctx.nav.push('questDetail', { source: 'achv', key: r.key }),
          })
        }),
      )
    }

    function dots() {
      tabDaily.classList.toggle('has', Q.dailyList().some((r) => r.ready) || Q.bonusState().ready)
      if (tabWeekly) tabWeekly.classList.toggle('has', W.hasClaimableWeekly())
      tabAchv.classList.toggle('has', Q.achievementRows().some((r) => r.ready))
    }

    function render() {
      tabDaily.classList.toggle('on', tab === 'daily')
      if (tabWeekly) tabWeekly.classList.toggle('on', tab === 'weekly')
      tabAchv.classList.toggle('on', tab === 'achv')
      if (tab === 'daily') renderDaily()
      else if (tab === 'weekly') renderWeekly()
      else renderAchv()
      dots()
    }
    function setTab(k) {
      tab = k
      body.scrollTop = 0
      render()
    }

    let off = () => {}
    let lastDate = ''
    return {
      el: root,
      show() {
        Q.ensureToday()
        W.ensureWeek()
        lastDate = Q.localDate()
        render()
        head.cbar.update()
        off = onTick(() => {
          // 자정이 지나면 새 날 퀘스트로 바꾸고, 남은 시간 표시만 갱신 (누르는 중인 버튼을 다시 그리지 않게)
          Q.ensureToday()
          const wkBefore = store.get().weekly.week
          W.ensureWeek()
          if (tab !== 'achv' && holdReason() !== heldShown) render()
          else if (tab === 'weekly' && store.get().weekly.week !== wkBefore) render()
          else if (Q.localDate() !== lastDate) {
            lastDate = Q.localDate()
            render()
          } else if (tab !== 'achv') {
            const el = body.querySelector('.qd-reset')
            if (el) el.lastChild.textContent = tab === 'weekly' ? weekResetLabel() : resetLabel()
          }
        })
      },
      hide: () => off(),
      relabel: () => {
        head.titleEl.textContent = t('quest')
        tabDaily.firstChild.textContent = t('tabDaily')
        if (tabWeekly) tabWeekly.firstChild.textContent = t('tabWeekly')
        tabAchv.firstChild.textContent = t('tabAchv')
        render()
      },
      destroy() {
        off()
        head.cbar.destroy()
      },
    }
  }
}
