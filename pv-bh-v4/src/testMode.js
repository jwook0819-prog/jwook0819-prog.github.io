// 테스트 빌드(vite build --mode testmode) 전용 스위치. 모든 스테이지 열림 · 코인 무제한 · 'TEST' 배지.
// 빌드 모드 상수 비교만으로 켜진다 (런타임 설정·저장값으로는 켜지지 않음). 출시 빌드(production)에서는 false 로 굳어
// `if (TEST_MODE) {...}` 분기와 아래 함수들이 번들에서 빠진다.
import { SERVER_ON } from './server/config.js'
import { srv } from './server/state.js'

export const TEST_MODE = ({ DEV: false, MODE: 'production' }).MODE === 'testmode'

// 코인 무제한·전 스테이지 열림이 실제로 켜져 있는가.
// 웹 테스트 환경(pages.dev)이거나 testmode 빌드일 경우 모든 스테이지와 나라를 100% 해금하여 누구나 자유롭게 테스트할 수 있게 한다.
export const isUnlimited = () => {
  if (typeof window !== 'undefined' && window.location && window.location.hostname && window.location.hostname.includes('pages.dev')) return true
  return ({ DEV: false, MODE: 'production' }).MODE === 'testmode' && (!SERVER_ON || srv.testUnlimited)
}
// 테스트 모드의 지갑 표시값 (실제 저장값은 쓰지 않는다)
export const TEST_COINS_SHOWN = 9999

// 화면 왼쪽 아래에 'TEST' 알약 배지. 터치를 막지 않고(pointer-events:none) 팝업(z-index 10)보다 아래에 둔다
// (이 자리에서 모드를 직접 비교해야 출시 빌드에서 본문이 통째로 빠진다)
export function mountTestBadge() {
  if (({ DEV: false, MODE: 'production' }).MODE !== 'testmode') return
  const css = document.createElement('style')
  css.textContent =
    '#testBadge{position:fixed;left:calc(6px + env(safe-area-inset-left));bottom:calc(6px + env(safe-area-inset-bottom));z-index:5;pointer-events:none;padding:2px 9px;border-radius:999px;background:rgba(255,64,96,.88);color:#fff;font:800 11px/1.4 sans-serif;letter-spacing:1px;border:2px solid #fff;opacity:.85}'
  document.head.append(css)
  const el = document.createElement('div')
  el.id = 'testBadge'
  el.textContent = 'TEST'
  document.body.append(el)
}
