// 나라 클리어 연출(전체 화면 팝업): 여권이 열리고 → 도장 쾅 → 보상 코인 → 다음 섬 해금 안내 → [계속] → 세계 지도(다음 섬이 구름을 걷고 열림).
// 보상은 연출을 시작하는 순간 1회만 지급·저장한다. [건너뛰기]·뒤로 가기 = 보상은 그대로 두고 바로 닫기(도장은 본 것으로 기록)
import * as store from '../storage.js?v=33'
import { h, icon, vibrate } from '../ui/dom.js?v=33'
import { t, pick } from '../ui/i18n.js?v=33'
import { COUNTRIES, countryIndex, payClearReward, markStamped } from '../world.js?v=33'

export function countryClearPopup(ctx) {
  return ({ country = 'korea' }) => {
    const idx = countryIndex(country)
    const cdef = COUNTRIES[idx]
    const next = COUNTRIES[idx + 1]
    const timers = []
    let paid = false

    const burst = Array.from({ length: 8 }, (_, i) => h('i', { class: 'cc-spark', style: `--a:${i * 45}deg` }))
    const stamp = h(
      'div',
      { class: 'cc-stamp' },
      h('div', { class: 'cc-stamp-in' }, h('b', {}, pick(cdef.name).toUpperCase()), h('span', {}, t('ccStamp')), icon('star')),
    )
    const passport = h(
      'div',
      { class: 'cc-passport' },
      h('div', { class: 'cc-cover' }, h('span', {}, 'PASSPORT')),
      h('div', { class: 'cc-page' }, h('div', { class: 'cc-page-title' }, pick(cdef.name)), h('div', { class: 'cc-lines' }, h('i'), h('i'), h('i')), stamp, burst),
    )
    const reward = h('div', { class: 'cc-reward' }, h('small', {}, t('ccReward')), h('div', { class: 'cc-coin' }, icon('coin'), h('b', { class: 'num' }, `+${cdef.clearReward}`)))
    const nextLine = next ? h('div', { class: 'cc-next' }, icon('globe'), t('ccNext', { c: pick(next.name) })) : idx === COUNTRIES.length - 1 ? h('div', { class: 'cc-next' }, icon('star'), t('ccAll')) : null

    const finish = (toWorld) => {
      markStamped(country)
      if (toWorld && next) ctx.nav.replaceTop('world', { unlock: next.id })
      else ctx.nav.back()
    }
    const skip = h('button', { type: 'button', class: 'cc-skip', onclick: () => finish(true) }, t('ccSkip'))
    const go = h('button', { type: 'button', class: 'btn btn-primary cc-go', onclick: () => finish(true) }, t('ccContinue'))
    const root = h(
      'div',
      { class: 'popup-root cc' },
      h('div', { class: 'backdrop' }),
      skip,
      h('div', { class: 'cc-card' }, h('div', { class: 'cc-title' }, t('ccTitle', { c: pick(cdef.name) })), passport, reward, nextLine, go),
    )

    return {
      el: root,
      show({ resumed }) {
        if (resumed) return
        if (!paid) {
          paid = true
          // 이전에 연출 도중 앱이 꺼져 보상은 이미 받았는데 도장만 못 찍은 경우: 같은 '+N' 을 다시 보여 주지 않는다
          const rec = store.get().countries[country]
          if (rec && rec.rewarded) reward.style.display = 'none'
          const p = payClearReward(country) // 연출 시작 시점에 지급·저장 (이미 받았으면 0). 서버 모드에서는 Promise — 실패해도 다음 앱 시작 때 자동으로 다시 받는다
          if (p && typeof p.catch === 'function') p.catch((e) => ctx.toast(e && e.code === 'offline' ? t('srvNeedOnline') : t('srvError')))
        }
        root.classList.add('play')
        timers.push(setTimeout(() => vibrate([60, 30, 90], store.get().settings.vibration), 1250))
      },
      destroy() {
        timers.forEach(clearTimeout)
        markStamped(country)
      },
    }
  }
}
