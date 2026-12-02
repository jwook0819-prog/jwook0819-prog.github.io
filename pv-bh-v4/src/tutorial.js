// 첫 입장 가이드(툴팁 말풍선 8단계) + 연습 게임 3회.
//  - 언제: 처음 한국 1번 스테이지에 입장했을 때 1회(저장 tutorialDone). 설정의 [튜토리얼 다시 보기]를 누르면 다음 스테이지 입장 때 한 번 더(requestReplay)
//  - 연습: 마지막 단계의 [연습 시작] → game.startPractice(3). 코인·통계·퀘스트·도감·별·저장 진행에 일절 반영하지 않는다 (막는 곳은 game.js 의 practice)
//  - 끄기(개발용): 개발 서버·테스트 빌드에서 주소에 ?notut=1
//  - 말풍선·하이라이트는 실제 DOM 요소의 위치를 재서 배치한다(화면 크기마다 계산). 대상 위/아래 중 들어가는 쪽에 두고 화면 밖으로 나가지 않게 가둔다
import * as store from './storage.js'
import { h } from './ui/dom.js'
import { t } from './ui/i18n.js'
import { sfx } from './audio.js'

const PRACTICE_CHANCES = 3
const DEV_FLAGS = false || ({ DEV: false, MODE: 'production' }).MODE === 'phonetest' || ({ DEV: false, MODE: 'production' }).MODE === 'testmode'

// target: 하이라이트할 요소(없으면 화면 가운데 말풍선), side: 말풍선을 둘 쪽 선호, free: 화면 조작을 막지 않음(시점 단계), pad: 하이라이트 여백
const STEPS = [
  { k: 1, target: '#insert-bar', side: 'above', pad: 12 },
  { k: 2, target: '.quest-card', side: 'below', pad: 6 },
  { k: 3, target: '#joystick', side: 'above', pad: 8 },
  { k: 4, target: null, free: true, gesture: true },
  { k: 5, target: '#rot-row', side: 'above', pad: 8 },
  { k: 6, target: '#drop', side: 'above', pad: 8, clearOf: ['#insert-bar', '#rot-row', '#drop'] },
  { k: 8, target: '#reset', side: 'below', pad: 6 }, // 설명만 (누르게 하지 않음: 뒤 화면은 tut-block 이 막는다)
  { k: 7, target: null, last: true },
]

let forceNext = false // 설정에서 [다시 보기]를 눌렀다
let root = null // 열려 있는 가이드 DOM
let startTimer = 0
let onResize = null
let badge = null
let badgeTimer = 0
let prevPracticeOn = false
let listening = false

// 설정 [튜토리얼 다시 보기]: 저장값을 되돌리고 다음 스테이지 입장 때 한 번 보여 준다
export function requestReplay() {
  store.update((s) => (s.tutorialDone = false))
  forceNext = true
}

function shouldShow(cid, no) {
  if (DEV_FLAGS && new URLSearchParams(location.search).has('notut')) return false
  if (forceNext) return true
  const s = store.get()
  if (s.tutorialDone) return false
  if (cid !== 'korea' || no !== 1) return false
  if (s.progress.korea.stars[0] > 0) {
    // 이미 1번을 클리어한 기존 플레이어: 가이드는 건너뛴 것으로 친다
    store.update((x) => (x.tutorialDone = true))
    return false
  }
  return true
}

const markDone = () => store.update((s) => (s.tutorialDone = true))

// ---------- 연습 모드 배지 ("연습 모드 · 남은 기회 N") ----------
function placeBadge() {
  if (!badge) return
  const hud = document.getElementById('hud')
  const bottom = hud ? hud.getBoundingClientRect().bottom : 100
  badge.style.top = `${Math.round(bottom + 6)}px`
}
function ensureBadge(game) {
  if (!badge) {
    badge = h('div', { id: 'practice-badge', role: 'status', 'aria-live': 'polite' })
    badge.hidden = true
    document.body.append(badge)
    window.addEventListener('resize', placeBadge)
  }
  if (listening) return
  listening = true
  game.onPractice(({ on, left }) => {
    clearTimeout(badgeTimer)
    if (on) {
      badge.classList.remove('real')
      badge.textContent = t('tutBadge', { n: left })
      badge.hidden = false
      placeBadge()
    } else if (prevPracticeOn) {
      // 연습이 끝나 실전으로: 잠깐 안내하고 사라진다
      badge.classList.add('real')
      badge.textContent = t('tutRealStart')
      badge.hidden = false
      placeBadge()
      badgeTimer = setTimeout(() => (badge.hidden = true), 2800)
    } else badge.hidden = true
    prevPracticeOn = on
  })
}

// ---------- 시작 / 정지 ----------
// 플레이 화면이 켜진 뒤 불린다. 조건이 맞을 때만 가이드를 연다
export function maybeStartTutorial(game, cid, no) {
  ensureBadge(game)
  if (!shouldShow(cid, no)) return
  forceNext = false
  clearTimeout(startTimer)
  let tries = 12
  const tick = () => {
    // 화면 전환이 끝나 HUD 가 보일 때(= 위치를 잴 수 있을 때) 연다
    if (document.body.dataset.screen === 'play' || tries-- <= 0) open(game)
    else startTimer = setTimeout(tick, 150)
  }
  startTimer = setTimeout(tick, 250)
}

// 가이드가 열려 있는가 (다른 팝업을 띄울지 판단용)
export const isTutorialOpen = () => !!root

// 스테이지를 벗어날 때 (app.js destroy): 가이드·배지 정리
export function stopTutorial() {
  clearTimeout(startTimer)
  clearTimeout(badgeTimer)
  close()
  prevPracticeOn = false
  if (badge) badge.hidden = true
}

function close() {
  if (onResize) {
    window.removeEventListener('resize', onResize)
    window.removeEventListener('orientationchange', onResize)
    onResize = null
  }
  if (root) root.remove()
  root = null
  document.body.classList.remove('tut-open')
}

// ---------- 가이드 화면 ----------
function open(game) {
  if (root) return
  let i = 0
  const title = h('b', { class: 'tut-title' })
  const count = h('span', { class: 'tut-count num' })
  const body = h('p', { class: 'tut-body' })
  const skip = h('button', { type: 'button', class: 'btn btn-sub tut-btn' })
  const next = h('button', { type: 'button', class: 'btn btn-primary tut-btn' })
  const arrow = h('i', { class: 'tut-arrow' })
  const bubble = h('div', { class: 'tut-bubble', role: 'dialog', 'aria-live': 'polite' }, h('div', { class: 'tut-head' }, title, count), body, h('div', { class: 'tut-btns' }, skip, next), arrow)
  const block = h('div', { class: 'tut-block' }) // 뒤 화면 터치 차단 (시점 단계에서는 꺼 둔다)
  const dim = h('div', { class: 'tut-dim' })
  const hole = h('div', { class: 'tut-hole' })
  const gest = h(
    'div',
    { class: 'tut-gest' },
    h('div', { class: 'tut-g drag' }, h('i', { class: 'dot' }), h('small', {}, t('tutDrag'))),
    h('div', { class: 'tut-g pinch' }, h('i', { class: 'dot a' }), h('i', { class: 'dot b' }), h('small', {}, t('tutPinch'))),
  )
  root = h('div', { id: 'tut' }, block, dim, hole, gest, bubble)
  document.body.append(root)
  document.body.classList.add('tut-open')

  const rectOf = (sel) => {
    if (!sel) return null
    const node = document.querySelector(sel)
    if (!node) return null
    const r = node.getBoundingClientRect()
    return r.width > 0 && r.height > 0 ? { r, node } : null // 숨겨진 요소(display:none)는 대상 없음 처리
  }
  const visibleTop = (sel) => {
    const e = rectOf(sel)
    return e ? e.r.top : null
  }

  function layout(animate) {
    const step = STEPS[i]
    const W = window.innerWidth
    const H = window.innerHeight
    const M = 8
    const hud = rectOf('#hud')
    const topLimit = Math.max(hud ? hud.r.bottom + 6 : M, M)
    const bw = bubble.offsetWidth
    const bh = bubble.offsetHeight
    const found = rectOf(step.target)

    hole.style.transition = animate ? '' : 'none'
    const clampX = (cx) => Math.min(Math.max(cx - bw / 2, M), W - M - bw)
    let left
    let top
    let arrowSide = ''
    let arrowX = 0

    if (found) {
      const pad = step.pad || 6
      const tr = found.r
      const hl = tr.left - pad
      const ht = tr.top - pad
      const hw = tr.width + pad * 2
      const hh = tr.height + pad * 2
      const cs = getComputedStyle(found.node)
      Object.assign(hole.style, {
        display: 'block',
        left: `${hl}px`,
        top: `${ht}px`,
        width: `${hw}px`,
        height: `${hh}px`,
        borderRadius: cs.borderRadius.includes('%') ? '50%' : `${(parseFloat(cs.borderRadius) || 12) + pad}px`,
      })
      dim.style.display = 'none'
      const gap = 14 // 꼬리 화살표 길이 포함
      const roomAbove = ht - gap - topLimit
      const roomBelow = H - M - (ht + hh + gap)
      let side = step.side
      if (side === 'above' && roomAbove < bh && roomBelow > roomAbove) side = 'below'
      else if (side === 'below' && roomBelow < bh && roomAbove > roomBelow) side = 'above'
      left = clampX(tr.left + tr.width / 2)
      top = side === 'above' ? ht - gap - bh : ht + hh + gap
      top = Math.min(Math.max(top, topLimit), H - M - bh) // 화면 밖으로 나가지 않게
      arrowSide = side === 'above' ? 'down' : 'up'
      arrowX = Math.min(Math.max(tr.left + tr.width / 2 - left, 22), bw - 22)
      if (step.clearOf) {
        // 투입 바·회전 버튼·대상 버튼을 가리지 않도록 그것들 전체 위쪽(HUD 아래) 빈 곳에 두고 화살표는 뗀다
        let limit = ht
        for (const sel of step.clearOf) {
          const e = rectOf(sel)
          if (e) limit = Math.min(limit, e.r.top)
        }
        top = Math.max(topLimit, limit - 10 - bh)
        arrowSide = ''
      }
    } else {
      hole.style.display = 'none'
      dim.style.display = ''
      dim.classList.toggle('light', !!step.free)
      // 가운데 말풍선: HUD 아래 ~ 조작 영역 위 사이의 세로 중앙 (시점 단계는 아래에 손가락 그림을 함께 둔다)
      const joyTop = visibleTop('#joystick') ?? H - 160
      const barTop = visibleTop('#insert-bar')
      const bandBottom = Math.min(joyTop, barTop ?? joyTop) - 8
      const gh = step.gesture ? gest.offsetHeight + 10 : 0
      const band = bandBottom - topLimit
      let y = topLimit + Math.max(4, (band - bh - gh) / 2)
      y = Math.min(Math.max(y, topLimit), Math.max(topLimit, H - M - bh - gh))
      left = clampX(W / 2)
      top = y
      if (step.gesture) {
        gest.style.left = `${W / 2 - gest.offsetWidth / 2}px`
        gest.style.top = `${Math.round(y + bh + 10)}px`
      }
    }
    bubble.style.left = `${Math.round(left)}px`
    bubble.style.top = `${Math.round(top)}px`
    arrow.className = `tut-arrow ${arrowSide}`
    arrow.style.left = `${Math.round(arrowX - 8)}px`
  }

  function render(animate = true) {
    const step = STEPS[i]
    title.textContent = t(`tutTitle${step.k}`)
    body.textContent = t(`tutBody${step.k}`)
    count.textContent = t('tutStep', { n: i + 1, m: STEPS.length })
    skip.textContent = step.last ? t('tutSkipLast') : t('tutSkip')
    next.textContent = step.last ? t('tutPracticeStart') : t('tutNext')
    root.classList.toggle('free', !!step.free)
    gest.style.display = step.gesture ? '' : 'none'
    layout(animate)
    requestAnimationFrame(() => root && layout(false)) // 글꼴·크기가 자리 잡힌 뒤 한 번 더
  }

  next.addEventListener('click', () => {
    sfx.tap?.()
    if (STEPS[i].last) {
      markDone()
      close()
      game.startPractice(PRACTICE_CHANCES)
      return
    }
    i++
    render()
  })
  skip.addEventListener('click', () => {
    sfx.tap?.()
    markDone()
    close()
  })
  onResize = () => root && layout(false)
  window.addEventListener('resize', onResize)
  window.addEventListener('orientationchange', onResize)
  render(false)
}
