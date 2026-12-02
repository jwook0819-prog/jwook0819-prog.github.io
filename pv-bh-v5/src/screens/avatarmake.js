// 캐릭터 만들기 화면 (기획서 §5-1): 이름 → 성별 → 피부색 → 헤어(머리형·머리색) → [완료]. 건너뛰기 없음(기본값이 골라져 있어 [다음]만 눌러도 끝).
// 처음 모습은 기본 속옷 차림 몸(옷 장착 없음). 기본 아이템 5종은 보유 목록에만 선물하고, 입는 건 캐릭터 페이지에서 한다.
// [완료]를 누르면 바로 '생성 중…' 로딩을 띄우고, 저장과 홈 캐릭터 그림(2프레임) 찍기를 그 뒤에 한다 → 홈이 뜰 때 이미 캐시가 있다(최소 0.4초 · 최대 6초, 실패해도 홈으로).
// 캐릭터 그림은 visual/avatarSnap.js 가 메인 렌더러를 빌려 찍는다(선택이 바뀔 때만 다시 찍고, 이미 찍은 것은 캐시). 안 되면 이모지 얼굴.
// 안드로이드 백 버튼: 첫 단계는 무시, 그 외는 이전 단계(만들기를 우회해 나갈 수 없다). 단 기존 이용자가 팝업의 [만들기]로 들어왔으면 첫 단계에서 닫을 수 있다. 로딩 중에는 무시. 중간에 앱을 끄면 저장 안 함.

import { h, icon } from '../ui/dom.js?v=27'
import { t, pick, getLang, onLangChange } from '../ui/i18n.js?v=27'
import * as store from '../storage.js?v=27'
import { finishMake } from '../avatar/avatar.js?v=27'
import { HAIR_IDS, HAIR_NAMES, HAIR_COLORS, SKIN_COLORS, NAME_DEFAULT, BOOMHILL_CHARS, BODY_COLORS } from '../avatar/avatarData.js?v=27'
import * as F from '../avatar/makeFlow.js?v=27'
import { openCharPurchase } from './charBuy.js?v=27'

const SIZE = 240 // 그림 크기(가로 px, 세로는 4:3 비율로 더 큼). 한 크기만 써서 캐시를 아낀다
let snapLib = null
const loadSnap = () => (snapLib ||= import('../visual/avatarSnap.js?v=27'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const afterPaint = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))) // 로딩 표시가 실제로 그려진 뒤에 무거운 일을 시작

// 캐릭터 생성 중 로딩 표시: 몽글곰의 꼬까옷 공방 (바느질 장인 몽글곰과 마법 실타래)
const MONGLE_TAILOR_SVG = `<svg viewBox="0 0 120 130" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <ellipse cx="60" cy="122" rx="36" ry="6" fill="rgba(43,30,74,0.12)"/>
  <circle cx="36" cy="34" r="13" fill="#C98E5A" stroke="#2B1E4A" stroke-width="2.5"/>
  <circle cx="36" cy="34" r="7" fill="#F2B0B8"/>
  <circle cx="84" cy="34" r="13" fill="#C98E5A" stroke="#2B1E4A" stroke-width="2.5"/>
  <circle cx="84" cy="34" r="7" fill="#F2B0B8"/>
  <ellipse cx="60" cy="86" rx="32" ry="30" fill="#C98E5A" stroke="#2B1E4A" stroke-width="2.5"/>
  <ellipse cx="60" cy="88" rx="20" ry="19" fill="#F7E6C8"/>
  <ellipse cx="60" cy="52" rx="33" ry="27" fill="#C98E5A" stroke="#2B1E4A" stroke-width="2.5"/>
  <ellipse cx="60" cy="58" rx="16" ry="12" fill="#F7E6C8"/>
  <ellipse cx="60" cy="52" rx="4.5" ry="3.5" fill="#3A2418"/>
  <path d="M54 58 Q57 62 60 58 Q63 62 66 58" fill="none" stroke="#3A2418" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="45" cy="49" r="3.5" fill="#2B1E4A"/>
  <circle cx="44" cy="47.5" r="1.2" fill="#FFF"/>
  <circle cx="75" cy="49" r="3.5" fill="#2B1E4A"/>
  <circle cx="74" cy="47.5" r="1.2" fill="#FFF"/>
  <ellipse cx="38" cy="57" rx="5" ry="3" fill="#FFAEC9" opacity="0.8"/>
  <ellipse cx="82" cy="57" rx="5" ry="3" fill="#FFAEC9" opacity="0.8"/>
  <path d="M38 68 C48 76 72 76 82 68 C84 76 80 88 78 92 C70 90 50 90 42 92 C40 88 36 76 38 68 Z" fill="#FFEAA7" stroke="#2B1E4A" stroke-width="2"/>
  <line x1="46" y1="74" x2="46" y2="78" stroke="#2B1E4A" stroke-width="1.5"/>
  <line x1="53" y1="76" x2="53" y2="80" stroke="#2B1E4A" stroke-width="1.5"/>
  <line x1="60" y1="76" x2="60" y2="81" stroke="#2B1E4A" stroke-width="1.5"/>
  <line x1="67" y1="76" x2="67" y2="80" stroke="#2B1E4A" stroke-width="1.5"/>
  <line x1="74" y1="74" x2="74" y2="78" stroke="#2B1E4A" stroke-width="1.5"/>
  <ellipse cx="44" cy="114" rx="11" ry="7" fill="#C98E5A" stroke="#2B1E4A" stroke-width="2.5"/>
  <ellipse cx="76" cy="114" rx="11" ry="7" fill="#C98E5A" stroke="#2B1E4A" stroke-width="2.5"/>
  <ellipse cx="28" cy="82" rx="8" ry="12" fill="#C98E5A" stroke="#2B1E4A" stroke-width="2.5" transform="rotate(20 28 82)"/>
  <ellipse cx="92" cy="78" rx="8" ry="12" fill="#C98E5A" stroke="#2B1E4A" stroke-width="2.5" transform="rotate(-30 92 78)"/>
  <circle cx="22" cy="92" r="9" fill="#FF7675" stroke="#2B1E4A" stroke-width="2"/>
  <path d="M17 90 Q22 86 27 92 M16 93 Q22 97 28 92" fill="none" stroke="#FFF" stroke-width="1.5" opacity="0.75"/>
  <path d="M22 92 Q42 108 60 96 Q78 86 98 68" fill="none" stroke="#FF7675" stroke-width="2" stroke-dasharray="3 3"/>
  <line x1="94" y1="74" x2="108" y2="58" stroke="#FFD700" stroke-width="3.5" stroke-linecap="round"/>
  <circle cx="106" cy="60" r="1.5" fill="#2B1E4A"/>
  <path d="M110 50 Q112 54 116 55 Q112 56 110 60 Q108 56 104 55 Q108 54 110 50 Z" fill="#FFD700"/>
  <path d="M14 40 Q15 43 18 44 Q15 45 14 48 Q13 45 10 44 Q13 43 14 40 Z" fill="#FF7675"/>
</svg>`

// 스냅샷 로딩 전 플레이스홀더 (부드러운 파스텔 실루엣)
const MK_PLACEHOLDER_SVG = `<svg viewBox="0 0 64 80" aria-hidden="true"><defs><linearGradient id="mkPhG" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FFEBF3"/><stop offset="100%" stop-color="#E2D9F3"/></linearGradient></defs><ellipse cx="32" cy="76" rx="16" ry="3.4" fill="rgba(43,30,74,.14)"/><circle cx="32" cy="27" r="17" fill="url(#mkPhG)" stroke="#4A3B69" stroke-width="2"/><path d="M16 74c0-14 6-23 16-23s16 9 16 23z" fill="url(#mkPhG)" stroke="#4A3B69" stroke-width="2"/><circle cx="27" cy="26" r="2.2" fill="#4A3B69"/><circle cx="37" cy="26" r="2.2" fill="#4A3B69"/><path d="M29 32q3 2.5 6 0" fill="none" stroke="#4A3B69" stroke-width="1.8" stroke-linecap="round"/><path d="M48 18 Q49 21 52 22 Q49 23 48 26 Q47 23 44 22 Q47 21 48 18 Z" fill="#FFD700"/></svg>`


// 붐힐마을 캐릭터 얼굴 미리보기 (후드 색 + 얼굴 + 귀 + 캐릭터별 장식). 색만으로도 누구인지 알아보게 한다
function bhFace(hc, suit, id = '') {
  const extra = {
    dao: '<ellipse cx="32" cy="9" rx="5" ry="5.5" fill="' + hc + '" stroke="#2B1E4A" stroke-width="2.2"/>',
    bazzi: '<path d="M27 12 Q32 3 37 12 Z" fill="' + hc + '" stroke="#2B1E4A" stroke-width="2.2"/>',
    dizni: '<path d="M26 11 Q28 5 30 11 M32 10 Q33 3 35 10" fill="none" stroke="' + hc + '" stroke-width="3.4" stroke-linecap="round"/>',
    marid: '<circle cx="12" cy="44" r="5" fill="' + hc + '" stroke="#2B1E4A" stroke-width="2"/><circle cx="52" cy="44" r="5" fill="' + hc + '" stroke="#2B1E4A" stroke-width="2"/>',
    kephi: '<path d="M30 11 Q32 4 34 11" fill="none" stroke="' + hc + '" stroke-width="3.2" stroke-linecap="round"/><path d="M29 47 L35 47 L32 52 Z" fill="#FF9F1C" stroke="#2B1E4A" stroke-width="1.4"/>',
    uni: '<line x1="32" y1="12" x2="32" y2="6" stroke="#2B1E4A" stroke-width="2"/><circle cx="32" cy="5" r="3" fill="#FFD23F" stroke="#2B1E4A" stroke-width="1.6"/>',
  }[id] || ''
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="34" r="22" fill="${hc}" stroke="#2B1E4A" stroke-width="2.5"/>
    <path d="M16 24 A22 22 0 0 1 38 13" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="3.4" stroke-linecap="round"/>
    <circle cx="12" cy="32" r="7" fill="${hc}" stroke="#2B1E4A" stroke-width="2.5"/>
    <circle cx="52" cy="32" r="7" fill="${hc}" stroke="#2B1E4A" stroke-width="2.5"/>
    <circle cx="12" cy="32" r="2.6" fill="#F7FBFF"/><circle cx="52" cy="32" r="2.6" fill="#F7FBFF"/>
    <ellipse cx="32" cy="37" rx="14" ry="13" fill="#FBE5D6" stroke="rgba(43,30,74,.45)" stroke-width="1.4"/>
    <circle cx="26" cy="35" r="2.6" fill="#2B1E4A"/><circle cx="38" cy="35" r="2.6" fill="#2B1E4A"/>
    <circle cx="25.2" cy="34.2" r="0.9" fill="#fff"/><circle cx="37.2" cy="34.2" r="0.9" fill="#fff"/>
    <path d="M28 42q4 3.6 8 0" fill="none" stroke="#4A1826" stroke-width="2" stroke-linecap="round"/>
    <ellipse cx="23" cy="40" rx="3" ry="2" fill="#FF9FAF" opacity=".75"/><ellipse cx="41" cy="40" rx="3" ry="2" fill="#FF9FAF" opacity=".75"/>
    ${extra}
    <rect x="20" y="62" width="24" height="2" rx="1" fill="${suit}"/>
  </svg>`
}

export function avatarMakeScreen(ctx) {
  return () => {
    const m = F.newMake()
    const optional = F.wasExistingAtBoot() // 기존 이용자가 스스로 [만들기]를 눌러 들어옴: 첫 단계에서 나갈 수 있다
    let done = false
    let loading = false
    let dead = false

    // ---------- 그림 ----------
    const mkImg = (cls) => {
      const img = h('img', { class: `mk-img ${cls}`.trim(), alt: '', draggable: 'false', hidden: true })
      img._tok = 0
      return img
    }
    const fb = (cls = '') => h('div', { class: `mk-fb ${cls}`.trim(), 'aria-hidden': 'true', html: MK_PLACEHOLDER_SVG })
    // state 모양의 캐릭터를 찍어 img 에 넣는다. 기존 그림이 있으면 유지해 깜빡임을 원천 차단하고 완성 즉시 교체한다
    function paint(img, state, { solo = false } = {}) {
      const tok = ++img._tok
      const showFb = (on) => {
        if (on && img.src) return // 이미 이미지가 있다면 로딩 중이라도 유지해 깜빡임 제거
        img.hidden = on
        const f = img.nextElementSibling
        if (f && f.classList.contains('mk-fb')) f.hidden = !on
      }
      loadSnap()
        .then(({ sharedSnap }) => {
          if (dead || img._tok !== tok) return
          const sn = sharedSnap(() => ctx.avatarView())
          if (!sn.supported()) return showFb(true)
          if (solo) sn.cancel() // 빨리 누르면 옛 요청은 버린다(마지막 선택만 찍는다)
          sn.request(state, 'front', (url) => {
            if (dead || img._tok !== tok) return
            if (!url) return img.src ? undefined : showFb(true)
            img.src = url
            img.hidden = false
            const f = img.nextElementSibling
            if (f && f.classList.contains('mk-fb')) f.hidden = true
          }, SIZE)
        })
        .catch(() => img._tok === tok && !img.src && showFb(true))
    }

    // ---------- 뼈대 ----------
    // 2026-11-17: 기존 이용자가 팝업[만들기]로 스스로 들어왔을 때(optional)는 1단계에서 나갈 수 있게
    // 되어 있었지만(interceptsBack), 눌러서 나갈 수 있는 "보이는" 버튼이 전혀 없어 실질적으로 막다른
    // 화면이었다(QA 지적). 다른 페이지와 같은 뒤로가기 아이콘 버튼을 1단계에만 보여 준다.
    const closeBtn = h('button', { type: 'button', class: 'icon-btn nav-btn mk-close', 'aria-label': t('back'), onclick: () => ctx.nav.back() }, icon('back'))
    const dots = h('div', { class: 'mk-dots', role: 'img' }, F.STEPS.map(() => h('i', {})))
    const head = h('div', { class: 'mk-head' }, closeBtn, dots, h('span', { class: 'mk-head-spacer', 'aria-hidden': 'true' }))
    const title = h('h2', { class: 'mk-title' })
    const solo = mkImg('mk-solo')
    const pairM = mkImg('mk-pair')
    const pairF = mkImg('mk-pair')
    const stage = h('div', { class: 'mk-stage' })
    const panel = h('div', { class: 'mk-panel' })
    const prevBtn = h('button', { type: 'button', class: 'btn btn-sub mk-prev', onclick: () => go(-1) })
    const nextBtn = h('button', { type: 'button', class: 'btn btn-primary mk-next', onclick: () => go(1) })
    const root = h('div', { class: 'mk' }, head, title, stage, panel, h('div', { class: 'mk-nav' }, prevBtn, nextBtn))
    let loadEl = null

    // ---------- 단계 그리기 ----------
    const chip = (label, on, onclick, cls = '') => h('button', { type: 'button', class: `mk-chip ${cls}${on ? ' on' : ''}`.trim(), 'aria-pressed': on ? 'true' : 'false', onclick }, label)

    function genderCard(body, img) {
      const on = m.body === body
      const card = h('button', { type: 'button', class: `mk-gcard${on ? ' on' : ''}`, 'aria-pressed': on ? 'true' : 'false', onclick: () => { F.setBody(m, body); render() } }, h('div', { class: 'mk-gpic' }, img, fb()), h('span', { class: 'mk-glabel' }, body === 'm' ? t('mkMale') : t('mkFemale')))
      return card
    }

    function swatches(items, current, label, onPick) {
      return h('div', { class: 'mk-sw', role: 'group', 'aria-label': label }, items.map((c, i) => h('button', { type: 'button', class: `mk-dot${current === i ? ' on' : ''}`, style: `--c:${c.color}`, 'aria-label': c.label, 'aria-pressed': current === i ? 'true' : 'false', onclick: () => onPick(i) }, h('i', { class: 'mk-tick' }))))
    }

    function buildPanel() {
      panel.replaceChildren()
      const s = m.step
      if (s === 0) {
        const def = NAME_DEFAULT[getLang() === 'en' ? 'en' : 'ko']
        const input = h('input', { class: 'mk-input', type: 'text', value: m.name, placeholder: def, maxlength: String(F.NAME_INPUT_MAX), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'next', 'aria-label': t('mkNameLabel') })
        const msg = h('p', { class: 'mk-msg', 'aria-live': 'polite' })
        const count = h('span', { class: 'mk-count num' })
        const update = () => {
          const st = F.nameStatus(m.name)
          msg.className = `mk-msg ${st.msg}`
          msg.textContent = st.msg === 'ok' || st.msg === 'empty' ? '' : st.msg === 'chars' ? t('mkNameChars') : st.msg === 'long' ? t('mkNameLong') : t('mkNameBad')
          count.textContent = `${st.count}/${st.max}` // 비어 있어도 0/8 처럼 한도를 보여 준다
          count.classList.toggle('over', !st.ok)
          input.classList.toggle('bad', !st.ok)
          input.setAttribute('aria-invalid', st.ok ? 'false' : 'true')
          nextBtn.disabled = !F.canNext(m)
        }
        input.addEventListener('input', () => { F.setName(m, input.value); update() })
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (F.canNext(m)) { input.blur(); go(1) } } })
        panel.append(h('div', { class: 'mk-namebox' }, input, count), msg)
        update()
      } else if (s === 2) {
        // 붐힐마을 캐릭터 고르기 (직접 만들기 = 머리 모양 단계에서 고른다). 다오·배찌만 무료, 나머지는 코인으로 연다
        const card = (id, name, sub, svg, on, locked, price) => h(
          'button',
          { type: 'button', class: `mk-bhcard${on ? ' on' : ''}${locked ? ' locked' : ''}`, 'aria-pressed': on ? 'true' : 'false', onclick: () => (locked ? buyChar(id) : pickLook(() => F.setLook(m, id))) },
          h('div', { class: 'mk-bhpic', html: svg }),
          h('span', { class: 'mk-bhname' }, name),
          locked
            ? h('small', { class: 'mk-bhlock' }, icon('lock'), h('span', { class: 'num' }, price.toLocaleString('en-US')))
            : sub ? h('small', { class: 'mk-bhsub' }, sub) : null,
        )
        const grid = h('div', { class: 'mk-bhgrid' })
        for (const c of BOOMHILL_CHARS) {
          const hc = (HAIR_COLORS.find((x) => x.id === c.hood) || HAIR_COLORS[0]).color
          const sc = (BODY_COLORS.find((x) => x.id === c.suit) || BODY_COLORS[0]).color
          const locked = !store.get().avatar.chars?.includes(c.id) && c.price > 0
          grid.append(card(c.id, pick(c.name), pick(c.tag), bhFace(hc, sc, c.id), m.look === c.id, locked, c.price))
        }
        const hcU = (HAIR_COLORS.find((x) => x.id === m.hairColor) || HAIR_COLORS[0]).color
        grid.append(card('', t('mkCharCustom'), t('mkCharCustomSub'), `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="#EFE6FF" stroke="#2B1E4A" stroke-width="2.5"/><ellipse cx="32" cy="37" rx="15" ry="14" fill="#FBE5D6"/><circle cx="26" cy="35" r="2.6" fill="#2B1E4A"/><circle cx="38" cy="35" r="2.6" fill="#2B1E4A"/><path d="M28 42q4 3.6 8 0" fill="none" stroke="#4A1826" stroke-width="2" stroke-linecap="round"/><path d="M18 22q14-12 28 0" fill="none" stroke="${hcU}" stroke-width="6" stroke-linecap="round"/></svg>`, m.look === '', false, 0))
        panel.append(h('div', { class: 'mk-lab' }, t('mkCharPick')), grid, h('p', { class: 'mk-hint' }, t('mkCharHint')))
      } else if (s === 3) {
        panel.append(swatches(SKIN_COLORS.map((color, i) => ({ color, label: t('mkSkinN', { n: i + 1 }) })), m.skin, t('mkSkin'), (i) => pickLook(() => F.setSkin(m, i))))
        if (m.look) panel.append(h('div', { class: 'mk-lab' }, t('mkBodyColor')), swatches(BODY_COLORS.map((c) => ({ color: c.color, label: pick(c.name) })), BODY_COLORS.findIndex((c) => c.id === m.bodyColor), t('mkBodyColor'), (i) => pickLook(() => F.setBodyColor(m, BODY_COLORS[i].id))))
      } else if (s === 4) {
        if (m.look) {
          // 후드를 쓴 캐릭터: 머리 모양 대신 후드 색만 바꾼다
          panel.append(
            h('div', { class: 'mk-lab' }, t('mkHoodColor')),
            swatches(HAIR_COLORS.map((c) => ({ color: c.color, label: pick(c.name) })), HAIR_COLORS.findIndex((c) => c.id === m.hairColor), t('mkHoodColor'), (i) => pickLook(() => F.setHairColor(m, HAIR_COLORS[i].id))),
          )
        } else {
          const styles = HAIR_IDS[m.body]
          panel.append(
            h('div', { class: 'mk-lab' }, t('mkHairStyle')),
            h('div', { class: 'mk-chips', role: 'group', 'aria-label': t('mkHairStyle') }, styles.map((id, i) => chip(pick(HAIR_NAMES[id]), m.hair === i, () => pickLook(() => F.setHair(m, i))))),
            h('div', { class: 'mk-lab' }, t('mkHairColor')),
            swatches(HAIR_COLORS.map((c) => ({ color: c.color, label: pick(c.name) })), HAIR_COLORS.findIndex((c) => c.id === m.hairColor), t('mkHairColor'), (i) => pickLook(() => F.setHairColor(m, HAIR_COLORS[i].id))),
          )
        }
      }
    }

    function render() {
      const s = m.step
      root.dataset.step = String(s)
      ;[...dots.children].forEach((d, i) => { d.hidden = F.isCharLook(m) && i > F.STEP_CHAR; d.classList.toggle('on', i === s) })
      dots.setAttribute('aria-label', t('mkStepOf', { n: s + 1 }))
      title.textContent = [t('mkName'), t('mkGender'), t('mkCharTitle'), t('mkSkin'), m.look ? t('mkLook') : t('mkHair')][s]
      // 그림 자리: 성별=카드 안에 한 쌍, 그 외=한 명(속옷 차림 몸)
      stage.replaceChildren()
      if (s !== 1) stage.append(solo, fb('solo'))
      stage.hidden = s === 1
      buildPanel()
      if (s === 1) panel.append(h('div', { class: 'mk-gender' }, genderCard('f', pairF), genderCard('m', pairM)))
      root.querySelectorAll('.mk-img').forEach((im) => { const f = im.nextElementSibling; if (f && f.classList.contains('mk-fb')) f.hidden = !im.hidden }) // 이미 찍힌 그림이면 이모지 자리표시는 숨김
      prevBtn.textContent = t('mkPrev')
      prevBtn.hidden = s === 0
      closeBtn.hidden = !(optional && s === 0)
      nextBtn.textContent = F.isLast(m) ? t('mkFinish') : t('mkNext')
      nextBtn.disabled = loading || !F.canNext(m)
      // 그림 찍기(바뀔 때만; 캐시에 있으면 바로)
      if (s === 1) { paint(pairM, F.pairState('m')); paint(pairF, F.pairState('f')) }
      else paint(solo, F.previewState(m), { solo: true })
    }

    function pickLook(fn) {
      fn()
      // 선택 표시만 바꾸고 그림은 새로 찍는다 (패널을 다시 만들어도 입력 상태가 없는 단계뿐)
      buildPanel()
      paint(solo, F.previewState(m), { solo: true })
    }

    // 잠긴 캐릭터: 코인으로 연 뒤 그 캐릭터를 고른 상태로 이어 간다 (만들기 전이라도 살 수 있다)
    function buyChar(id) {
      openCharPurchase(ctx, id, {
        beforeMake: true,
        onDone: () => {
          F.setLook(m, id)
          buildPanel()
          paint(solo, F.previewState(m), { solo: true })
        },
      })
    }

    function go(d) {
      if (done || loading) return
      if (d < 0) { if (F.prev(m)) render(); return }
      if (!F.canNext(m)) return
      if (F.isLast(m)) return finish()
      if (F.next(m)) render()
    }

    // ---------- 완료: 로딩 표시 → 저장 → 홈 그림 미리 찍기 → 홈으로 ----------
    function showLoading() {
      loadEl = h('div', { class: 'mk-loading', role: 'status', 'aria-live': 'polite' },
        h('div', { class: 'mk-ldbox' },
          h('div', { class: 'mk-ldfig', html: MONGLE_TAILOR_SVG }),
          h('div', { class: 'mk-ldtxt' }, t('mkCreating')),
          h('div', { class: 'mk-ldsub' }, t('mkCreatingSub')),
          h('div', { class: 'mk-lddots', 'aria-hidden': 'true', html: '<i></i><i></i><i></i>' }),
        ),
      )
      root.append(loadEl)
      root.classList.add('mk-busy')
    }
    function hideLoading() {
      loadEl?.remove()
      loadEl = null
      root.classList.remove('mk-busy')
    }
    // 홈 캐릭터 그림(2프레임)을 미리 찍어 캐시에 넣는다. 못 찍으면 null (홈이 이모지로 대신한다)
    async function prepareHomeSnap(avatar) {
      try {
        const { sharedSnap } = await loadSnap()
        const sn = sharedSnap(() => ctx.avatarView())
        if (!sn.supported()) return null
        sn.cancel() // 만들기 중 미리보기 요청은 버리고 홈 그림을 먼저
        return await new Promise((res) => sn.request(avatar, 'home', (f) => res(f || null)))
      } catch {
        return null
      }
    }
    async function finish() {
      loading = true
      nextBtn.disabled = true
      prevBtn.disabled = true
      document.activeElement?.blur?.()
      showLoading()
      const t0 = performance.now()
      await afterPaint()
      let res = { ok: false }
      store.update((s) => { res = finishMake(s, F.toChoice(m)) })
      if (!res.ok) { // 이름이 어긋났다면 이름 단계로 돌려보낸다(보통 일어나지 않음)
        loading = false
        prevBtn.disabled = false
        hideLoading()
        m.step = F.STEP_NAME
        render()
        return
      }
      const avatar = JSON.parse(JSON.stringify(store.get().avatar))
      const tSave = performance.now() - t0
      // 그림 찍기(최대 6초) 와 최소 표시 시간(0.4초) 을 함께 기다린다
      await Promise.all([
        Promise.race([prepareHomeSnap(avatar), sleep(Math.max(0, F.LOAD_MAX_MS - tSave))]),
        sleep(Math.max(0, F.LOAD_MIN_MS - tSave)),
      ])
      if (dead) return
      const tReady = performance.now() - t0
      done = true // 이제 뒤로 가기가 이 화면을 닫을 수 있다
      const t1 = performance.now()
      ctx.nav.back() // 홈으로: 홈이 다시 보이면서 출석 팝업이 이어서 뜬다
      if (res.gifted) ctx.toast?.(t('mkDoneGift')) // 기본 아이템 선물 안내는 홈에서 짧게 한 번
      measureHome(t1, tSave, tReady)
    }
    // 홈 표시가 멈칫하지 않는지 확인용 로그: 이동 직후 첫 프레임까지, 이후 0.6초 동안 가장 긴 프레임 간격
    function measureHome(t1, tSave, tReady) {
      let last = performance.now()
      let worst = 0
      let first = 0
      const tick = (now) => {
        if (!first) first = now - t1
        worst = Math.max(worst, now - last)
        last = now
        if (now - t1 < 600) requestAnimationFrame(tick)
        else console.log(`[makeflow] 저장 ${tSave.toFixed(0)}ms · 로딩 총 ${tReady.toFixed(0)}ms · 홈 첫 프레임 ${first.toFixed(0)}ms · 이후 0.6초 최장 프레임 ${worst.toFixed(0)}ms`)
      }
      requestAnimationFrame(tick)
    }

    const offLang = onLangChange(() => { if (!loading) render(); else if (loadEl) loadEl.querySelector('.mk-ldtxt').textContent = t('mkCreating') })
    render()

    return {
      el: root,
      show() {},
      relabel() { if (!loading) render() },
      // 만들기를 끝내기 전에는 뒤로 가기가 화면을 닫지 못한다: 이전 단계로, 첫 단계는 무시(기존 이용자가 스스로 들어왔으면 닫기 허용). 로딩 중에는 무시
      interceptsBack: () => !done && (loading || !(optional && m.step === 0)),
      onBack() { if (!loading) go(-1) },
      destroy() {
        dead = true
        offLang()
      },
    }
  }
}
