// 상단 재화 바 (코인 칩 + 다음 충전까지 시간). 저장이 바뀔 때·1초마다 갱신한다. 화면이 사라질 때 destroy() 로 구독을 푼다.
import * as store from '../storage.js?v=27'
import { secondsToNext, fmtTime } from '../economy.js?v=27'
import { holdReason } from '../clock.js?v=27'
import { h, icon } from './dom.js?v=27'
import { t } from './i18n.js?v=27'
import { onTick } from './ticker.js?v=27'
import { isUnlimited, TEST_COINS_SHOWN } from '../testMode.js?v=27'

export function createCurrencyBar({ inline = false } = {}) {
  const num = h('b', { class: 'num' }, '0')
  const chip = h('div', { class: 'chip coin-chip', 'aria-label': 'coins' }, icon('coin'), num)
  const refill = h('div', { class: 'refill' })
  const holdEl = h('div', { class: 'hold-chip', hidden: true }) // 시간 보상 보류 안내 (코인 수·화면 크기와 무관하게 보인다)
  const el = h('div', { class: `cbar${inline ? ' inline' : ''}` }, chip, refill, holdEl)
  let lastCoins = -1
  function update() {
    const c = isUnlimited() ? TEST_COINS_SHOWN : store.get().coins // 테스트 빌드: 표시만 고정 (저장값은 건드리지 않음)
    if (c !== lastCoins) {
      if (lastCoins >= 0) {
        chip.classList.remove('bump')
        void chip.offsetWidth
        chip.classList.add('bump')
      }
      lastCoins = c
      num.textContent = String(c)
    }
    const next = isUnlimited() ? null : secondsToNext()
    const hold = isUnlimited() ? null : holdReason() // 시간 보상 보류 안내 (정상이면 null)
    holdEl.textContent = hold ? t(hold === 'clock' ? 'clockFix' : 'clockNet') : ''
    holdEl.hidden = !hold
    refill.textContent = next === null || hold ? '' : `${t('nextCoin')} ${fmtTime(next)}`
    refill.hidden = next === null || !!hold
  }
  update()
  const offs = [store.onChange(update), onTick(update)]
  return { el, update, destroy: () => offs.forEach((f) => f()) }
}
