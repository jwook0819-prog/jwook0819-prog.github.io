// 세계 지도 (2026-12 붐힐마을 가상 세계지도): 실제 지구 지도 대신 붐힐마을 세계관 지도 그림(assets/boomhill/map/boomhill-worldmap.png)을 배경으로 쓴다.
// 지도 위의 지역(붐힐 광장 · 아케이드 거리 · 크레이지파크 · 버블 항구 · 해적의 만)을 누르면 그 구역의 스테이지 길로 들어가고,
// 잠긴 구역은 앞 스테이지를 깨야 열린다고 알려 준다. 지역마다 별 현황(★ n/m)을 함께 보여 준다.
// 아래 '다른 세계' 띠에는 붐힐마을 밖의 나라(한국·일본…)를 두어 진행을 이어 갈 수 있게 한다(해금 규칙은 world.js 그대로).
import * as store from '../storage.js?v=20'
import { h, icon } from '../ui/dom.js?v=20'
import { t, pick } from '../ui/i18n.js?v=20'
import { pageHead } from '../ui/page.js?v=20'
import { COUNTRIES, isUnlocked, isCleared, currentCountry } from '../world.js?v=20'
import { nextCountry } from '../fxIntro.js?v=20'
import { isUnlimited } from '../testMode.js?v=20'
import { ENT_UNLOCK } from '../iapConfig.js?v=20'
import { getSupport } from '../iap.js?v=20'
import { BOOMHILL_REGIONS, BH_MAP_LABELS } from '../worldmapData.js?v=20'

// 붐힐마을 지역: 지도 그림 위 좌표(비율)와 이 구역이 담당하는 스테이지 번호 (worldmapData.js)
const REGIONS = BOOMHILL_REGIONS

export function worldScreen(ctx) {
  return ({ fromMap = false, unlock = '' } = {}) => {
    const head = pageHead(ctx, t('worldTitle'), { tone: 'sky' })
    const map = h('div', { class: 'bhwm', style: "background-image:url('./assets/boomhill/map/boomhill-worldmap.png')" })
    const gate = h('div', { class: 'bhwm-gate' })
    const root = h('div', { class: 'pg pg-world bhwm-page' }, head.el, map, gate)
    const timers = []

    const bhStars = () => store.get().progress.boomhill.stars
    const totalStars = (list) => list.reduce((a, no) => a + (bhStars()[no - 1] || 0), 0)
    const regionOpen = (r) => isUnlimited() || r.stages[0] === 1 || (bhStars()[r.stages[0] - 2] || 0) > 0

    function openRegion(r, open) {
      if (!open) {
        const need = ctx.getStage(r.stages[0] - 1)
        ctx.soon(pick(r.name), t('bhRegionLocked', { name: pick(need.name) }))
        return
      }
      ctx.country = 'boomhill'
      if (fromMap) ctx.nav.back()
      else ctx.nav.push('stagemap')
    }

    function renderMap() {
      map.replaceChildren()
      // 지역 노드: 그림 위에 앉히고, 잠긴 구역은 흐리게
      for (const r of REGIONS) {
        const open = regionOpen(r)
        const got = totalStars(r.stages)
        const max = r.stages.length * 3
        const done = r.stages.every((no) => (bhStars()[no - 1] || 0) > 0)
        const btn = h(
          'button',
          {
            type: 'button',
            class: `bhwm-region${open ? ' open' : ' locked'}${done ? ' done' : ''}`,
            style: `left:${(r.x * 100).toFixed(2)}%;top:${(r.y * 100).toFixed(2)}%`,
            'aria-label': `${pick(r.name)} ${t('worldStars', { a: got, b: max })}`,
            onclick: () => openRegion(r, open),
          },
          h('span', { class: 'bhr-pin' }, h('span', { class: 'bhr-art', 'aria-hidden': 'true' }, r.art), open ? null : h('span', { class: 'bhr-lock' }, icon('lock'))),
          h('span', { class: 'bhr-card' },
            h('b', { class: 'bhr-name' }, pick(r.name)),
            h('small', { class: 'bhr-sub' }, pick(r.sub)),
            h('span', { class: 'bhr-meta' },
              h('span', { class: 'bhr-range' }, `${r.stages[0]}–${r.stages[r.stages.length - 1]}`),
              h('i', { class: 'bhr-dot' }),
              h('span', { class: 'bhr-stars' }, icon('star', 'on'), t('worldStars', { a: got, b: max })),
            ),
          ),
        )
        map.append(btn)
      }
      // 지도 위 로고 (그림 위쪽 하늘에 얹는다)
      for (const l of BH_MAP_LABELS) map.append(h('span', { class: 'bhwm-tag', style: `left:${(l.x * 100).toFixed(2)}%;top:${(l.y * 100).toFixed(2)}%` }, pick(l.text)))
      map.append(
        h('div', { class: 'bhwm-logo', 'aria-hidden': 'true' },
          h('span', { class: 'bhwm-logo-en' }, 'BOOMHILL VILLAGE'),
          h('span', { class: 'bhwm-logo-ko' }, '붐힐마을 세계지도'),
        ),
      )
    }

    function renderGate() {
      gate.replaceChildren()
      const others = COUNTRIES.filter((c) => c.id !== 'boomhill')
      const next = nextCountry(COUNTRIES.map((c) => c.id))
      const row = h('div', { class: 'bhwm-gate-row' })
      for (const c of others) {
        const open = isUnlocked(c.id)
        const stars = store.get().progress[c.id].stars.reduce((a, b) => a + b, 0)
        const btn = h(
          'button',
          {
            type: 'button',
            class: `bhwm-chip${open ? ' open' : ' locked'}${isCleared(c.id) ? ' done' : ''}${unlock === c.id ? ' fresh' : ''}`,
            'aria-label': pick(c.name),
            onclick: () => {
              if (open && c.available) {
                ctx.country = c.id
                ctx.nav.push('stagemap')
              } else if (!open && c.available && ENT_UNLOCK[c.id]) {
                ctx.nav.push('confirm', { title: pick(c.name), text: t('worldLockedBody') + '\n' + t('worldLockedTicket'), okText: t('worldTicketBtn'), onOk: () => ctx.nav.push('shop', { tab: 2, focus: c.id }) })
              } else if (!open) ctx.soon(pick(c.name), t('worldLockedBody'))
              else ctx.soon(pick(c.name), t('worldSoonBody'))
            },
          },
          h('span', { class: 'bhwm-chip-name' }, pick(c.name)),
          h('span', { class: 'bhwm-chip-meta' }, open ? h('span', {}, icon('star', 'on'), ` ${stars}/${c.stars}`) : h('span', {}, icon('lock'), ` ${t('worldLockTag')}`)),
        )
        row.append(btn)
      }
      // 후원자의 섬도 여기서 이어진다 (지구 지도 시절의 진입점을 그대로 살린다)
      const sup = getSupport()
      const got = sup.earned.filter(Boolean).length
      row.append(h('button', { type: 'button', class: 'bhwm-chip open sponsor', 'aria-label': t('sponsorName'), onclick: () => ctx.nav.push('supporterisle') },
        h('span', { class: 'bhwm-chip-name' }, t('sponsorName')),
        h('span', { class: 'bhwm-chip-meta' }, t('sponsorTrophies', { a: got, b: 4 })),
      ))
      gate.append(
        h('div', { class: 'bhwm-gate-head' },
          h('b', {}, t('bhwmGateTitle')),
          next ? h('small', {}, t('worldNextTitle'), ' ', pick(next.name)) : null,
        ),
        row,
      )
    }

    return {
      el: root,
      show() {
        renderMap()
        renderGate()
        head.cbar.update()
        if (unlock) {
          const c = COUNTRIES.find((x) => x.id === unlock)
          timers.push(setTimeout(() => ctx.toast(c ? `${pick(c.name)} ${t('bhwmUnlocked')}` : t('bhwmUnlocked')), 500))
        }
      },
      relabel() {
        head.titleEl.textContent = t('worldTitle')
        renderMap()
        renderGate()
      },
      destroy() {
        timers.forEach(clearTimeout)
        head.cbar.destroy()
      },
    }
  }
}
