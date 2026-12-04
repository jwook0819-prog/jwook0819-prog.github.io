// 홈 화면(시안 A3 "오락실 안"): 재화 바 · 벽 네온 간판 · 집게와 인형 3종이 있는 기계 · 큰 [게임 시작] · [세계 지도] · 하단 탭 바(퀘스트·도감·상점·설정)
import { h, icon } from '../ui/dom.js?v=39'
import { t, getLang, LOGO_TEXT, onLangChange, applyTitleTextLength } from '../ui/i18n.js?v=39'
import { createCurrencyBar } from '../ui/currency.js?v=39'
import { applyRefill } from '../economy.js?v=39'
import * as store from '../storage.js?v=39'
import { hasClaimable } from '../quests.js?v=39'
import { hasNew, hasTierClaim, canClaimSet } from '../collection.js?v=39'
import { COUNTRIES } from '../world.js?v=39'
import { canClaimAttendance, attendanceView } from '../attendance.js?v=39'
import { getAgeGroup } from '../age.js?v=39'
import { coinAdsLeft } from '../ads.js?v=39'
import { sfx } from '../audio.js?v=39'
import { onSyncDone } from '../clockSync.js?v=39'
import { AVATAR_ON } from '../config.js?v=39'
import { createHomeAvatar } from './homeAvatar.js?v=39'
import { makeAction, wasExistingAtBoot } from '../avatar/makeFlow.js?v=39'
import { offerToday } from './makeOffer.js?v=39'
import { hasCharacter, canRewardToday, SHARE_REWARD } from '../share.js?v=39'
import { isUnlimited } from '../testMode.js?v=39'
import { villageHomeOn } from '../village/flow.js?v=39'

// 캐릭터 만들기(AVATAR_ON): 만들기가 끝나기 전에는 출석 팝업을 미루고, 차례가 되면 만들기 화면을 먼저 띄운다 (꺼져 있으면 아래 함수들은 항상 false → 예전 흐름 그대로)
// 신규(튜토리얼 뒤): 팝업 없이 바로 만들기 흐름 / 기존 이용자: 앱을 켠 뒤 첫 홈에서 [만들기][나중에] 팝업, [나중에] 뒤에도 하루 한 번 다시(makeAction)
const act0 = () => makeAction(store.get(), AVATAR_ON, wasExistingAtBoot(), offerToday(), villageHomeOn()) // 마을이 홈이면 신규도 캐릭터 만들기가 먼저(필수)
const makeWait = () => act0() !== 'none'
// 마을(홈 대용)이 첫 화면일 때: 캐릭터 만들기가 끝나기 전에는 집 안을 보여 주지 않는다 (신규는 만들기가 필수 — 끝나야 집에서 시작)
export const needsCharacterFirst = () => makeWait()
let makeTry = 0 // 만들기 띄우기 재시도 중인 타이머(중복 방지)
function openMake(nav, left = 12) {
  if (!getAgeGroup() || makeTry) return false
  const act = act0()
  if (act !== 'flow' && act !== 'offer') return false
  // 다른 팝업(공지·점검 등)이 홈 위에 있으면 닫힐 때까지 기다렸다가 띄운다
  const go = (n) => {
    makeTry = 0
    if (act0() !== act) return
    if (nav.top()?.name === 'home') { nav.push(act === 'flow' ? 'avatarmake' : 'makeoffer'); return }
    if (n > 0 && nav.top()) makeTry = setTimeout(() => go(n - 1), 800)
  }
  makeTry = setTimeout(() => go(left), 350)
  return true
}

let attendShown = false // 출석 팝업은 앱을 켠 뒤 홈에서 하루 한 번(세션당 한 번)만 자동으로 띄운다 (연령 확인 팝업이 끝난 뒤에)
// 연령 확인 팝업이 끝난 직후 호출: 그동안 미뤄진 출석 팝업을 띄운다
export function attendAfterAge(nav) {
  if (makeWait()) { openMake(nav); return }
  if (attendShown) return
  attendShown = true
  setTimeout(() => nav.top()?.name === 'home' && canClaimAttendance() && nav.push('attend'), 500)
}

// 홈 대신 마을을 첫 화면으로 쓸 때(village/flow.js)도 홈이 하던 일은 그대로 해야 한다: 시간 충전 · 캐릭터 만들기 · 출석 팝업.
// 마을 화면은 nav 이름이 'home' 이라 위 함수들의 top().name === 'home' 판정이 그대로 맞는다.
export function runHomeDuties(nav) {
  applyRefill() // 홈에 올 때마다 시간 충전 계산
  if (makeWait()) { openMake(nav); return } // 만들기가 먼저, 끝나면 다시 보이며 출석 팝업이 이어서 뜬다
  if (!attendShown && getAgeGroup() && canClaimAttendance()) {
    attendShown = true
    setTimeout(() => nav.top()?.name === 'home' && canClaimAttendance() && nav.push('attend'), 500)
  }
}
// 시계 확인이 첫 표시보다 늦게 끝나 출석 팝업 판단이 보류됐다면, 보류가 풀리는 순간 한 번 더 판단한다. 해제 함수를 돌려준다
export function watchHomeSync(nav) {
  return onSyncDone(() => {
    if (makeWait() || attendShown || !getAgeGroup() || nav.top()?.name !== 'home' || !canClaimAttendance()) return
    attendShown = true
    setTimeout(() => nav.top()?.name === 'home' && canClaimAttendance() && nav.push('attend'), 500)
  })
}

// 기계 안에 서 있는 인형 (3D 렌더 이미지는 ctx.thumbs()). 자리 이동은 CSS 애니메이션(app.css .hm-doll)
const SHOWCASE = ['dao', 'bazzi', 'dizni'] // v35: 붐힐마을 공식 캐릭터

// 장식 SVG (정적 문자열, 사용자 입력 없음). 그라데이션·부품 id 는 로딩 화면(ld-*)과 겹치지 않게 hm- 로 시작한다
const LIGHTS_SVG =
  '<svg viewBox="0 0 390 30" preserveAspectRatio="none"><path d="M-4 3 Q49 30 98 5 Q146 30 195 5 Q244 30 293 5 Q342 30 394 3"/>' +
  [[20, 13], [49, 17], [78, 13], [115, 13], [146, 17], [177, 13], [213, 13], [244, 17], [275, 13], [311, 13], [342, 17], [372, 13]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join('') +
  '</svg>'
const HEART_SVG = '<svg class="neon-ic" viewBox="0 0 32 32"><path stroke="#ff7eb3" d="M16 27C6 20 4 14 4 10.5A6.5 6.5 0 0 1 16 7a6.5 6.5 0 0 1 12 3.5C28 14 26 20 16 27z"/></svg>'
const STAR_SVG = '<svg class="neon-ic" viewBox="0 0 32 32"><path stroke="#ffe45a" d="M16 4l3.6 7.6 8.4 1-6.2 5.8 1.7 8.3L16 22.5 8.5 26.7l1.7-8.3L4 12.6l8.4-1z"/></svg>'
const PERSON_SVG = '<svg viewBox="0 0 32 32"><circle cx="16" cy="10.5" r="6" fill="#fff" stroke="#2B1E4A" stroke-width="2.4"/><path d="M5 28c0-6.6 4.8-10.5 11-10.5S27 21.4 27 28z" fill="#fff" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round"/></svg>'
const SHARE_SVG = '<svg viewBox="0 0 32 32"><circle cx="24" cy="7" r="4.2" fill="#fff" stroke="#2B1E4A" stroke-width="2.2"/><circle cx="8" cy="16" r="4.2" fill="#fff" stroke="#2B1E4A" stroke-width="2.2"/><circle cx="24" cy="25" r="4.2" fill="#fff" stroke="#2B1E4A" stroke-width="2.2"/><path d="M11.7 14.2l8.6-5M11.7 17.8l8.6 5" stroke="#2B1E4A" stroke-width="2.4" stroke-linecap="round"/></svg>'
const VILLAGE_SVG = '<svg viewBox="0 0 32 32"><path d="M4 15L16 5l12 10" fill="#ff7eb3" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><rect x="7" y="14" width="18" height="13" rx="2" fill="#fff" stroke="#2B1E4A" stroke-width="2.4"/><rect x="13.5" y="18" width="5" height="9" rx="1.2" fill="#ffd166" stroke="#2B1E4A" stroke-width="2"/></svg>'
const CAL_SVG = '<svg viewBox="0 0 32 32"><rect x="4" y="7" width="24" height="21" rx="4" fill="#fff" stroke="#2B1E4A" stroke-width="2.6"/><path d="M4 13h24V11a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4z" fill="#ff5d8f" stroke="#2B1E4A" stroke-width="2.6" stroke-linejoin="round"/><path d="M10 3.5v6M22 3.5v6" stroke="#2B1E4A" stroke-width="2.8" stroke-linecap="round"/><path d="M10.5 20.5l3.3 3.3 7-7" fill="none" stroke="#2fa327" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
// 로고: 로딩과 같은 SVG 글자 방식 (외곽선 + 단단한 그림자 한 겹, filter·다중 text-shadow 없음)
function logoSvg() {
  const lg = LOGO_TEXT[getLang()] || LOGO_TEXT.ko
  const [a, b] = lg.home
  // textLength 는 여기서 바로 넣지 않는다(이 함수를 보는 fitLogoSvg 참고 주석)
  const txt = (cls, x, y, l, sw, ty, rot, cx) => `<text${cls} x="${x}" y="${y}" font-size="${l.size}" data-len="${l.len}" lengthAdjust="spacing" stroke-width="${sw}" transform="${ty}rotate(${rot} ${cx} 30)">${l.txt}</text>`
  return (`<svg viewBox="0 0 330 64" role="img" aria-label="${lg.aria}"><defs><linearGradient id="hm-lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbd0"/><stop offset="0.5" stop-color="#ffe55a"/><stop offset="1" stop-color="#ffb81c"/></linearGradient></defs><g>` +
    txt(' class="sh"', 62, 46, a, 7, 'translate(0 3) ', -2, 62) + txt(' class="sh"', 238, 50, b, 8, 'translate(0 3) ', 1.5, 238) +
    txt('', 62, 46, a, 7, '', -2, 62) + txt('', 238, 50, b, 8, '', 1.5, 238) + '</g></svg>')
}
// QA: iPhone 14 Pro에서 로고 글자가 뭉개져 보이던 문제 — Jua 글꼴이 로드되기 전에
// textLength(강제 자간)를 적용하면 대체 글꼴 글자가 억지로 늘어나 보인다. 글꼴 준비 확인 후 적용한다.
function fitLogoSvg(container) {
  const entries = [...container.querySelectorAll('text[data-len]')].map((el) => ({ el, len: el.getAttribute('data-len') }))
  applyTitleTextLength(entries)
}
// 집게 (로딩 화면 집게와 같은 모양, id 만 hm- 로 구분, 가쪽 벌어짐 잘림 방지용 여유 viewBox)
const CLAW_SVG =
  '<svg viewBox="-14 0 88 74"><defs><linearGradient id="hm-ch" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6c5cb0"/><stop offset="0.18" stop-color="#d9d3ff"/><stop offset="0.36" stop-color="#ffffff"/><stop offset="0.55" stop-color="#cbc4f5"/><stop offset="1" stop-color="#7466b8"/></linearGradient>' +
  '<g id="hm-fg" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M17 20 C6 24 3 40 11 55" stroke="#3a1f6e" stroke-width="11"/><path d="M17 20 C6 24 3 40 11 55" stroke="#c9c2f2" stroke-width="7"/><path d="M15.4 21.4 C6.6 25.6 4.6 38 9.6 49" stroke="#fff" stroke-width="1.8" opacity="0.85"/><path d="M7.2 44 C8 49 9.4 52 11 55" stroke="#3a1f6e" stroke-width="12"/><path d="M7.2 44 C8 49 9.4 52 11 55" stroke="#ff5d8f" stroke-width="7.8"/><path d="M5.6 45 C6.2 48 7 50 8 51.6" stroke="#ffc2d6" stroke-width="1.5" opacity="0.9"/></g></defs>' +
  '<use class="hm-cf" href="#hm-fg"/><g transform="translate(60 0) scale(-1 1)"><use class="hm-cf" href="#hm-fg"/></g>' +
  '<g stroke="#3a1f6e" stroke-linecap="round" stroke-linejoin="round"><rect x="21" y="16" width="18" height="6" rx="2.5" fill="#6a56b8" stroke-width="2.4"/><rect x="14" y="3.5" width="32" height="15" rx="6" fill="url(#hm-ch)" stroke-width="2.6"/><path d="M16 9.6 H44 M16 13.6 H44" stroke-width="1" opacity="0.35" fill="none"/><rect x="23" y="0.2" width="14" height="5" rx="2" fill="#8a7fd0" stroke-width="2.2"/><circle cx="17" cy="20" r="3.1" fill="#ffd23c" stroke-width="1.8"/><circle cx="43" cy="20" r="3.1" fill="#ffd23c" stroke-width="1.8"/></g></svg>'

export function homeScreen(ctx) {
  return () => {
    const cbar = createCurrencyBar()

    // 기계 안: 난간 · 바닥 · 인형 침대(좌 다오·우 배찌, 중앙 캐릭터 단독 안착) · 캐릭터 배우 · 집게 크레인 리그 · 유리 반사
    const plushBed = h(
      'div',
      { class: 'hm-plush-bed', 'aria-hidden': 'true' },
      h('div', { class: 'hm-plush-doll d-left' }, h('i', { class: 'hm-sh' }), h('div', { class: 'bob' }, h('img', { src: ctx.heroThumbs()['dao'] || ctx.thumbs()['dao'], alt: '다오' }))),
      h('div', { class: 'hm-plush-doll d-right' }, h('i', { class: 'hm-sh' }), h('div', { class: 'bob' }, h('img', { src: ctx.heroThumbs()['bazzi'] || ctx.thumbs()['bazzi'], alt: '배찌' })))
    )

    const craneRig = h(
      'div',
      { class: 'hm-crane-rig', 'aria-hidden': 'true' },
      h('div', { class: 'hm-crane-wire' }),
      h('div', { class: 'hm-claw', html: CLAW_SVG })
    )

    const hmIn = h(
      'div',
      { class: 'hm-in' },
      h('div', { class: 'hm-rail' }),
      h('div', { class: 'hm-floor' }),
      plushBed,
      craneRig,
      h('div', { class: 'hm-shine' })
    )

    const machine = h(
      'div',
      { class: 'hm' },
      h('div', { class: 'hm-head', 'aria-hidden': 'true', html: '<i></i><i></i><i></i><i></i><i></i><i></i><i></i>' }),
      h('div', { class: 'hm-glass' }, hmIn),
      h('div', { class: 'hm-foot', 'aria-hidden': 'true', html: '<b class="hm-btn"></b><i></i><i class="g"></i><u></u><s></s>' }),
    )

    const stage = h('div', { class: 'home-stage' }, machine)
    const homeAv = AVATAR_ON ? createHomeAvatar(ctx, stage) : null // 캐릭터 기능이 켜져 있으면 인형뽑기 기계 안에 안착
    if (homeAv) {
      // 기계 안 크레인 리그 바로 아래, 인형 침대 바로 위에 캐릭터를 쏙 집어넣는다
      hmIn.insertBefore(homeAv.el, craneRig)
    }

    // [들었다 놨다 모션]: 집게가 내려와 캐릭터를 꽉 잡고 공중으로 번쩍 들어 올렸다가 퐁당 떨어뜨리는 연출
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let liftTimer = 0
    let autoTimer = 0
    let sndTimer1 = 0
    let sndTimer2 = 0
    let isLifting = false

    function triggerLift() {
      if (isLifting || reduce?.matches) return
      const s = store.get()
      const made = !!(AVATAR_ON && s && s.avatar && s.avatar.made)
      if (!made) return // 캐릭터가 없으면 유령/허공을 집지 않고 모션을 실행하지 않는다
      isLifting = true
      machine.classList.add('lifting')

      // 집게가 캐릭터 머리를 꽉 잡는 순간 (1.2초) - 닫힘 소리 & 손 흔들기/버둥거리기
      sndTimer1 = setTimeout(() => {
        try { sfx.close() } catch {}
        homeAv?.setWaving?.(true)
      }, 1200)

      // 공중 꼭대기에서 집게가 툭 풀리며 낙하하는 순간 (4.0초) - 탭 소리 & 손 흔들기 종료
      sndTimer2 = setTimeout(() => {
        try { sfx.tap() } catch {}
        homeAv?.setWaving?.(false)
      }, 4000)

      // 착지 및 젤리 바운스 시퀀스 완료 (5.4초)
      liftTimer = setTimeout(() => {
        machine.classList.remove('lifting')
        isLifting = false
        // 다음 자동 시연 예약 (7.5초 뒤)
        clearTimeout(autoTimer)
        autoTimer = setTimeout(triggerLift, 7500)
      }, 5400)
    }

    // 홈 진입 2초 뒤 첫 시연
    autoTimer = setTimeout(triggerLift, 2000)

    // 사용자가 기계나 캐릭터를 탭하면: 캐릭터가 있으면 들었다 놨다 모션, 없으면 캐릭터 생성 화면으로 직행!
    machine.addEventListener('click', () => {
      const s = store.get()
      const made = !!(AVATAR_ON && s && s.avatar && s.avatar.made)
      if (!made) {
        // 버그 수정: 더블탭 시 nav.push가 가드 없이 매번 새 화면을 쌓아서, 캐릭터 만들기 화면이
        // 2개 겹쳐 쌓이는 문제가 있었다(완료 후 뒤로 가면 또 만들기 화면이 보임). 이미 맨 위면 다시 안 쌓는다.
        if (ctx.nav.top()?.name !== 'avatarmake') ctx.nav.push('avatarmake')
        return
      }
      if (!isLifting) {
        clearTimeout(autoTimer)
        triggerLift()
      }
    })

    const start = h(
      'button',
      { type: 'button', class: 'btn btn-primary btn-start', onclick: () => ctx.nav.push('stagemap') },
      h('span', { class: 'bs-txt' }, t('start'))
    )
    // 우측 상단 설정 버튼
    const setBtn = h('button', { type: 'button', class: 'home-set-btn', 'aria-label': t('settings'), onclick: () => ctx.nav.push('settings') }, icon('gear'))
    // 코인 칩 옆 초록 [+]: 상점으로
    const plus = h('button', { type: 'button', class: 'home-plus', 'aria-label': t('shop'), onclick: () => ctx.nav.push('shop') }, '+')

    // 좌측 플로팅 세로 사이드 버튼 생성 헬퍼
    const sideBtn = (name, ico, label, onclick, cls = '') => {
      let iconEl
      if (typeof ico === 'string' && ico.startsWith('<svg')) {
        iconEl = h('span', { class: 'sw-ico', 'aria-hidden': 'true', html: ico })
      } else if (typeof ico === 'string') {
        iconEl = h('span', { class: 'sw-ico', 'aria-hidden': 'true' }, icon(ico))
      } else {
        iconEl = h('span', { class: 'sw-ico', 'aria-hidden': 'true' }, ico)
      }
      return h('button', { type: 'button', class: `side-widget-btn ${cls}`.trim(), 'aria-label': label, onclick },
        iconEl,
        h('span', { class: 'sw-label' }, label),
        h('i', { class: 'red-dot', 'data-dot': name }),
        name === 'shop' && h('i', { class: 'free-tag', 'data-free': 'shop' }, t('freeTag')),
        name === 'cal' && h('i', { class: 'cal-streak', 'data-cal': 'streak', hidden: true })
      )
    }

    // 우측 상단 출석 달력 버튼 (설정 버튼 바로 옆)
    const calBtn = h(
      'button',
      { type: 'button', class: 'home-cal', 'aria-label': t('attTitle'), onclick: () => ctx.nav.push('attend') },
      h('span', { class: 'hc-ico', 'aria-hidden': 'true', html: CAL_SVG }),
      h('i', { class: 'red-dot', 'data-dot': 'cal' }),
      h('i', { class: 'cal-streak', 'data-cal': 'streak', hidden: true })
    )

    // 좌측 세로 메뉴 4종: 퀘스트 · 도감 · 상점 · 캐릭터
    const questBtn = sideBtn('quest', 'quest', t('quest'), () => ctx.nav.push('quests'), 'quest-btn')
    const dexBtn = sideBtn('dex', 'book', t('dex'), () => ctx.nav.push('dex'), 'dex-btn')
    const shopBtn = sideBtn('shop', 'shop', t('shop'), () => ctx.nav.push('shop'), 'shop-btn')
    const charBtn = AVATAR_ON ? sideBtn('char', PERSON_SVG, t('charBtn'), () => ctx.nav.push('charpage'), 'char-btn') : null

    // 우측 [공유] 버튼 (2026-11-20): 누르면 카드 팝업(sharecard)이 떠서 꾸미고 공유한다. 공유는 무제한, 선물 코인은 하루 1회
    function onShare() {
      if (!hasCharacter()) { ctx.toast(t('shareNoChar')); return }
      if (ctx.nav.top()?.name !== 'sharecard') ctx.nav.push('sharecard')
    }
    const shareBtn = sideBtn('share', SHARE_SVG, t('shareBtn'), onShare, 'share-btn')
    shareBtn.append(h('i', { class: 'free-tag', 'data-free': 'share' }, `+${SHARE_REWARD}`)) // 오늘 선물을 아직 안 받았으면 표시

    // 마을(데모): 테스트 빌드(isUnlimited)에서만 보인다. 출시 빌드의 홈은 그대로다.
    const villageOn = isUnlimited()
    const villageBtn = villageOn ? sideBtn('village', VILLAGE_SVG, getLang() === 'en' ? 'Village' : '마을', () => ctx.nav.push('village'), 'village-btn') : null

    const root = h(
      'div',
      { class: 'home' },
      h('div', { class: 'a3-wall', 'aria-hidden': 'true' }),
      h('div', { class: 'a3-wain', 'aria-hidden': 'true' }),
      h('div', { class: 'a3-floor', 'aria-hidden': 'true' }),
      h('div', { class: 'a3-lights', 'aria-hidden': 'true', html: LIGHTS_SVG }),
      // 상단 헤더: 좌측 코인 바 + 상점 바로가기 [+] / 우측 달력 출석 + 설정 기어
      h('div', { class: 'home-top' },
        h('div', { class: 'home-coin' }, cbar.el, plus),
        h('div', { class: 'home-tr' }, calBtn, setBtn)
      ),
      // 상단 아케이드 마퀴 간판: 입체 3D 골드 네온 간판
      h('div', { class: 'neon-row' },
        h('div', { class: 'neon' },
          h('i', { class: 'glow' }),
          h('div', { class: 'hm-lg' }, logoSvg())
        )
      ),
      // 중앙 메인 영역: 좌측 세로 메뉴 버튼 열(퀘스트·도감·상점·캐릭터) + 중앙 3D 인형뽑기 캐비닛 무대
      h('div', { class: 'home-hero' },
        h('div', { class: 'side-col side-left' }, questBtn, dexBtn, shopBtn, charBtn),
        stage,
        h('div', { class: 'side-col side-right' }, shareBtn, villageBtn)
      ),
      // 하단 메인 CTA: 단독 초대형 3D 골드 젤리 [게임 시작] 버튼만 남김
      h('div', { class: 'home-bottom' }, start)
    )

    // 빨간 점: 퀘스트에 받을 보상이 있을 때 / 도감에 새 인형(또는 받을 완성 보상)이 있을 때
    function updateDots() {
      root.querySelectorAll('[data-dot=quest]').forEach((el) => el.classList.toggle('on', hasClaimable()))
      // 상점 버튼의 '무료' 꼬리표: 출석 미수령 또는 오늘 광고 코인이 남았을 때
      root.querySelectorAll('[data-free=shop]').forEach((el) => el.classList.toggle('on', canClaimAttendance() || coinAdsLeft() > 0))
      root.querySelectorAll('[data-free=share]').forEach((el) => el.classList.toggle('on', hasCharacter() && canRewardToday()))
      root.querySelectorAll('[data-dot=cal]').forEach((el) => el.classList.toggle('on', canClaimAttendance()))
      const av = attendanceView()
      const streak = av.perfect ? av.count : 0 // 개근 중이면 이번 달 출석 일수
      const sEl = root.querySelector('[data-cal=streak]')
      if (sEl) {
        sEl.hidden = streak < 1
        sEl.textContent = streak >= 1 ? `🔥${streak}` : ''
      }
      root.querySelectorAll('[data-dot=char]').forEach((el) => el.classList.toggle('on', AVATAR_ON && !(store.get().avatar && store.get().avatar.made)))
      root.querySelectorAll('[data-dot=dex]').forEach((el) => el.classList.toggle('on', hasNew() || hasTierClaim() || COUNTRIES.some((c) => canClaimSet(c.id))))
    }
    const offChange = store.onChange(updateDots)
    // 시계 확인이 홈 첫 표시보다 늦게 끝나 출석 팝업 판단이 보류에 막혔다면, 보류가 풀리는 순간(확인 시도 종료) 한 번 더 판단한다.
    // 이미 띄웠거나(attendShown) 오늘 받을 수 없으면 아무것도 안 하므로 중복 팝업이 없다. 홈이 맨 위일 때만.
    const offSync = onSyncDone(() => {
      if (makeWait() || attendShown || !getAgeGroup() || ctx.nav.top()?.name !== 'home' || !canClaimAttendance()) return
      attendShown = true
      setTimeout(() => ctx.nav.top()?.name === 'home' && canClaimAttendance() && ctx.nav.push('attend'), 500)
    })

    const inst = {
      el: root,
      show() {
        applyRefill() // 홈에 올 때마다 시간 충전 계산
        cbar.update()
        this.relabel()
        updateDots()
        homeAv?.refresh()
        if (makeWait()) { openMake(ctx.nav); return } // 만들기가 먼저, 끝나면 홈이 다시 보이며 출석 팝업이 이어서 뜬다
        // 오늘 출석을 아직 안 받았으면 한 번 띄운다 (홈이 맨 위일 때만)
        if (!attendShown && getAgeGroup() && canClaimAttendance()) {
          attendShown = true
          setTimeout(() => ctx.nav.top()?.name === 'home' && canClaimAttendance() && ctx.nav.push('attend'), 500)
        }
      },
      // 언어가 바뀌면 글자를 다시 채운다
      relabel() {
        root.querySelector('.hm-lg').innerHTML = logoSvg()
        fitLogoSvg(root.querySelector('.hm-lg'))
        const sTxt = start.querySelector('.bs-txt') || start.firstChild
        if (sTxt) sTxt.textContent = t('start')
        calBtn.setAttribute('aria-label', t('attTitle'))
        calBtn.querySelector('.sw-label') && (calBtn.querySelector('.sw-label').textContent = t('attTitle'))
        questBtn.setAttribute('aria-label', t('quest'))
        questBtn.querySelector('.sw-label') && (questBtn.querySelector('.sw-label').textContent = t('quest'))
        dexBtn.setAttribute('aria-label', t('dex'))
        dexBtn.querySelector('.sw-label') && (dexBtn.querySelector('.sw-label').textContent = t('dex'))
        shareBtn.setAttribute('aria-label', t('shareBtn'))
        shareBtn.querySelector('.sw-label') && (shareBtn.querySelector('.sw-label').textContent = t('shareBtn'))
        shopBtn.setAttribute('aria-label', t('shop'))
        shopBtn.querySelector('.sw-label') && (shopBtn.querySelector('.sw-label').textContent = t('shop'))
        if (charBtn) {
          charBtn.setAttribute('aria-label', t('charBtn'))
          charBtn.querySelector('.sw-label') && (charBtn.querySelector('.sw-label').textContent = t('charBtn'))
        }
        setBtn.setAttribute('aria-label', t('settings'))
        root.querySelectorAll('[data-free=shop]').forEach((el) => (el.textContent = t('freeTag')))
        plus.setAttribute('aria-label', t('shop'))
        homeAv?.refresh()
      },
      destroy() {
        clearTimeout(liftTimer)
        clearTimeout(autoTimer)
        clearTimeout(sndTimer1)
        clearTimeout(sndTimer2)
        offChange()
        offSync()
        offLang()
        homeAv?.destroy()
        cbar.destroy()
      },
    }
    const offLang = onLangChange(() => inst.relabel()) // 연령 화면에서 기기 언어로 바뀌거나 설정에서 바꿀 때 홈 글자·로고 갱신
    return inst
  }
}
