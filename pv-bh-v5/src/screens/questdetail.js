// 퀘스트 상세 팝업: 일일·주간 카드나 업적 줄을 누르면 뜬다. "어떻게 하면 올라가는지"(팁)와
// 업적은 "다음 단계 미리보기"를 더해 카드에 없던 정보를 보여준다. 받기 버튼도 여기서 그대로 처리
// (처리 후 팝업을 닫으면 밑의 quests.js show() 가 다시 그려 카드도 같이 갱신된다 — 별도 동기화 불필요).
import { h, icon } from '../ui/dom.js?v=27'
import { t } from '../ui/i18n.js?v=27'
import { popupShell } from '../ui/popup.js?v=27'
import * as Q from '../quests.js?v=27'
import * as W from '../weekly.js?v=27'

const ICON_BY_KIND = { drop: 'claw', dolls: 'gift', grade1: 'star', grade2: 'star', grade3: 'crown', kinds: 'book', grab2: 'claw', clear: 'quest', clearNoCont: 'quest' }
const ICON_BY_WEEKLY = { attend: 'clock', dolls: 'gift', clear: 'quest', drop: 'claw', ads: 'coin', kinds: 'book' }
const ICON_BY_ACHV = { dolls: 'gift', stages: 'quest', dex: 'book', stars: 'star', countries: 'globe', drops: 'claw' }

export function questDetailPopup(ctx) {
  return ({ source, slot, id, key }) => {
    let busy = false
    // nav.js 가 el 에 직접 'popup'/'show' 클래스를 붙인다 — popupShell 이 만든 .popup-root 자체를
    // el 로 써야 한다(한 번 더 감싸면 그 클래스가 안쪽 .popup-root 까지 안 내려가 안 보이게 된다).
    // 내용은 매번 sheet 안쪽만 다시 그린다(el 자체는 바뀌지 않음).
    const shell = popupShell({ onBackdrop: () => ctx.nav.back(), cls: 'qdp-sheet' })

    // 지금 상태를 매번 새로 읽는다(팝업을 띄워 둔 채 진행이 바뀔 일은 거의 없지만, 여는 시점 값이 항상 맞게)
    function readRow() {
      if (source === 'daily') {
        const row = Q.dailyList()[slot]
        return { ...row, ico: ICON_BY_KIND[row.kind], text: t(`q_${row.kind}`, { n: row.target }), tip: t(`qtip_${row.kind}`) }
      }
      if (source === 'weekly') {
        const row = W.weeklyList().find((r) => r.id === id)
        return { ...row, ico: ICON_BY_WEEKLY[row.kind], text: t(row.id, { n: row.target }), tip: t(`qtip_${row.kind}`) }
      }
      const a = Q.ACHIEVEMENTS.find((x) => x.key === key)
      const row = Q.achievementRow(a)
      const nextTier = !row.done && row.tier + 1 < row.total ? a.tiers[row.tier + 1] : null
      return { ...row, ico: ICON_BY_ACHV[key], text: row.done ? t(`ac_${key}`) : t(`a_${key}`, { n: row.target }), tip: t(`qtip_ac_${key}`), nextTier, achv: true }
    }

    function doClaim(fn) {
      if (busy) return
      busy = true
      const r = fn()
      const after = (n) => {
        busy = false
        if (n > 0) ctx.toast(t('gotCoins', { n }))
        ctx.nav.back() // 닫으면 quests.js show() 가 다시 그려 카드도 같이 새로 고침
      }
      if (r && typeof r.then === 'function') {
        r.then(after, (e) => {
          busy = false
          ctx.toast(e && e.code === 'offline' ? t('srvNeedOnline') : t('srvError'))
        })
      } else after(r)
    }

    function claimFn() {
      if (source === 'daily') return () => Q.claimDaily(slot)
      if (source === 'weekly') return () => W.claimWeekly(id)
      return () => Q.claimAchievement(key)
    }

    function render() {
      const row = readRow()
      const cur = row.value ?? row.progress
      const pct = row.target ? Math.min(100, Math.round((Math.min(cur, row.target) / row.target) * 100)) : 100
      const btn = row.done
        ? null
        : h(
            'button',
            { type: 'button', class: `btn qdp-btn${row.ready ? ' btn-primary' : ' btn-sub'}`, disabled: !row.ready || busy, onclick: () => doClaim(claimFn()) },
            row.claimed ? t('claimed') : t('claim'),
          )
      shell.sheet.replaceChildren(
        ...[
          h('div', { class: `ribbon tone-${row.achv ? 'pink' : 'mint'}` }, h('span', {}, row.text)),
          h('div', { class: 'qdp-ico' }, icon(row.ico)),
          row.target
            ? h('div', { class: 'qdp-bar-wrap' }, h('div', { class: 'qc-bar qdp-bar' }, h('div', { class: 'qc-fill', style: `width:${pct}%` }), h('span', { class: 'qc-num num' }, `${Math.min(cur, row.target)}/${row.target}`)))
            : null,
          h('p', { class: 'qdp-tip' }, h('span', { class: 'qdp-tip-emoji' }, '💡'), h('span', {}, row.tip)),
          row.done
            ? h('div', { class: 'qdp-done' }, icon('star'), t('achvDone'))
            : h('div', { class: 'qdp-reward' }, h('small', {}, t('questReward')), h('div', { class: 'qc-reward qdp-reward-num' }, icon('coin'), h('b', { class: 'num' }, `+${row.reward}`))),
          row.nextTier ? h('div', { class: 'qdp-next' }, icon('coin'), t('nextTier', { n: row.nextTier.target, r: row.nextTier.reward })) : null,
          btn,
          h('button', { type: 'button', class: 'btn btn-sub qdp-close', onclick: () => ctx.nav.back() }, t('close')),
        ].filter(Boolean),
      )
    }

    return {
      el: shell.el,
      show: render,
      relabel: render,
    }
  }
}
