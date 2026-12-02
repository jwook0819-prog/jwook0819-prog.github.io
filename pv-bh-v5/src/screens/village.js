// 마을 화면 (nav 'village'): 3D 마을 + 조이스틱 + 건물 입장.
//  - asHome=true 이면 홈 화면 대신 첫 화면이 된다(nav 이름 'home'): 집 안에서 시작해 문으로 나가면 마을. 홈이 하던 일(시간 충전·캐릭터 만들기·출석)과
//    퀘스트·출석·공유·설정·코인 진입점을 이 화면이 맡는다.
//  - 건물에 들어가면 기존 화면(도감·시작·상점)을 열고, 내 집은 집 안으로 들어간다(옷장→캐릭터 화면, 문→마을). 전시 공방은 신규 화면.
// 결제·지갑·광고 모듈은 쓰지 않는다(코인 칩은 읽기 전용 표시).
import { h } from '../ui/dom.js?v=24'
import { pageHead } from '../ui/page.js?v=24'
import { getLang } from '../ui/i18n.js?v=24'
import * as store from '../storage.js?v=24'
import { xmasOn, xmasAlways } from '../xmasOn.js?v=24'
import { hasNews } from '../mailbox.js?v=24'
import { runWithStageLoading, setLoadingCountry } from '../ui/stageLoading.js?v=24'
import { setFileBgm } from '../audio.js?v=24'
import { XMAS_BGM } from '../village/theme.js?v=24'
import { MENU_ICONS } from './homeChrome.js?v=24'
import { createHomeChrome } from './homeChrome.js?v=24'
import { BUILDINGS, tr } from '../village/layout.js?v=24'
import * as C from '../collection.js?v=24'
import { COUNTRIES } from '../world.js?v=24'
import { SPACE_PLANETS, SPACE_PLANET_IDS } from '../stages/space.js?v=24'
import { getSupport } from '../iap.js?v=24'
import { PRODUCT_TYPES } from '../products.js?v=24'
import { pick } from '../ui/i18n.js?v=24'
import { sanitizeYard, toggleYard } from '../village/yardModel.js?v=24'
import { createVillage } from '../village/village3d.js?v=24'
import { createMinimap } from '../village/minimap.js?v=24'
import { createGuide, guideSeen } from '../village/guide.js?v=24'
import { runHomeDuties, watchHomeSync, needsCharacterFirst } from './home.js?v=24'


const L = {
  ko: { title: '마을', enter: '들어가기', hintVillage: '화면을 탭하면 이동 · 문에 다가가면 바로 입장 · 분수에서 인형 소환 ⛲', hintHouse: '옷장에서 옷 꾸미기 · 집게 보관함에서 집게 고르기 · 문으로 나가면 마을', hintCollection: '부스 앞(통로 가장자리)에서 도감·보상 · 같은 인형을 모을수록 더 빛나요', demo: '데모', map: '마을 지도', help: '도움말',
    mArcade: '인형뽑기', mColl: '컬렉션', mAtelier: '공방', mHome: '내 집', mSummon: '소환', mGo: '이동', mIsle: '비밀의 섬', mWardrobe: '옷장', mClaw: '집게', mExit: '나가기', mReward: '보상',
    sheetTitle: '⛲ 인형 소환 분수', sheetSub: '모은 인형을 눌러 마당으로 소환해요 · 다시 누르면 분수로 돌아가요', yardCount: '마당', yardFull: '', random: '랜덤 소환', recall: '모두 돌려보내기', close: '닫기', empty: '아직 모은 인형이 없어요. 인형뽑기에서 인형을 뽑으면 여기서 소환할 수 있어요!', out: '마당에 나와 있어요' },
  en: { title: 'Village', enter: 'Enter', hintVillage: 'Tap to walk · walk into a door to enter · summon dolls at the fountain ⛲', hintHouse: 'Wardrobe = outfits · claw case = claws · door = village', hintCollection: 'Stand at a booth edge for its book & rewards · collect more, shine more', demo: 'DEMO', map: 'Village map', help: 'Help',
    mArcade: 'Arcade', mColl: 'Collection', mAtelier: 'Atelier', mHome: 'Home', mSummon: 'Summon', mGo: 'Go to', mIsle: 'Secret Isle', mWardrobe: 'Outfits', mClaw: 'Claws', mExit: 'Exit', mReward: 'Rewards',
    sheetTitle: '⛲ Summon fountain', sheetSub: 'Tap a doll to summon it to the yard · tap again to send it back', yardCount: 'Yard', yardFull: '', random: 'Random', recall: 'Send all back', close: 'Close', empty: 'No dolls collected yet. Win dolls at the arcade, then summon them here!', out: 'Out in the yard' },
}
const T = (k) => (L[getLang()] || L.ko)[k] || L.ko[k]

// 컬렉션 룸에 보여 줄 전시대 목록: 나라 전부 + (우주 히든을 열었다면) 행성. 칸마다 모은 개수, 받을 보상이 있는지
const FLAG = { boomhill: '🫧', korea: '🇰🇷', japan: '🇯🇵', france: '🇫🇷', usa: '🇺🇸', brazil: '🇧🇷', australia: '🇦🇺', newzealand: '🇳🇿', canada: '🇨🇦', moon: '🌙', mars: '🔴', jupiter: '🟠', saturn: '🪐' }
const PLANET_THEME = { moon: ['#e6e9f2', '#8d93ab'], mars: ['#ffd2c0', '#d9653b'], jupiter: ['#ffe3b8', '#d9983f'], saturn: ['#f6e7b8', '#c9a24a'] }
export function collectionView() {
  const stand = (id, name, theme, space) => {
    const items = C.itemsFor(id).map((pid) => ({ id: pid, count: C.countOf(pid) })).filter((i) => PRODUCT_TYPES[i.id])
    const claim = (!space && C.canClaimSet(id)) || items.some((i) => i.count > 0 && C.tierInfo(i.id).claimable)
    return { id, name, theme, space: !!space, icon: FLAG[id] || '', items, claim }
  }
  const view = COUNTRIES.map((c) => stand(c.id, c.name, c.theme, false))
  if (getSupport().earned.every(Boolean)) for (const id of SPACE_PLANET_IDS) view.push(stand(id, SPACE_PLANETS[id].name, PLANET_THEME[id] || ['#e6e9f2', '#8d93ab'], true))
  return { view, anyClaim: view.some((d) => d.claim), spaceOpen: getSupport().earned.every(Boolean) }
}

export function villageScreen(ctx, { asHome = false } = {}) {
  return () => {
    const map = h('div', { class: 'vl-map' })
    const stick = h('div', { class: 'vl-stick' })
    const joy = h('div', { class: 'vl-joy', 'aria-label': 'move' }, stick)
    const enterBtn = h('button', { type: 'button', class: 'vl-enter' })
    const hint = h('div', { class: 'vl-hint' }, asHome ? T('hintHouse') : T('hintVillage'))
    const fade = h('div', { class: 'vl-fade' })
    // 건물 바로가기: 홈의 사이드 버튼과 같은 모양(side-widget-btn). 누르면 그 건물 문 앞까지 걸어간다
    const CHIP_THEME = { plane: 'cal-btn', arcade: 'cal-btn', collection: 'dex-btn', atelier: 'quest-btn', home: 'char-btn', shop: 'shop-btn' }
    const chips = h('div', { class: 'vl-chips' }, ...BUILDINGS.map((b) =>
      h('button', { type: 'button', class: `side-widget-btn ${CHIP_THEME[b.id] || 'dex-btn'}`, 'aria-label': tr(b.name, getLang()), onclick: () => v3 && v3.goTo(b.id) },
        h('span', { class: 'sw-ico', 'aria-hidden': 'true' }, b.icon), h('span', { class: 'sw-label' }, tr(b.chip || b.sub, getLang())))))

    // 위쪽: 홈으로 쓸 때는 홈과 똑같은 버튼 세트(코인·출석·설정·퀘스트·도감·상점·캐릭터·공유·게임 시작), 아닐 때는 뒤로가기 있는 일반 머리글
    let head = null
    let chrome = null
    if (asHome) chrome = createHomeChrome(ctx, { compact: true })
    else head = pageHead(ctx, T('title'), { tone: 'mint', coinRight: true })
    // ---- 장소별 왼쪽 메뉴: 마을·집·컬렉션 룸으로 갈 때마다 그 장소에 맞는 버튼으로 바뀐다 (오른쪽은 늘 필수 메뉴: 공유·퀘스트·도감·상점) ----
    function leftItems(area) {
      const go = (id) => () => v3 && v3.goTo(id)
      const spot = (id) => () => v3 && v3.goSpot(id)
      if (area === 'house') return [
        { key: 'wardrobe', ico: MENU_ICONS.wardrobe, label: T('mWardrobe'), cls: 'char-btn', onclick: spot('wardrobe') },
        { key: 'clawbox', ico: MENU_ICONS.clawbox, label: T('mClaw'), cls: 'dex-btn', onclick: spot('clawbox') },
        { key: 'exit', ico: MENU_ICONS.exit, label: T('mExit'), cls: 'shop-btn', onclick: spot('exit') },
      ]
      if (area === 'collection') return [
        { key: 'desk', ico: MENU_ICONS.reward, label: T('mReward'), cls: 'quest-btn', onclick: spot('desk'), dot: collectionView().anyClaim }, // 2026-11-22: 3D 공간의 "보상!" 박스 대신 다른 버튼들과 같은 빨간 점으로 통일
        { key: 'exit', ico: MENU_ICONS.exit, label: T('mExit'), cls: 'shop-btn', onclick: spot('exit') },
      ]
      // 마을: 가는 곳이 여섯 곳이라 버튼 하나(이동)로 접어 두고, 누르면 목록이 펼쳐진다(미니맵 아이콘을 눌러도 같다)
      return [{ key: 'places', ico: MENU_ICONS.pin, label: T('mGo'), cls: 'village-btn', onclick: () => togglePlaces() }]
    }
    // 이동 목록(마을 왼쪽 [이동] 버튼을 누르면 펼쳐짐): 2열 격자라 좁은 화면에서도 오른쪽 버튼 열과 안 겹친다
    const PLACES = [['arcade', 'mArcade', 'cal-btn'], ['collection', 'mColl', 'dex-btn'], ['atelier', 'mAtelier', 'quest-btn'], ['home', 'mHome', 'char-btn'], ['plane', 'mIsle', 'cal-btn'], ['fountain', 'mSummon', 'village-btn']]
    const places = h('div', { class: 'vl-places', hidden: true })
    function renderPlaces() {
      places.replaceChildren(...PLACES.map(([id, lk, cls]) => h('button', { type: 'button', class: `side-widget-btn ${cls}`, 'aria-label': T(lk), onclick: () => { closePlaces(); v3 && v3.goTo(id) } },
        h('span', { class: 'sw-ico', 'aria-hidden': 'true', html: MENU_ICONS[id] }), h('span', { class: 'sw-label' }, T(lk)))))
    }
    function closePlaces() { places.hidden = true }
    function togglePlaces() { renderPlaces(); places.hidden = !places.hidden }
    function renderLeft() { chrome && chrome.setLeft(leftItems(v3 ? v3.getArea() : asHome ? 'house' : 'village')) }

    // ---- 분수 소환: 모은 인형을 마당으로 불러낸다 (마당 인형은 yard3d.js). 고른 목록은 저장해 다음에도 마당에 나와 있다 ----
    const owned = (id) => C.countOf(id) > 0
    let yardIds = sanitizeYard(store.loadValue('yard', []), owned)
    const saveYard = () => store.saveValue('yard', yardIds)
    const sheet = h('div', { class: 'vl-sheet', hidden: true })
    let sheetOpen = false
    const allOwned = () => {
      const seen = new Set(), out = []
      const lists = [...Object.values(C.COUNTRY_ITEMS), ...(getSupport().earned.every(Boolean) ? Object.values(C.SPACE_ITEMS) : [])]
      for (const l of lists) for (const id of l) if (!seen.has(id) && PRODUCT_TYPES[id] && owned(id)) { seen.add(id); out.push(id) }
      return out
    }
    function toggleDoll(id) {
      if (!v3) return
      const r = toggleYard(yardIds, id)
      if (r.action === 'full') { ctx.toast(T('yardFull')); return }
      yardIds = r.ids; saveYard()
      if (r.action === 'summon') v3.yard.summon(id); else v3.yard.dismiss(id)
      renderSheet()
    }
    function renderSheet() {
      const list = allOwned()
      const grid = list.length
        ? h('div', { class: 'vl-sheet-grid' }, ...list.map((id) => {
          const on = yardIds.includes(id)
          return h('button', { type: 'button', class: `vl-doll${on ? ' on' : ''}`, 'aria-pressed': on ? 'true' : 'false', 'aria-label': pick(PRODUCT_TYPES[id].name), onclick: () => toggleDoll(id) },
            h('img', { alt: '', src: ctx.thumbs()[id] || '' }), on ? h('i', { class: 'vl-doll-on' }, '⛲') : null)
        }))
        : h('div', { class: 'vl-sheet-empty' }, T('empty'))
      sheet.replaceChildren(
        h('div', { class: 'vl-sheet-head' }, h('b', {}, T('sheetTitle')), h('span', { class: 'vl-sheet-cnt' }, `${T('yardCount')} ${yardIds.length}`), h('button', { type: 'button', class: 'vl-sheet-x', 'aria-label': T('close'), onclick: closeSheet }, '✕')),
        h('div', { class: 'vl-sheet-sub' }, T('sheetSub')),
        grid,
        h('div', { class: 'vl-sheet-act' },
          h('button', { type: 'button', class: 'btn btn-sub', disabled: !list.length, onclick: randomSummon }, T('random')),
          h('button', { type: 'button', class: 'btn btn-sub', disabled: !yardIds.length, onclick: recallAll }, T('recall'))))
    }
    function randomSummon() {
      const pool = allOwned().filter((id) => !yardIds.includes(id)).sort(() => Math.random() - 0.5)
      pool.slice(0, 3).forEach((id, i) => timers.push(setTimeout(() => toggleDoll(id), i * 220)))
    }
    function recallAll() { for (const id of [...yardIds]) { yardIds = yardIds.filter((x) => x !== id); v3 && v3.yard.dismiss(id) } saveYard(); renderSheet() }
    function openSheet() { sheetOpen = true; store.saveValue('summonSeen', allOwned()); refreshBangs(); renderSheet(); sheet.hidden = false; root.classList.add('vl-sheet-on') }
    function closeSheet() { sheetOpen = false; sheet.hidden = true; root.classList.remove('vl-sheet-on') }

    // ---- 미니맵(마을에서만) · 도움말 [?] · 첫 방문 안내 ----
    const minimap = createMinimap({ onPick: (id) => { closePlaces(); v3 && v3.goTo(id) }, label: T('map') })
    const helpBtn = h('button', { type: 'button', class: 'vl-help', 'aria-label': T('help'), onclick: () => startGuide(curKey(), true) }, '?')
    const ui = h('div', { class: 'vl-ui' }, asHome ? null : h('div', { class: 'vl-demo-tag' }, T('demo')), hint, asHome ? null : chips, places, joy, minimap.el, helpBtn, enterBtn)
    const body = h('div', { class: 'vl-body' }, map, ui, chrome ? chrome.el : null, sheet, fade)
    const root = h('div', { class: `pg vl-pg${asHome ? ' vl-home' : ''}${xmasOn() ? ' vl-xmas' : ''}` }, head ? head.el : null, body)
    let v3 = null
    const timers = []
    let offChange = null
    let offSync = null
    let guide = null
    let mapTimer = 0
    let lastEq = null
    let lastNews = null
    const curKey = () => (v3 ? v3.getArea() : 'village')

    // 느낌표: 분수(아직 소환 카드에서 못 본 새 인형) · 컬렉션 룸(받을 보상·새 인형)
    function refreshBangs() {
      if (!v3) return
      const seen = new Set(store.loadValue('summonSeen', []) || [])
      const fountain = allOwned().some((id) => !seen.has(id))
      const collection = C.hasNew() || C.hasTierClaim() || COUNTRIES.some((c) => C.canClaimSet(c.id))
      v3.setBang('fountain', fountain); v3.setBang('collection', collection)
      minimap.setBangs({ fountain, collection })
    }

    // 첫 방문 안내: 팝업(출석·캐릭터 만들기)이 다 닫히고 화면이 비었을 때 시작한다(최대 약 40초 기다림)
    function startGuide(key, force) {
      if (!guide || !v3) return
      if (force) { guide.start(key, { force: true, onDone: keepBeacon }); return }
      if (guideSeen(key)) return
      let tries = 0
      const poll = () => {
        if (!v3 || v3.getArea() !== key) return
        const ready = ctx.nav.top()?.name === (asHome ? 'home' : 'village') && !fade.classList.contains('on') && !sheetOpen && !(asHome && needsCharacterFirst())
        if (ready) { guide.start(key, { onDone: keepBeacon }); return }
        if (++tries < 60) timers.push(setTimeout(poll, 700))
      }
      timers.push(setTimeout(poll, 900))
    }
    // 안내가 끝나도 '다음 목적지' 불빛은 그곳에 갈 때까지 남긴다(집은 출구, 마을은 인형뽑기방)
    function keepBeacon({ key, skipped }) {
      if (skipped || !v3) { v3 && v3.setBeacon(null); return }
      v3.setBeacon(key === 'house' ? 'exit' : key === 'village' ? 'arcade' : null)
    }
    function onAreaShown() {
      closePlaces()
      const a = curKey()
      root.classList.toggle('vl-in-village', a === 'village')
      chips.classList.toggle('hide', a !== 'village')
      startGuide(a, false)
    }

    // 조이스틱
    let jid = null
    const jpos = (e) => {
      const r = joy.getBoundingClientRect()
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2)
      const m = r.width * 0.36, d = Math.hypot(dx, dy)
      if (d > m) { dx = (dx / d) * m; dy = (dy / d) * m }
      stick.style.transform = `translate(${dx}px, ${dy}px)`
      v3 && v3.setJoystick(dx / m, dy / m)
    }
    joy.addEventListener('pointerdown', (e) => { jid = e.pointerId; joy.setPointerCapture?.(e.pointerId); hint.classList.add('off'); jpos(e) })
    joy.addEventListener('pointermove', (e) => { if (e.pointerId === jid) jpos(e) })
    const jend = (e) => { if (e.pointerId !== jid) return; jid = null; stick.style.transform = ''; v3 && v3.setJoystick(0, 0) }
    joy.addEventListener('pointerup', jend); joy.addEventListener('pointercancel', jend)

    enterBtn.addEventListener('click', () => v3 && v3.enterNear())

    // 화면 안 전환(집 ↔ 마을): 페이드 → 장면 바꾸기 → 페이드 걷기
    // 집 ↔ 마을 ↔ 컬렉션 룸 전환: 하얀 막으로 덮은 뒤 로딩 화면을 올리고 그 사이에 장면을 바꾼다(처음 갈 때 그림·셰이더 준비가 길어 멈춘 것처럼 보이던 것 방지)
    let swaps = 0
    function swap(fn, hintKey) {
      fade.classList.add('on')
      const ko = getLang() === 'ko'
      const label = hintKey === 'hintHouse' ? (ko ? '집으로 들어가는 중…' : 'Going inside…') : hintKey === 'hintCollection' ? (ko ? '컬렉션 룸으로 가는 중…' : 'Heading to the collection…') : (ko ? '마을로 나가는 중…' : 'Heading outside…')
      timers.push(setTimeout(() => {
        setLoadingCountry(ctx.country) // 스테이지 입장 때와 같은 나라별 로딩 화면
        runWithStageLoading(label, () => {
          closePlaces()
          if (v3) { v3.setBeacon(null); fn() }
          renderLeft()
          if (hintKey) { hint.textContent = T(hintKey); hint.classList.remove('off'); timers.push(setTimeout(() => hint.classList.add('off'), 5000)) }
          fade.classList.remove('on'); onAreaShown()
        }, null, { minMs: swaps++ === 0 ? 900 : 450 })
      }, 200))
    }
    // 다른 화면 열기: 페이드 후 push (돌아오면 show() 가 페이드를 걷는다)
    function open(route, params) {
      fade.classList.add('on')
      timers.push(setTimeout(() => { v3 && (v3.setPaused(true), v3.setBeacon(null)); guide && guide.stop(); ctx.nav.push(route, params) }, 260))
    }

    function onEnter(o) {
      if (o.route === 'house') return swap(() => v3.enterHouse(), 'hintHouse')
      if (o.route === 'collection') return swap(() => v3.enterCollection(), 'hintCollection')
      if (o.route === 'exit') return swap(() => v3.exitRoom(), 'hintVillage')
      if (o.route === 'summon') return openSheet()
      if (o.id === 'plane') return v3.takeoff(() => open('supporterisle')) // 이륙 연출 후 비밀의 섬으로
      open(o.route, o.country ? { country: o.country } : o.params)
    }

    function init3D() {
      if (v3) return
      v3 = createVillage(map, {
        getAvatarState: () => store.get().avatar,
        getLang,
        startIn: asHome ? 'house' : 'village',
        xmas: xmasOn(),
        houseShift: 0.05, // 홈 버튼 열 아래로 가구가 가려지지 않게 집 안 그림을 위로 올린다
        onNearDoor: (o) => {
          if (o) { enterBtn.textContent = o.cta ? tr(o.cta, getLang()) : `${o.icon} ${tr(o.name, getLang())}${['house', 'exit', 'collection'].includes(o.route) ? '' : ` ${T('enter')}`}`; enterBtn.classList.add('on') } else enterBtn.classList.remove('on')
        },
        getCollectionView: collectionView,
        getOwnedCount: C.countOf,
        initialYard: yardIds,
        onEnter,
      })
      guide = createGuide(body, { setYou: (on) => v3 && v3.showYou(on), setBeacon: (id) => v3 && v3.setBeacon(id), lang: getLang })
      onAreaShown()
      renderLeft()
      refreshBangs()
      if (false || /[?&]v3debug/.test(location.search)) window.__v3 = v3 // 시험용(주소에 ?v3debug 가 있을 때만)
      timers.push(setTimeout(() => hint.classList.add('off'), 7000))
    }

    return {
      el: root,
      show({ resumed } = {}) {
        init3D()
        if (xmasOn()) setFileBgm(`${''}${XMAS_BGM}`) // 크리스마스에는 마을·집 안에서 겨울 BGM(CC0)
        v3.resetTakeoff() // 비밀의 섬에서 돌아오면 비행기는 다시 주기장에
        v3.setActive(true)
        v3.setPaused(false)
        clearInterval(mapTimer)
        mapTimer = setInterval(() => {
          if (asHome) { const nw = hasNews(store.get(), { alwaysOpen: xmasAlways() }); if (nw !== lastNews) { lastNews = nw; chrome.updateDots() } } // 우편함 새 소식 버튼은 받거나 읽으면 바로 사라진다
          // 우편함 같은 팝업에서 옷을 입으면(화면은 그대로 떠 있어 resumed 가 안 불린다) 바뀐 옷을 바로 올린다
          const eqSig = JSON.stringify((store.get().avatar || {}).equip || {})
          if (v3 && eqSig !== lastEq) { if (lastEq !== null) v3.refreshAvatar(); lastEq = eqSig }
          if (v3 && v3.getArea() === 'village') minimap.update(v3.getMapState())
          root.classList.toggle('gd-suspend', ctx.nav.top()?.name !== (asHome ? 'home' : 'village')) // 출석·설정 같은 팝업이 위에 떠 있으면 안내 카드는 잠시 숨는다
        }, 140)
        refreshBangs()
        // 캐릭터 만들기가 남았으면(신규는 필수) 끝날 때까지 집 안을 흰 막으로 가린다. 끝나고 돌아오면 걷어 집에서 시작한다
        const gate = asHome && needsCharacterFirst()
        fade.classList.toggle('on', gate)
        if (gate) timers.push(setTimeout(() => { if (ctx.nav.top()?.name === 'home') fade.classList.remove('on') }, 6000)) // 안전장치: 만들기 화면이 못 떴어도 6초 뒤엔 집을 보여 준다
        if (resumed) hint.classList.add('off')
        // 만들기·옷장에서 돌아오면 내 캐릭터(옷)를 새로 올리고, 컬렉션 룸이면 모은 인형·보상 표시를 새로 고친다
        if (resumed) { v3.refreshAvatar(); v3.refreshCollection() }
        if (asHome) {
          chrome.cbar.update()
          chrome.updateDots()
          if (!offChange) offChange = store.onChange(() => { chrome.cbar.update(); chrome.updateDots(); refreshBangs() })
          if (!offSync) offSync = watchHomeSync(ctx.nav)
          runHomeDuties(ctx.nav) // 시간 충전 · 캐릭터 만들기 · 출석 팝업
        }
      },
      hide() { clearInterval(mapTimer); v3 && v3.setActive(false); setFileBgm(null) }, // 스테이지·다른 화면으로 가면 원래 BGM
      // 언어가 바뀌면 글자 갱신(간판 글자는 3D 텍스처라 다음 입장 때 갱신)
      relabel() {
        hint.textContent = v3 && v3.getArea() === 'house' ? T('hintHouse') : v3 && v3.getArea() === 'collection' ? T('hintCollection') : T('hintVillage')
        chrome && chrome.relabel()
        guide && guide.relabel()
        helpBtn.setAttribute('aria-label', T('help'))
        renderLeft()
        if (sheetOpen) renderSheet()
      },
      destroy() {
        timers.forEach(clearTimeout); clearInterval(mapTimer); guide && guide.destroy()
        offChange && offChange(); offSync && offSync()
        head?.cbar?.destroy?.(); chrome?.destroy()
        v3 && v3.destroy()
        v3 = null
      },
      // 개발·시험용
      get v3() { return v3 },
    }
  }
}
