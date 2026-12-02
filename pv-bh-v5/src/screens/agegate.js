// 첫 실행 연령 확인 화면 (설계: docs/경영/연령확인_화면설계_v3.md). 연·월 2열 휠, 기본값 없음, 세로 전용.
//  - 화면 문구에 기준 나이·광고·혜택을 쓰지 않는다. 판정(adult/child/unknown)만 age.js 가 저장하고, 고른 연·월은 판정 직후 버린다.
//  - 문구는 ui/i18n.js (ag* 키, 한국어·English). 열 순서는 DOM 순서를 바꿔 Tab·낭독 순서가 화면 순서와 같게 한다 (ko: 연→월, en: 월→연).

import { h } from '../ui/dom.js?v=14'
import { popupShell } from '../ui/popup.js?v=14'
import { t, getLang, setLang } from '../ui/i18n.js?v=14'
import * as store from '../storage.js?v=14'
import { judge, validYM, setAgeGroup } from '../age.js?v=14'
import { TERMS_URL, PRIVACY_URL } from '../supportConfig.js?v=14'

const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// 아직 한 판도 안 한 새 설치면 기기 언어를 게임 언어 초기값으로 (ko → 한국어, 그 외 English). 이미 플레이한 저장은 건드리지 않는다
function pickFirstRunLang() {
  if (store.get().stats.plays > 0) return
  const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']).map((x) => String(x).toLowerCase())
  const want = list.some((x) => x.startsWith('ko')) && list[0].startsWith('ko') ? 'ko' : 'en' // 목록 맨 앞 언어가 한국어일 때만 한국어
  if (want !== getLang()) setLang(want)
}

// 판정이 끝나면 resolve (adult/child/unknown). 이미 판정이 있으면 호출하지 않는다 (age.needsGate)
//  - 홈 화면 위에 뜨는 모달 팝업(nav 팝업). 바깥 탭·뒤로 가기로는 닫히지 않고, [계속] 또는 [입력하지 않고 계속]으로만 닫힌다.
export function showAgeGate(nav) {
  pickFirstRunLang()
  return new Promise((resolve) => {
    nav.register('agegate', { kind: 'popup', create: () => build(nav, resolve) })
    nav.push('agegate')
  })
}

function build(nav, resolve) {
  {
    const ko = getLang() === 'ko'
    const now0 = new Date()
    const CY = now0.getFullYear()
    const CM = now0.getMonth() + 1
    const S = { y: null, m: null } // 기본값 없음
    let compact = false // 월 이름이 칸을 넘으면 약어로
    const fmt = {
      y: (v) => (ko ? `${v}년` : String(v)),
      m: (v) => (ko ? `${v}월` : (compact ? EN_SHORT : EN_MONTHS)[v - 1]),
      sum: (y, m) => (ko ? `${y}년 ${m}월` : `${EN_MONTHS[m - 1]} ${y}`),
    }

    const lists = {
      y: h('ul', { class: 'ag-list', role: 'listbox', tabindex: '0', 'aria-label': t('agYear') }),
      m: h('ul', { class: 'ag-list', role: 'listbox', tabindex: '0', 'aria-label': t('agMonth') }),
    }
    const cols = { y: h('div', { class: 'ag-col ag-col-y' }, lists.y), m: h('div', { class: 'ag-col ag-col-m' }, lists.m) }
    const wheels = h('div', { class: 'ag-wheels' }, h('div', { class: 'ag-band', 'aria-hidden': 'true' }))
    if (ko) wheels.append(cols.y, cols.m)
    else wheels.append(cols.m, cols.y)

    const title = h('h2', { class: 'ag-title', id: 'ag-title', tabindex: '-1' }, t('agTitle'))
    const lead = h('p', { class: 'ag-lead', id: 'ag-lead' }, t('agLead'))
    const sum = h('p', { class: 'ag-sr', 'aria-live': 'polite' })
    const msgEl = h('p', { class: 'ag-msg', role: 'status' })
    const okBtn = h('button', { type: 'button', class: 'btn btn-primary ag-ok', 'aria-disabled': 'true' }, t('agOk'))
    const skipBtn = h('button', { type: 'button', class: 'ag-skip' }, t('agSkip'))
    // 약관 동의 고지(체크박스 없이 문구 + 링크). 링크는 새 창/브라우저로 열려 앱 상태(고른 연·월)는 그대로 남는다
    const legalLink = (key, url) => h('button', { type: 'button', class: 'ag-legal-link', onclick: () => url && window.open(url, '_blank') }, t(key))
    const legal = h('div', { class: 'ag-legal' }, h('p', { class: 'ag-legal-text' }, t('agLegal')), h('div', { class: 'ag-legal-links' }, legalLink('setTerms', TERMS_URL), legalLink('setPrivacy', PRIVACY_URL)))
    // 바깥(어두운 바탕)을 눌러도 닫히지 않는다: onBackdrop 없음
    const ui = popupShell({ title: t('agRibbon'), tone: 'purple', cls: 'ag-sheet' }, title, lead, h('div', { class: 'ag-main' }, wheels, sum, msgEl), h('div', { class: 'ag-foot' }, okBtn, skipBtn), legal)
    const root = ui.el
    root.setAttribute('role', 'dialog')
    root.setAttribute('aria-modal', 'true')
    root.setAttribute('aria-labelledby', 'ag-title')
    root.setAttribute('aria-describedby', 'ag-lead')
    root.setAttribute('lang', ko ? 'ko' : 'en')
    root.classList.add('ag-root')

    const rowH = () => {
      const li = lists.y.querySelector('li')
      return (li && li.offsetHeight) || 48
    }
    let lock = false
    const items = (c) => {
      if (c === 'y') return Array.from({ length: 101 }, (_, i) => CY - i)
      return Array.from({ length: S.y === CY ? CM : 12 }, (_, i) => i + 1)
    }
    const mark = (c, idx) => [...lists[c].children].forEach((li, i) => li.setAttribute('aria-selected', i === idx ? 'true' : 'false'))
    function render(c) {
      const ul = lists[c]
      const arr = items(c)
      ul.replaceChildren()
      ;[null, ...arr].forEach((v, i) => {
        const li = h('li', { role: 'option', 'data-i': String(i), class: v === null ? 'ag-ph' : null }, v === null ? t(c === 'y' ? 'agYear' : 'agMonth') : fmt[c](v))
        if (v === null) li.setAttribute('aria-label', `${t(c === 'y' ? 'agYear' : 'agMonth')}, ${t('agNone')}`)
        ul.append(li)
      })
      if (c === 'm' && !ko && !compact && [...ul.children].some((li) => li.scrollWidth > li.clientWidth + 1)) {
        compact = true // 글자 확대 등으로 넘치면 약어로 한 번만 전환
        return render('m')
      }
      const idx = S[c] === null ? 0 : arr.indexOf(S[c]) + 1
      lock = true
      ul.scrollTop = idx * rowH()
      mark(c, idx)
      setTimeout(() => (lock = false), 60)
    }
    function msg(text, err) {
      msgEl.textContent = text || ''
      msgEl.classList.toggle('ag-msg--err', !!err && !!text)
      msgEl.setAttribute('aria-live', err ? 'assertive' : 'polite')
    }
    function refresh() {
      const ok = validYM(S.y, S.m, new Date())
      okBtn.setAttribute('aria-disabled', ok ? 'false' : 'true')
      sum.textContent = ok ? fmt.sum(S.y, S.m) : ''
      if (ok) msg('')
    }
    function pick(c, idx) {
      const arr = items(c)
      idx = Math.max(0, Math.min(arr.length, idx))
      S[c] = idx === 0 ? null : arr[idx - 1]
      mark(c, idx)
      if (c === 'y') {
        // 올해로 바꿔 이미 고른 월이 이번 달보다 뒤가 되면 월만 자리표시로
        let note = ''
        if (S.m !== null && S.m > items('m').length) {
          S.m = null
          note = t('agFuture')
        }
        render('m')
        msg(note, !!note)
      }
      refresh()
    }
    function goto(c, idx, smooth) {
      lists[c].scrollTo({ top: idx * rowH(), behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' })
    }
    for (const c of ['y', 'm']) {
      const ul = lists[c]
      let timer = null
      ul.addEventListener('scroll', () => {
        if (lock) return
        clearTimeout(timer)
        timer = setTimeout(() => {
          const idx = Math.round(ul.scrollTop / rowH())
          pick(c, idx)
        }, 120)
      })
      // 마우스 드래그: 마우스는 네이티브 스크롤로 끌 수 없으므로 포인터 이벤트로 직접 (터치는 네이티브 스크롤 + 스냅)
      let drag = null
      let moved = false
      ul.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return
        drag = { y: e.clientY, top: ul.scrollTop }
        moved = false
        ul.setPointerCapture?.(e.pointerId)
      })
      ul.addEventListener('pointermove', (e) => {
        if (!drag) return
        const dy = e.clientY - drag.y
        if (Math.abs(dy) > 5) moved = true
        if (moved) {
          ul.classList.add('dragging')
          ul.scrollTop = drag.top - dy
        }
      })
      const endDrag = () => {
        if (!drag) return
        drag = null
        ul.classList.remove('dragging')
        if (moved) goto(c, Math.round(ul.scrollTop / rowH()), true)
      }
      ul.addEventListener('pointerup', endDrag)
      ul.addEventListener('pointercancel', endDrag)
      ul.addEventListener('click', (e) => {
        if (moved) {
          moved = false
          return
        }
        const li = e.target.closest('li')
        if (!li) return
        const idx = Number(li.dataset.i)
        pick(c, idx)
        goto(c, idx, true)
      })
      ul.addEventListener('keydown', (e) => {
        const cur = Math.round(ul.scrollTop / rowH())
        const last = items(c).length
        const to = { ArrowUp: cur - 1, ArrowDown: cur + 1, PageUp: cur - 5, PageDown: cur + 5, Home: 0, End: last }[e.key]
        if (to === undefined) return
        e.preventDefault()
        const idx = Math.max(0, Math.min(last, to))
        pick(c, idx)
        goto(c, idx, false)
      })
    }

    let finished = false
    function finish(group) {
      if (finished) return
      finished = true
      S.y = S.m = null // 입력값은 판정 직후 버린다
      const saved = setAgeGroup(group, true)
      const end = () => {
        resolve(group)
        nav.back() // finished 이므로 interceptsBack 이 false → 팝업이 닫힌다
      }
      if (saved) return end()
      msg(t('agSaveFail'), true) // 저장 실패: 판정은 이번 실행에 메모리로 쓰고 잠깐 안내 후 계속
      setTimeout(end, 1200)
    }
    okBtn.addEventListener('click', () => {
      if (okBtn.getAttribute('aria-disabled') === 'true') return msg(t('agNeed'), false)
      const now = new Date()
      if (!validYM(S.y, S.m, now)) return msg(t('agFuture'), true)
      finish(judge(S.y, S.m, now))
    })
    skipBtn.addEventListener('click', () => finish('unknown'))

    // 화면에 붙은 뒤(레이아웃이 있어야 행 높이·스크롤 위치가 맞다)에 그린다
    const init = () => {
      render('y')
      render('m')
      refresh()
      title.focus({ preventScroll: true })
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => !finished && !ko && !compact && render('m'))
    }
    return {
      el: root,
      show: () => requestAnimationFrame(init),
      interceptsBack: () => !finished, // 뒤로 가기로는 닫히지 않는다
      onBack: () => {},
    }
  }
}
