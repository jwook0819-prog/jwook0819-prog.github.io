// 스테이지 준비 중 화면 (입장·다음 스테이지로 넘어갈 때). 화면 전환 코드는 동기로 물리 세계를 만들어서 그동안 화면이 멈춘 것처럼 보였다.
// run(label, fn, onError): 먼저 이 화면을 그려 놓고(두 프레임 기다림) 그 다음에 fn 을 돌린다. 너무 번쩍이지 않게 최소 MIN_MS 는 보여 준다.
import { h } from './dom.js'
import { t } from './i18n.js'
// import './stageLoading.css'

const MIN_MS = 650
let el = null
let titleEl = null
let subEl = null
let token = 0

// 나라별 로딩 그림(8개): 있으면 그 나라 그림을 배경으로, 없으면(우주·아직 못 받음) 예전 집게 화면. 그림 위에는 제목·막대만 아래쪽에 얹는다
export const LOADING_ART = ['korea', 'japan', 'usa', 'france', 'brazil', 'canada', 'australia', 'newzealand']
const artReady = {}
const artUrl = (c) => `${import.meta.env.BASE_URL}assets/loading/${c}.jpg`
let artCountry = null
export function setLoadingCountry(c) { artCountry = c || null }
export function preloadLoadingArt(c) {
  if (!LOADING_ART.includes(c) || artReady[c] !== undefined) return
  artReady[c] = false
  const im = new Image()
  im.onload = () => { artReady[c] = true }
  im.onerror = () => { artReady[c] = undefined }
  im.src = artUrl(c)
}

function ensure() {
  if (el) return
  titleEl = h('div', { class: 'sl-title' })
  subEl = h('div', { class: 'sl-sub' })
  el = h('div', { class: 'sl', 'aria-live': 'polite', role: 'status' },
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
  document.body.append(el)
}

export function showStageLoading(label, opts = {}) {
  ensure()
  titleEl.textContent = label || ''
  subEl.textContent = t(`tip${Math.floor(Math.random() * 5)}`)
  const c = opts.art === false ? null : artCountry
  if (c && artReady[c]) { el.style.setProperty('--sl-art', `url(${artUrl(c)})`); el.classList.add('art') } else { el.classList.remove('art'); if (c) preloadLoadingArt(c) }
  void el.offsetWidth
  el.classList.add('on')
}
export function hideStageLoading() { el && el.classList.remove('on') }

// 화면을 먼저 그린 뒤 fn 을 실행한다. fn 이 던지면 화면을 걷고 onError 로 넘긴다(없으면 다시 던진다)
// opts.art=false: 나라 그림 없이 집게 화면(장면 전환용). opts.minMs: 최소 표시 시간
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
