// 스테이지 준비 중 화면 (입장·다음 스테이지로 넘어갈 때). 화면 전환 코드는 동기로 물리 세계를 만들어서 그동안 화면이 멈춘 것처럼 보였다.
// run(label, fn, onError): 먼저 이 화면을 그려 놓고(두 프레임 기다림) 그 다음에 fn 을 돌린다. 너무 번쩍이지 않게 최소 MIN_MS 는 보여 준다.
// 2026-12: 붐힐마을 세로 그림(loading/boomhill-stage.png)을 배경으로 쓰고, 그 위에 부들부들한 유리 막대만 얹는다.
import { h } from './dom.js?v=24'
import { t } from './i18n.js?v=24'


const MIN_MS = 650
let el = null
let titleEl = null
let subEl = null
let token = 0

const ART_URL = './loading/boomhill-stage.png'
let artReady = false
let artWanted = false

export const LOADING_ART = ['korea', 'japan', 'usa', 'france', 'brazil', 'canada', 'australia', 'newzealand'] // 호환용 (예전 나라별 그림 목록)
export function setLoadingCountry() {} // 호환용: 나라와 무관하게 붐힐마을 그림을 쓴다
export function preloadLoadingArt() {
  if (artWanted) return
  artWanted = true
  const im = new Image()
  im.onload = () => { artReady = true }
  im.onerror = () => { artReady = false }
  im.src = ART_URL
}
preloadLoadingArt()

function ensure() {
  if (el) return
  titleEl = h('div', { class: 'sl-title' })
  subEl = h('div', { class: 'sl-sub' })
  el = h('div', { class: 'sl art', 'aria-live': 'polite', role: 'status' },
    h('div', { class: 'sl-brand' },
      h('span', { class: 'sl-brand-en' }, 'BOOMHILL VILLAGE'),
      h('span', { class: 'sl-brand-tag' }, '붐힐마을 인형뽑기')),
    h('i', { class: 'sl-cloud', style: 'top:14%;width:120px;animation-delay:-3s' }),
    h('i', { class: 'sl-cloud', style: 'top:72%;width:160px;animation-duration:19s;animation-delay:-9s' }),
    h('div', { class: 'sl-machine' },
      h('div', { class: 'sl-cab' }),
      h('div', { class: 'sl-glass' }, h('div', { class: 'sl-rail' }), h('div', { class: 'sl-claw' }, h('i'), h('b')),
        h('div', { class: 'sl-doll' }, h('u')), h('div', { class: 'sl-doll' }, h('u')), h('div', { class: 'sl-doll' }, h('u'))),
      h('div', { class: 'sl-pad' }, h('i'), h('i'), h('i'))),
    titleEl,
    h('div', { class: 'sl-bar' }, h('i')),
    subEl)
  // 배경 그림은 문서 기준 상대 경로(인라인)로 넣는다 — CSS 커스텀 속성의 url() 은 CSS 파일 위치 기준이라 서브폴더 배포에서 깨진다
  el.style.backgroundImage = `url(${ART_URL})`
  document.body.append(el)
}

export function showStageLoading(label, opts = {}) {
  ensure()
  titleEl.textContent = label || ''
  subEl.textContent = opts.sub ?? t(`tip${Math.floor(Math.random() * 5)}`)
  void el.offsetWidth
  el.classList.add('on')
}
export function hideStageLoading() { el && el.classList.remove('on') }

// 화면을 먼저 그린 뒤 fn 을 실행한다. fn 이 던지면 화면을 걷고 onError 로 넘긴다(없으면 다시 던진다)
// opts.minMs: 최소 표시 시간
export function runWithStageLoading(label, fn, onError, opts = {}) {
  const my = ++token
  const t0 = performance.now()
  const minMs = opts.minMs ?? MIN_MS
  showStageLoading(label, opts)
  const done = () => {
    const wait = Math.max(0, minMs - (performance.now() - t0))
    setTimeout(() => { if (my === token) hideStageLoading() }, wait)
  }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (my !== token) return
    try { fn() } catch (e) {
      hideStageLoading()
      if (onError) { onError(e); return }
      throw e
    }
    done()
  }))
}
