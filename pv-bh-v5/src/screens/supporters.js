// 후원자의 섬 (비밀의 섬): 입장하는 섬 맵 화면(supporterisle) + 트로피 자세히 보기 팝업(trophy) + 신비의 포탈.
// 섬 맵에는 해변 → 산 정상의 고대 신전으로 이어지는 대리석 산책로를 따라 4개의 입체 트로피 전시대가 있다.
// 내 캐릭터가 섬을 자유롭게 걸어 다니며 트로피를 구경하고, 화면을 터치해 원하는 곳으로 이동할 수 있다.
// 8개국의 모든 스테이지를 클리어하면(2026-11-20 변경 — 전엔 트로피 4개) 산 정상 신전의 차원 포탈이 활성화되어 비밀 스테이지로 워프할 수 있다!
import * as store from '../storage.js?v=15'
import { h } from '../ui/dom.js?v=15'
import { t, pick, getLang } from '../ui/i18n.js?v=15'
import { countryName } from '../stage.js?v=15'
import { pageHead } from '../ui/page.js?v=15'
import { popupShell } from '../ui/popup.js?v=15'
import { getSupport } from '../iap.js?v=15'
import { spaceGateProgress } from '../spaceGate.js?v=15'
import { playPortalWarp } from './portalWarp.js?v=15'
import { TROPHY_TIERS } from '../iapConfig.js?v=15'
import { displayName } from '../avatar/avatar.js?v=15'
import { AVATAR_ON } from '../config.js?v=15'
import { lookKey } from '../avatar/avatarLook.js?v=15'
import { isUnlimited } from '../testMode.js?v=15'
import { createIsle3D } from './isle3d.js?v=15'

const NS = 'http://www.w3.org/2000/svg'
const NAVY = '#2b1e4a'
const TIER_KEYS = ['supTrophy1', 'supTrophy2', 'supTrophy3', 'supTrophy4']
// 동·은·금·다이아: hi 하이라이트, mid 본색, lo 그늘, gem 보석, glow 후광, wings 날개 깃털 수
const PAL = [
  { hi: '#ffd9b0', mid: '#d98a4a', lo: '#7a3f17', gem: '#ff4d6d', glow: '#ffb27a', wings: 4 },
  { hi: '#ffffff', mid: '#c9d3e8', lo: '#6f7c9b', gem: '#4da3ff', glow: '#cfe0ff', wings: 5 },
  { hi: '#fff6b8', mid: '#ffc93c', lo: '#a86500', gem: '#ff3d6e', glow: '#ffe27a', wings: 7 },
  { hi: '#ffffff', mid: '#8fe6ff', lo: '#2a6fd0', gem: '#ffffff', glow: '#9fe9ff', wings: 9 },
]
let uidN = 0

// 별(4방향 반짝이) 경로
const spark = (x, y, r) => `M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${y + r * 0.28}L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z`
// 날개 깃털 한 장: 아래 끝(0,0)에서 위(0,-L)로 뻗은 물방울꼴
const feather = (L) => `M0 0C-${L * 0.16} -${L * 0.3} -${L * 0.17} -${L * 0.7} 0 -${L}C${L * 0.17} -${L * 0.7} ${L * 0.16} -${L * 0.3} 0 0Z`

// 승리의 컵 풍 트로피 (viewBox 120x170). own=false 면 어두운 실루엣(빈 진열장용)
export function trophyArt(i, own = true) {
  const p = PAL[i]
  const n = ++uidN
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('class', `sup-trophy tier${i}${own ? '' : ' off'}`)
  svg.setAttribute('viewBox', '0 0 120 170')
  const gB = `tb${n}`
  const gM = `tm${n}`
  const gG = `tg${n}`
  const defs =
    '<defs>' +
    `<linearGradient id="${gB}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${p.lo}"/><stop offset="0.32" stop-color="${p.hi}"/><stop offset="0.62" stop-color="${p.mid}"/><stop offset="1" stop-color="${p.lo}"/></linearGradient>` +
    `<linearGradient id="${gM}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${p.hi}"/><stop offset="0.5" stop-color="${p.mid}"/><stop offset="1" stop-color="${p.lo}"/></linearGradient>` +
    `<radialGradient id="${gG}"><stop offset="0" stop-color="${p.glow}" stop-opacity="0.95"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></radialGradient>` +
    '</defs>'
  const S = `stroke="${NAVY}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`

  // 후광 + 회전 광선
  let rays = ''
  for (let k = 0; k < 12; k++) {
    const a = (k * 30 * Math.PI) / 180
    const a1 = a - 0.09
    const a2 = a + 0.09
    rays += `<path d="M60 74L${(60 + Math.cos(a1) * 66).toFixed(1)} ${(74 + Math.sin(a1) * 66).toFixed(1)}L${(60 + Math.cos(a2) * 66).toFixed(1)} ${(74 + Math.sin(a2) * 66).toFixed(1)}Z"/>`
  }
  const aura = own ? `<circle cx="60" cy="74" r="62" fill="url(#${gG})"/><g class="sup-rays" fill="${p.glow}" opacity="0.34">${rays}</g>` : ''

  // 날개(좌우 대칭): 깃털이 몸통 옆에서 부채꼴로 솟는다
  const nW = p.wings
  let wing = ''
  for (let k = 0; k < nW; k++) {
    const ang = 8 + k * (84 / Math.max(1, nW - 1))
    const L = 62 - k * (30 / Math.max(1, nW - 1)) + i * 2
    wing += `<path d="${feather(L + 10)}" transform="translate(34 72) rotate(${-(ang + 5)})" fill="${p.lo}" ${S}/>`
  }
  for (let k = 0; k < nW; k++) {
    const ang = 8 + k * (84 / Math.max(1, nW - 1))
    const L = 62 - k * (30 / Math.max(1, nW - 1)) + i * 2
    wing += `<path d="${feather(L)}" transform="translate(36 70) rotate(${-ang})" fill="url(#${gM})" ${S}/><path d="M0 -6L0 -${(L * 0.7).toFixed(1)}" transform="translate(36 70) rotate(${-ang})" stroke="${p.hi}" stroke-width="1.4" opacity="0.8" fill="none"/>`
  }
  const wings = `<g>${wing}</g><g transform="translate(120 0) scale(-1 1)">${wing}</g>`

  // 받침: 계단식 + 보석 줄
  const base =
    `<rect x="24" y="148" width="72" height="14" rx="4" fill="url(#${gM})" ${S}/>` +
    `<rect x="34" y="138" width="52" height="12" rx="3" fill="url(#${gB})" ${S}/>` +
    `<circle cx="38" cy="155" r="2.2" fill="${p.gem}"/><circle cx="60" cy="155" r="2.6" fill="${p.gem}"/><circle cx="82" cy="155" r="2.2" fill="${p.gem}"/>`
  // 줄기 + 매듭
  const stem =
    `<path d="M51 138C56 124 56 112 54 102L66 102C64 112 64 124 69 138Z" fill="url(#${gB})" ${S}/>` +
    `<ellipse cx="60" cy="120" rx="10" ry="5.2" fill="url(#${gM})" ${S}/>` +
    `<ellipse cx="60" cy="108" rx="8" ry="3.8" fill="url(#${gM})" ${S}/>`
  // 컵 몸통 + 테두리 + 안쪽 빛
  const bowl =
    `<path d="M28 52C28 80 43 102 60 105C77 102 92 80 92 52Z" fill="url(#${gB})" ${S}/>` +
    `<ellipse cx="60" cy="52" rx="32" ry="7.5" fill="url(#${gM})" ${S}/>` +
    `<ellipse cx="60" cy="52" rx="26" ry="4.6" fill="${own ? p.glow : '#3a2f58'}" stroke="${NAVY}" stroke-width="1.4"/>`
  // 띠 장식 + 가운데 보석
  const band =
    `<path d="M33 70C45 77 75 77 87 70" fill="none" stroke="${NAVY}" stroke-width="2" opacity="0.55"/>` +
    `<path d="M60 64L69 76L60 90L51 76Z" fill="${p.gem}" ${S}/>` +
    `<path d="M60 67L64 75L60 79L56 75Z" fill="#fff" opacity="0.75"/>`
  // 꼭대기 장식
  let top = ''
  if (i >= 2) {
    top += `<path d="M42 47L45 31L52 41L56 24L60 38L64 24L68 41L75 31L78 47Z" fill="url(#${gM})" ${S}/><circle cx="45" cy="31" r="2.6" fill="${p.gem}"/><circle cx="75" cy="31" r="2.6" fill="${p.gem}"/><circle cx="60" cy="38" r="3" fill="${p.gem}" stroke="${NAVY}" stroke-width="1.2"/>`
    top += `<circle cx="60" cy="14" r="11" fill="url(#${gG})"/><path d="M60 4L68 14L60 25L52 14Z" fill="${i === 3 ? '#ffffff' : p.gem}" ${S}/><path d="M60 7L64 13L60 17L56 13Z" fill="#fff" opacity="0.8"/>`
  } else {
    top += `<path d="M60 28C54 34 52 40 54 45C56 48 64 48 66 45C68 40 66 34 60 28Z" fill="${p.glow}" ${S}/><circle cx="60" cy="41" r="4.2" fill="${p.gem}" ${S}/>`
  }
  const twinkle = own
    ? `<g fill="#fff" stroke="${p.mid}" stroke-width="0.8"><path class="sup-tw" d="${spark(20, 24, 7)}"/><path class="sup-tw d2" d="${spark(102, 36, 6)}"/><path class="sup-tw d3" d="${spark(14, 90, 5)}"/><path class="sup-tw d4" d="${spark(108, 96, 6)}"/><path class="sup-tw d3" d="${spark(28, 130, 4.5)}"/><path class="sup-tw" d="${spark(94, 128, 4.5)}"/>${i === 3 ? `<path class="sup-tw d2" d="${spark(60, 8, 7)}"/>` : ''}</g>`
    : ''
  const facets = own && i === 3 ? `<path d="M28 52L60 105L92 52M44 52L60 105L76 52M60 52V105" fill="none" stroke="#fff" stroke-width="1" opacity="0.55"/>` : ''
  svg.innerHTML = defs + aura + wings + base + stem + bowl + facets + band + top + twinkle
  return svg
}

// 고대 황금 신전 & 차원 포탈 (viewBox 180x130)
export function templeArt(gotN, allOwn = false) {
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('class', `sup-temple-art${allOwn ? ' active' : ' locked'}`)
  svg.setAttribute('viewBox', '0 0 180 130')
  const defs =
    '<defs>' +
    '<radialGradient id="portalGlow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff8d6"/><stop offset="45%" stop-color="#ff7eb3"/><stop offset="80%" stop-color="#7b4dff"/><stop offset="100%" stop-color="#1d1436"/></radialGradient>' +
    '<linearGradient id="portalLockG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2d1d4d"/><stop offset="100%" stop-color="#130c24"/></linearGradient>' +
    '</defs>'

  // 삼각 지붕 페디먼트 + 황금 태양 부조
  const roof =
    '<path d="M90 10L172 42H8Z" fill="#ffe27a" stroke="#2b1e4a" stroke-width="3" stroke-linejoin="round"/>' +
    '<circle cx="90" cy="29" r="8" fill="#fffaf0" stroke="#2b1e4a" stroke-width="2"/>' +
    '<polygon points="90,23 92,27.5 96,28 93,31 94,35 90,32.5 86,35 87,31 84,28 88,27.5" fill="#ffc93c"/>'

  // 대리석 프리즈 빔 + 4개 트로피 보석 소켓
  const gems = [
    { x: 38, c: '#ff5d73', on: gotN >= 1 }, // 동: 루비
    { x: 72, c: '#4da3ff', on: gotN >= 2 }, // 은: 사파이어
    { x: 108, c: '#ffc93c', on: gotN >= 3 }, // 금: 토파즈
    { x: 142, c: '#e6f7ff', on: gotN >= 4 }, // 다이아: 스타 크리스탈
  ]
  let friezeGems = ''
  for (const g of gems) {
    friezeGems += `<circle cx="${g.x}" cy="47" r="4.2" fill="${g.on ? g.c : '#3a2a5e'}" stroke="#2b1e4a" stroke-width="1.6"/>`
    if (g.on) friezeGems += `<circle cx="${g.x - 1.2}" cy="45.5" r="1.3" fill="#ffffff"/>`
  }
  const frieze =
    '<rect x="14" y="42" width="152" height="10" rx="2" fill="#fffaf0" stroke="#2b1e4a" stroke-width="2.5"/>' +
    friezeGems

  // 대리석 기둥 4개
  const cols =
    '<rect x="20" y="52" width="10" height="56" rx="2" fill="#f8f4ff" stroke="#2b1e4a" stroke-width="2.2"/>' +
    '<rect x="58" y="52" width="10" height="56" rx="2" fill="#f8f4ff" stroke="#2b1e4a" stroke-width="2.2"/>' +
    '<rect x="112" y="52" width="10" height="56" rx="2" fill="#f8f4ff" stroke="#2b1e4a" stroke-width="2.2"/>' +
    '<rect x="150" y="52" width="10" height="56" rx="2" fill="#f8f4ff" stroke="#2b1e4a" stroke-width="2.2"/>'

  // 신전 기단 계단
  const steps =
    '<rect x="8" y="108" width="164" height="8" rx="2" fill="#fffaf0" stroke="#2b1e4a" stroke-width="2.5"/>' +
    '<rect x="2" y="116" width="176" height="9" rx="2" fill="#e8e0f5" stroke="#2b1e4a" stroke-width="2.5"/>'

  // 중앙 포탈 아치문
  let portalInner = ''
  if (allOwn) {
    // 4개 완료 시: 소용돌이치는 오로라 포탈
    portalInner =
      '<path d="M68 108V74C68 58 112 58 112 74V108Z" fill="url(#portalGlow)" stroke="#2b1e4a" stroke-width="2.5"/>' +
      '<g class="temple-vortex">' +
      '<ellipse cx="90" cy="84" rx="16" ry="20" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="6 4" opacity="0.9"/>' +
      '<ellipse cx="90" cy="84" rx="9" ry="12" fill="none" stroke="#ffebad" stroke-width="2.2" stroke-dasharray="4 3"/>' +
      '<circle cx="90" cy="84" r="5" fill="#ffffff"/>' +
      '</g>'
  } else {
    // 미완료 시: 신비로운 보랏빛 우주와 고대 봉인 자물쇠
    portalInner =
      '<path d="M68 108V74C68 58 112 58 112 74V108Z" fill="url(#portalLockG)" stroke="#2b1e4a" stroke-width="2.5"/>' +
      '<path d="M72 82q18 10 36 0M72 94q18 10 36 0" fill="none" stroke="#5d4588" stroke-width="2" stroke-dasharray="3 3"/>' +
      '<circle cx="90" cy="84" r="10" fill="#2b1e4a" stroke="#8a6bc9" stroke-width="1.8"/>' +
      '<rect x="85" y="81" width="10" height="9" rx="1.5" fill="#ffc93c" stroke="#2b1e4a" stroke-width="1.5"/>' +
      '<path d="M87 81v-3a3 3 0 0 1 6 0v3" fill="none" stroke="#2b1e4a" stroke-width="1.5"/>'
  }

  svg.innerHTML = defs + portalInner + cols + frieze + roof + steps
  return svg
}

function won(n) {
  return (getLang() === 'en' ? 'KRW ' : '₩') + fmt(n)
}
function fmt(n) {
  return n.toLocaleString('en-US')
}

export function supporterIsleScreen(ctx) {
  return () => {
    const head = pageHead(ctx, t('supTitle'), { tone: 'pink', coinRight: true })
    const mapEl = h('div', { class: 'isle-map' })
    const board = h('div', { class: 'isle-board' })
    const body = h('div', { class: 'pg-body isle-body' }, mapEl, board)
    const root = h('div', { class: 'pg pg-isle' }, head.el, body)
    const timers = []
    let dead = false
    let isle3D = null
    let warping = false

    // 3D 환경 및 조이스틱 초기화
    function init3D() {
      if (isle3D || dead) return
      const s = store.get()
      const uName = displayName(s, getLang())

      isle3D = createIsle3D(mapEl, {
        getSupport: () => getSupport(),
        getSpaceGate: () => spaceGateProgress(),
        getUserName: () => uName,
        getAvatarState: () => store.get().avatar,
        onNearTrophy: (i, own) => {
          ctx.nav.push('trophy', { i })
        },
        onLeaveTrophy: (i) => {},
        onNearTemple: (open) => {
          // 2026-11-20: 포탈은 "8개국 전 스테이지 클리어"로 열린다(후원 트로피와 무관)
          const g = spaceGateProgress()
          if (open) {
            // 2026-11-21: 확인 팝업 없이 바로 차원 이동 연출 → 우주맵 (팝업의 [입장]이 먹히지 않던 문제도 함께 피한다)
            if (warping) return
            warping = true
            isle3D.cheer()
            isle3D.popBubble('🌀 포탈로 출발!')
            playPortalWarp(() => { warping = false; ctx.nav.push('spacemap') })
          } else {
            isle3D.popBubble('🔒 아직 봉인되어 있어!')
            ctx.soon(t('templeName'), t('templeLockedBody', { a: g.cleared, b: g.total }))
          }
        },
        onLeaveTemple: () => {},
      })
    }

    function render() {
      const sp = getSupport()
      const gotN = sp.earned.filter(Boolean).length
      const allOwn = sp.earned.every(Boolean)

      if (isle3D) {
        isle3D.updateSupport(sp)
      }

      // 하단 집계판
      const nextI = sp.earned.indexOf(false)
      const next = nextI < 0 ? null : TROPHY_TIERS[nextI]
      const prev = nextI <= 0 ? 0 : TROPHY_TIERS[nextI - 1]
      const pct = next ? Math.max(0, Math.min(100, ((sp.total - prev) / (next - prev)) * 100)) : 100

      // 개발자/테스터용 포탈 강제 개방 토글 버튼 (포탈 열림/닫힘·입장 연출을 실시간으로 확인)
      const gate = spaceGateProgress()
      const testToggle = isUnlimited()
        ? h(
            'button',
            {
              type: 'button',
              class: 'btn btn-sub test-trophy-btn',
              style: 'margin-bottom:8px;font-size:12px;background:#f3e8ff;border-color:#b580ff',
              onclick: () => {
                store.saveValue('gateTestOpen', !store.loadValue('gateTestOpen', false))
                if (isle3D) isle3D.updateSupport(getSupport())
                render()
                if (isle3D) isle3D.popBubble(spaceGateProgress().open ? '✨ 포탈이 활성화되었어요!' : '🔒 신전이 다시 봉인되었어요')
              },
            },
            store.loadValue('gateTestOpen', false) ? '🧪 [테스트] 포탈 봉인하기' : '🧪 [테스트] 포탈 즉시 개방',
          )
        : null

      // 포탈 진행도 대시보드: 전체 X/160 + 나라별 막대 (포탈이 열리는 조건을 한눈에)
      const gatePct = gate.total ? Math.round((gate.cleared / gate.total) * 100) : 0
      const gatePanel = h(
        'div',
        { class: `isle-gate${gate.open ? ' open' : ''}` },
        h('h3', {}, '🌀 ' + t('gateTitle')),
        h('div', { class: 'isle-gate-count' }, h('b', {}, `${gate.cleared} / ${gate.total}`), h('small', {}, `${gatePct}%`)),
        h('div', { class: 'isle-bar' }, h('i', { style: `width:${gatePct}%` })),
        h(
          'div',
          { class: 'isle-gate-grid' },
          ...gate.countries.map((c) =>
            h(
              'div',
              { class: `isle-gate-row${c.cleared >= c.total ? ' full' : ''}`, title: `${c.cleared}/${c.total}` },
              h('span', { class: 'isle-gate-name' }, pick(countryName(c.id))),
              h('span', { class: 'isle-gate-mini' }, h('i', { style: `width:${(c.cleared / c.total) * 100}%` })),
              h('em', {}, `${c.cleared}`),
            ),
          ),
        ),
        h('p', { class: 'pur-note' }, gate.open ? t('gateOpenHint') : t('gateHint')),
      )

      // null 을 그대로 넘기면 화면에 글자 "null" 이 찍힌다 → 테스트 버튼이 없을 땐 빼고 넘긴다
      // 세로 화면에서 페이지가 아래로 넘치지 않게: 집계판은 바닥에 접힌 한 줄(포탈 진행도)로 두고, 누르면 위로 펼쳐진다
      const setBoardOpen = (o) => { board.classList.toggle('open', o); sum.setAttribute('aria-expanded', o ? 'true' : 'false'); if (isle3D) isle3D.setBadgesHidden(o) }
      const sum = h('button', { type: 'button', class: 'isle-sum', 'aria-expanded': board.classList.contains('open') ? 'true' : 'false', onclick: () => setBoardOpen(!board.classList.contains('open')) },
        h('span', { class: 'isle-sum-t' }, '🌀 ' + t('gateTitle')), h('span', { class: 'isle-sum-bar' }, h('i', { style: `width:${gatePct}%` })), h('b', {}, `${gate.cleared}/${gate.total}`), h('span', { class: 'isle-sum-ar', 'aria-hidden': 'true' }, '▲'))
      // 2026-11-22: 접었다 펼 때 탭만 되고 손가락으로 끌어 올리고 내리기는 안 된다는 피드백 —
      // 핸들(요약줄)을 위/아래로 끌면(8px 넘게 움직이면) 그 방향대로 펴고 접는다. 작게만 움직였으면 원래의 탭으로 처리.
      let dragY0 = null
      sum.addEventListener('pointerdown', (e) => { dragY0 = e.clientY; sum.setPointerCapture?.(e.pointerId) })
      sum.addEventListener('pointermove', (e) => {
        if (dragY0 == null) return
        const dy = e.clientY - dragY0
        if (dy < -8) setBoardOpen(true)
        else if (dy > 8) setBoardOpen(false)
      })
      const endDrag = () => { dragY0 = null }
      sum.addEventListener('pointerup', endDrag); sum.addEventListener('pointercancel', endDrag)
      board.replaceChildren(
        sum,
        ...(testToggle ? [testToggle] : []),
        gatePanel,
        h('h3', {}, t('isleBoard')),
        h('div', { class: 'isle-total' }, h('small', {}, t('isleTotal')), h('b', {}, won(sp.total))),
        h('div', { class: 'isle-bar' }, h('i', { style: `width:${pct.toFixed(1)}%` })),
        h('p', { class: 'isle-next' }, next ? t('isleNext', { n: fmt(next - sp.total), name: t(TIER_KEYS[nextI]) }) : t('isleAll')),
        h(
          'div',
          { class: 'isle-rows' },
          h('div', {}, h('small', {}, t('isleSup')), h('b', {}, won(sp.sup)), h('em', {}, t('isleTimes', { n: sp.supN }))),
          h('div', {}, h('small', {}, t('isleBuy')), h('b', {}, won(sp.buy)), h('em', {}, t('isleTimes', { n: sp.buyN }))),
          h('div', {}, h('small', {}, t('isleTrophies', { a: gotN, b: 4 })), h('b', {}, '🏆'.repeat(gotN) || '—')),
        ),
        h('p', { class: 'pur-note' }, t('supNote')),
        h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.push('shop', { tab: 2, support: true }) }, t('shopSupportBtn')),
      )
    }

    return {
      el: root,
      show() {
        init3D()
        render()
        head.cbar.update()
        // 최초 입장 안내: 포탈이 열리는 조건(8개국 전 스테이지 클리어). 게임 저장과 별개 키로 한 번만 보여 준다
        if (!store.loadValue('isleGuideSeen', false)) {
          store.saveValue('isleGuideSeen', true)
          timers.push(setTimeout(() => ctx.soon(t('isleGuideTitle'), t('isleGuideBody')), 350))
        }
      },
      relabel() {
        head.titleEl.textContent = t('supTitle')
        render()
      },
      destroy() {
        dead = true
        if (isle3D) {
          isle3D.destroy()
          isle3D = null
        }
        timers.forEach(clearTimeout)
        head.cbar.destroy()
      },
    }
  }
}

// 트로피 자세히 보기: 큰 트로피 + 이름 + 받는 조건
export function trophyPopup(ctx) {
  return (params) => {
    const i = params && Number.isInteger(params.i) ? params.i : 0
    const holder = h('div', { class: 'trophy-big' })
    const text = h('div', {})
    function render() {
      const sp = getSupport()
      const own = sp.earned[i]
      holder.replaceChildren(trophyArt(i, own))
      text.replaceChildren(
        h('b', { class: 'trophy-name' }, own ? t(TIER_KEYS[i]) : '???'),
        h('p', { class: 'pp-body' }, own ? t('trophyGot', { n: fmt(TROPHY_TIERS[i]) }) : t('trophyNeed', { n: fmt(TROPHY_TIERS[i]), left: fmt(Math.max(0, TROPHY_TIERS[i] - sp.total)) })),
      )
    }
    const sp = getSupport()
    const own = sp.earned[i]
    const supportBtn = !own
      ? h(
          'button',
          {
            type: 'button',
            class: 'btn btn-primary pp-btn',
            style: 'margin-bottom:8px;',
            onclick: () => {
              ctx.nav.back()
              if (ctx.buySupporter) ctx.buySupporter(1)
              else if (ctx.nav) ctx.nav.push('shop')
            },
          },
          '💛 개발자 후원하고 트로피 받기',
        )
      : null

    const ui = popupShell(
      { title: t('supTitle'), tone: 'pink', onBackdrop: () => ctx.nav.back(), cls: 'settings-sheet' },
      holder,
      text,
      supportBtn,
      h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.back() }, t('close')),
    )
    return { el: ui.el, show: render }
  }
}

// 비밀 스테이지 입장 팝업 (4개 트로피 모았을 때 신전 포탈 워프 → 우주맵. docs/planning/SPACE_STAGE_PLAN.md 3-1절: 로켓 발사 연출은 spacemap.js 진입 때 보여 준다)
export function secretStageModal(ctx) {
  return () => {
    const portalHolder = h('div', { class: 'secret-portal-preview' }, templeArt(4, true))
    const desc = h(
      'div',
      { class: 'secret-portal-desc' },
      h('b', { class: 'sp-portal-title' }, t('templeOpenTitle')),
      h('p', { class: 'pp-body' }, t('templeOpenBody')),
    )
    const enterBtn = h(
      'button',
      {
        type: 'button',
        class: 'btn btn-primary pp-btn',
        onclick: () => {
          // nav.back() 은 history.back() 을 호출하는 비동기 동작(나중에 popstate 로 스택을 줄인다).
          // 그 직후 nav.push() 를 동기로 실행하면, push 가 쌓은 'spacemap' 을 뒤늦게 도착한 back() 의
          // popstate 가 스택 깊이 착각으로 다시 pop 해버려 "입장을 눌러도 안 넘어가는" 버그가 났다.
          // replaceTop 은 완전히 동기(history.replaceState)라서 이 팝업만 'spacemap' 으로 그 자리에서 바꾼다.
          // 2026-11-20: 차원으로 빨려 들어가는 연출 후(화면이 하얗게 번쩍이는 순간) 우주맵으로 갈아끼운다
          enterBtn.disabled = true
          playPortalWarp(() => ctx.nav.replaceTop('spacemap'))
        },
      },
      t('templeWarpBtn'),
    )
    const ui = popupShell(
      { title: t('templeName'), tone: 'mint', onBackdrop: () => ctx.nav.back(), cls: 'portal-sheet' },
      portalHolder,
      desc,
      enterBtn,
      h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.back() }, t('close')),
    )
    return { el: ui.el }
  }
}
