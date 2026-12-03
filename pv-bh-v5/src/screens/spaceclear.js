// 행성 완전 정복 연출(전체 화면 팝업): countryclear.js 와 같은 구조(여권 → 탐사일지로 재단장)를 그대로 재사용한다.
// 2026-11-16 QA 지적: 보스(마지막 스테이지)를 처음 깨도 이걸 "행성을 정복했다"고 기록·축하하는 연출이 전혀 없었다
// (나라는 여권 도장+보상 코인+다음 나라 안내가 뜨는데 우주는 평범한 클리어 팝업 하나로 끝남). 보상은 연출 시작 시점에 1회만 지급·저장한다.
import * as store from '../storage.js?v=33'
import { h, icon, vibrate } from '../ui/dom.js?v=33'
import { t, pick } from '../ui/i18n.js?v=33'
import { SPACE_PLANETS, SPACE_PLANET_IDS, spacePayClearReward, spaceMarkStamped } from '../stages/space.js?v=33'
import { requestSpaceAutoFly } from './spacemap.js?v=33'

const PLANET_EMOJI = { moon: '🌙', mars: '🔴', jupiter: '🟠', saturn: '🪐' }

export function spaceClearPopup(ctx) {
  return ({ planet = 'moon' }) => {
    const meta = SPACE_PLANETS[planet]
    const idx = SPACE_PLANET_IDS.indexOf(planet)
    const next = SPACE_PLANET_IDS[idx + 1]
    const timers = []
    let paid = false

    const burst = Array.from({ length: 8 }, (_, i) => h('i', { class: 'cc-spark', style: `--a:${i * 45}deg` }))
    const stamp = h(
      'div',
      { class: 'cc-stamp' },
      h('div', { class: 'cc-stamp-in' }, h('b', {}, pick(meta.name).toUpperCase()), h('span', {}, t('spClearStamp')), icon('star')),
    )
    const passport = h(
      'div',
      { class: 'cc-passport' },
      h('div', { class: 'cc-cover' }, h('span', {}, PLANET_EMOJI[planet] || '🚀')),
      h('div', { class: 'cc-page' }, h('div', { class: 'cc-page-title' }, pick(meta.name)), h('div', { class: 'cc-lines' }, h('i'), h('i'), h('i')), stamp, burst),
    )
    const reward = h('div', { class: 'cc-reward' }, h('small', {}, t('spClearReward')), h('div', { class: 'cc-coin' }, icon('coin'), h('b', { class: 'num' }, `+${meta.clearBonus}`)))
    const nextLine = next
      ? h('div', { class: 'cc-next' }, icon('globe'), t('spClearNext', { c: pick(SPACE_PLANETS[next].name) }))
      : h('div', { class: 'cc-next' }, icon('star'), t('spClearAll'))

    const finish = () => {
      spaceMarkStamped(planet)
      if (next) {
        // 2026-11-16 사용자 지시: 마지막 스테이지(보스)를 깨면 자동으로 로켓을 타고 다음 행성으로 — 팝업(현재)과
        // 그 아래 스테이지 목록(spacestages)을 한 번에 닫고 우주맵으로 돌아가 자동 발사를 예약한다
        requestSpaceAutoFly(next)
        ctx.nav.go(-2)
      } else {
        ctx.nav.back()
      }
    }
    const skip = h('button', { type: 'button', class: 'cc-skip', onclick: finish }, t('ccSkip'))
    const go = h('button', { type: 'button', class: 'btn btn-primary cc-go', onclick: finish }, t('ccContinue'))
    const root = h(
      'div',
      { class: 'popup-root cc' },
      h('div', { class: 'backdrop' }),
      skip,
      h('div', { class: 'cc-card' }, h('div', { class: 'cc-title' }, t('spClearTitle', { c: pick(meta.name) })), passport, reward, nextLine, go),
    )

    return {
      el: root,
      show({ resumed }) {
        if (resumed) return
        if (!paid) {
          paid = true
          const rec = store.get().space.planets[planet]
          if (rec && rec.rewarded) reward.style.display = 'none' // 연출 도중 앱이 꺼져 보상은 이미 받은 경우 다시 안 보여 준다(countryclear.js 와 같은 규칙)
          spacePayClearReward(planet)
        }
        root.classList.add('play')
        timers.push(setTimeout(() => vibrate([60, 30, 90], store.get().settings.vibration), 1250))
      },
      destroy() {
        timers.forEach(clearTimeout)
        spaceMarkStamped(planet)
      },
    }
  }
}
