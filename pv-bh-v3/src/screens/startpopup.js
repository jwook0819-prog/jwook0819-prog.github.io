// 스테이지 시작 팝업: 이름 · 퀘스트 · 1판 가격 · 별 기준 · 내 별 · [입장](무료). 입장하면 플레이 화면에서 [코인 넣기]로 시작한다.
import * as store from '../storage.js'
import { h, icon, starsRow } from '../ui/dom.js'
import { t, pick, getLang } from '../ui/i18n.js'
import { popupShell } from '../ui/popup.js'
import { ruleLine, INTRO } from '../fxIntro.js'
import { questText, questIcons, questProgress, starPlaysText, anyIconIds } from '../stage.js'

export function startPopup(ctx) {
  return ({ no }) => {
    const st = ctx.getStage(no)
    const lang = getLang()
    const myStars = store.get().progress[ctx.country].stars[no - 1]
    // 이전 입장 때 뽑아 둔 개수(저장 v4 stageKept)와 이어 센 판 수(stagePlays). 유지된 개수가 없으면 표시하지 않는다
    const cur = store.get()
    const kept = cur.stageKept[ctx.country][no] || {}
    const keptTotal = Object.values(kept).reduce((a, b) => a + b, 0)
    let keptNote = null
    if (keptTotal > 0) {
      const plays = cur.stagePlays[ctx.country][no] || 0
      const text = st.quest.type === 'multi' ? t('spKeptNoGoal', { a: keptTotal, p: plays }) : t('spKept', { a: questProgress(st.quest, kept), b: st.quest.count, p: plays })
      keptNote = h('div', { class: 'sp-note sp-kept' }, text)
    }
    const icons = questIcons(st.quest)
    const row = (label, ...val) => h('div', { class: 'sp-row' }, h('span', { class: 'sp-label' }, label), h('span', { class: 'sp-val' }, ...val))
    // 특별 규칙 줄(기믹 스테이지만): 아이콘 + "이름 · N초마다". 안내 카드가 있는 나라면 눌러서 다시 볼 수 있다 (fxIntro.js)
    const rule = ruleLine(st, lang, (n) => t('fxEvery', { n }))
    const hasCard = !!(rule && INTRO[rule.country])
    const specialRow = rule
      ? h(
          hasCard ? 'button' : 'div',
          { class: `sp-row sp-special${hasCard ? ' tap' : ''}`, ...(hasCard ? { type: 'button', 'aria-label': `${t('spSpecial')}: ${rule.text} (${t('spSpecialTap')})`, onclick: () => ctx.nav.push('fxintro', { country: rule.country, inGame: false }) } : {}) },
          h('span', { class: 'sp-label' }, t('spSpecial')),
          h('span', { class: 'sp-val' }, h('span', { class: 'sp-fxico', 'aria-hidden': 'true' }, rule.icon), h('b', { class: 'sp-fxtext' }, rule.text), hasCard ? h('small', { class: 'sp-fxhint' }, '?') : null),
        )
      : null
    const enterBtn =h('button', { type: 'button', class: 'btn btn-primary sp-start', onclick: () => ctx.startStage(no) }, t('startBtn'), h('span', { class: 'fee free' }, t('free')))
    const closeBtn = h('button', { type: 'button', class: 'btn btn-sub sp-closelink', onclick: () => ctx.nav.back() }, t('close'))

    const ui = popupShell(
      { title: `${st.displayId} ${pick(st.name)}`, tone: st.boss ? 'coral' : st.special ? 'pink' : 'mint', onBackdrop: () => ctx.nav.back(), cls: 'start-sheet' },
      h(
        'div',
        { class: 'sp-quest' },
        // 종류가 여럿(goals)이면 아이콘을 나란히 (최대 3종)
        h('div', { class: `sp-icons n${Math.min(3, icons.length)}` }, ...icons.map((id) => (id === 'any' ? h('span', { class: 'any-stack' }, ...anyIconIds(st).map((x) => h('img', { src: ctx.thumbs()[x], alt: '' }))) : h('img', { src: ctx.thumbs()[id], alt: '' })))),
        h('div', { class: 'sp-quest-text' }, h('small', {}, t('quest1')), h('b', {}, questText(st.quest, lang))),
      ),
      h(
        'div',
        { class: 'sp-rows' },
        row(t('playPrice'), icon('coin'), h('b', { class: 'num' }, String(st.price))),
        row(t('starRule'), h('span', { class: 'sp-star3' }, starPlaysText(st.par, lang))),
        row(t('starsEarned'), starsRow(myStars)),
        specialRow,
      ),
      keptNote,
      h('div', { class: 'sp-note free-note' }, t('enterFree')),
      h('div', { class: 'sp-btns' }, enterBtn, closeBtn),
    )
    return { el: ui.el }
  }
}
