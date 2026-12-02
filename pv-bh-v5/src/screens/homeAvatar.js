// 홈의 내 캐릭터 (AVATAR_ON 이고 만들기를 끝냈을 때만 보인다. 만들기 전엔 [캐릭터 만들기] 버튼만). 기획서 §5-3.
// 그림은 visual/avatarSnap.js 가 유휴 시간에 찍는다(홈은 추가 GPU 0). 그림이 없거나 컨텍스트가 끊기면 이모지 얼굴로 대신한다.
import { h } from '../ui/dom.js?v=22'
import { t, getLang } from '../ui/i18n.js?v=22'
import * as store from '../storage.js?v=22'
import { AVATAR_ON } from '../config.js?v=22'
import { displayName } from '../avatar/avatar.js?v=22'
import { lookKey } from '../avatar/avatarLook.js?v=22'
import { sfx } from '../audio.js?v=22'

// 귀여운 곰돌이 인형 실루엣 폴백 (유령 같은 백색 마네킹을 걷어내고 귀여운 곰돌이 인형 형태로 안전 대체)
const HC_PH_SVG = `<svg viewBox="0 0 64 80" aria-hidden="true"><defs><linearGradient id="hcPhG" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FFE4C4"/><stop offset="100%" stop-color="#F4A460"/></linearGradient></defs><ellipse cx="32" cy="76" rx="16" ry="3.4" fill="rgba(43,30,74,.14)"/><circle cx="19" cy="18" r="7" fill="#F4A460" stroke="#4A3B69" stroke-width="2"/><circle cx="45" cy="18" r="7" fill="#F4A460" stroke="#4A3B69" stroke-width="2"/><circle cx="19" cy="18" r="3.5" fill="#FFE4C4"/><circle cx="45" cy="18" r="3.5" fill="#FFE4C4"/><circle cx="32" cy="29" r="16" fill="url(#hcPhG)" stroke="#4A3B69" stroke-width="2"/><path d="M16 74c0-14 6-23 16-23s16 9 16 23z" fill="url(#hcPhG)" stroke="#4A3B69" stroke-width="2"/><circle cx="26" cy="27" r="2.2" fill="#4A3B69"/><circle cx="38" cy="27" r="2.2" fill="#4A3B69"/><ellipse cx="32" cy="33" rx="4.5" ry="3" fill="#FFE4C4"/><ellipse cx="32" cy="32" rx="2" ry="1.2" fill="#4A3B69"/><path d="M30 34q2 1.5 4 0" fill="none" stroke="#4A3B69" stroke-width="1.6" stroke-linecap="round"/><circle cx="21" cy="31" r="2.5" fill="#FF8DA1" opacity=".6"/><circle cx="43" cy="31" r="2.5" fill="#FF8DA1" opacity=".6"/></svg>`

export function createHomeAvatar(ctx, stage) {
  const img = h('img', { class: 'hc-img', alt: '', draggable: 'false', hidden: true })
  const fb = h('div', { class: 'hc-fb', 'aria-hidden': 'true', html: HC_PH_SVG })
  const fig = h('button', { type: 'button', class: 'hc-fig', 'aria-label': t('homeChar') }, h('span', { class: 'hc-bob' }, img, fb))
  const nameEl = h('span', { class: 'hc-name' })
  // 만들기 전: 유령 실루엣·인형 인양 없이 기계 가운데에 눈에 띄는 [캐릭터 만들기] 버튼과 안내만
  const makeTip = h('div', { class: 'hc-make-tip' }, t('homeMakeTip'))
  const makeBtn = h('button', { type: 'button', class: 'hc-makebtn', onclick: () => { if (ctx.nav.top()?.name !== 'avatarmake') ctx.nav.push('avatarmake') } },
    h('span', { class: 'hc-make-icon' }, '✨'),
    h('span', { class: 'hc-make-text' }, t('homeMakeBtn'))
  )
  const makeBox = h('div', { class: 'hc-make', hidden: true }, makeTip, makeBtn)
  const row = h('div', { class: 'hc-row' }, nameEl)
  const el = h('div', { class: 'hm-char' }, fig, row, makeBox)
  // 이름표 폭에 맞춰 글자를 줄인다(말줄임 없이 전체 이름이 보이게). 칸 폭이 바뀌면 다시 맞춘다
  function fitName() {
    if (el.hidden || row.hidden) return
    const max = row.clientWidth
    if (!max) return
    let fs = 13
    nameEl.style.fontSize = fs + 'px'
    while (fs > 8 && nameEl.scrollWidth > max) { fs -= 0.5; nameEl.style.fontSize = fs + 'px' }
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => fitName()) : null
  ro?.observe(row)

  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  let curKey = ''
  let frames = null
  let waveTimer = 0
  let dead = false

  const showFallback = () => { frames = null; img.hidden = true; fb.hidden = false }
  const setFrame = (k) => { if (frames) img.src = frames[k] }
  function useFrames(f) {
    if (!f) return showFallback()
    frames = f
    new Image().src = f.b // 손 흔들기 그림을 미리 디코딩(바꿀 때 깜빡임 방지)
    img.src = f.a
    img.hidden = false
    fb.hidden = true
  }

  // 누르면 손 흔들기 2프레임 교대 (움직임 줄이기면 소리만)
  fig.addEventListener('click', () => {
    try { sfx.tap() } catch {}
    if (!frames || reduce?.matches || waveTimer) return
    let n = 0
    const step = () => {
      setFrame(n % 2 === 0 ? 'b' : 'a')
      n++
      if (n < 6) waveTimer = setTimeout(step, 230)
      else waveTimer = 0
    }
    fig.classList.add('pop')
    setTimeout(() => fig.classList.remove('pop'), 300)
    step()
  })

  return {
    el,
    // 홈이 보일 때마다 / 언어가 바뀔 때 호출. 만들기를 끝내지 않았으면 캐릭터 실루엣은 숨기고 만들기 버튼만 노출
    refresh() {
      const s = store.get()
      const a = s && s.avatar
      const made = !!(AVATAR_ON && a && a.made)
      el.hidden = !AVATAR_ON
      el.classList.toggle('no-avatar', !made)
      stage.classList.toggle('has-char', made)
      fig.hidden = !made // 캐릭터가 없을 때는 유령 실루엣을 절대 띄우지 않는다!
      row.hidden = !made // 이름표도 숨김
      makeBox.hidden = made // 캐릭터가 없을 때만 [캐릭터 생성하기] 표시
      const txtEl = makeBtn.querySelector('.hc-make-text')
      if (txtEl) txtEl.textContent = t('homeMakeBtn')
      makeTip.textContent = t('homeMakeTip') // QA 이슈#2: 말풍선도 언어 전환 시 같이 갱신(기존에는 버튼만 갱신돼 말풍선은 한국어 그대로 남아 있었다)
      if (!made) return
      nameEl.textContent = displayName(s, getLang())
      requestAnimationFrame(fitName)
      fig.setAttribute('aria-label', t('homeChar'))
      const key = lookKey(a)
      if (key === curKey && (frames || img.hidden === false)) return
      curKey = key
      const snapshot = JSON.parse(JSON.stringify(a))
      import('../visual/avatarSnap.js?v=22')
        .then(({ sharedSnap }) => {
          if (dead) return
          const snap = sharedSnap(() => ctx.avatarView())
          if (!snap.supported()) return showFallback()
          snap.request(snapshot, 'home', (f) => { if (!dead && curKey === key) useFrames(f) })
        })
        .catch(showFallback)
    },
    setWaving(on) {
      if (!frames) return
      setFrame(on ? 'b' : 'a')
    },
    destroy() {
      dead = true
      ro?.disconnect()
      clearTimeout(waveTimer)
    },
  }
}
