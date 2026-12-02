// 도감 화면: 나라 탭(한국만 열림) · 상품 칸 2열 3행 · 나라 완성 보상 바. 칸을 누르면 상세 시트(3D 돌려 보기, screens/dexdetail.js)
import * as store from '../storage.js'
import { h, icon } from '../ui/dom.js'
import { t, pick, getLang } from '../ui/i18n.js'
import { pageHead } from '../ui/page.js'
import { silhouette } from '../ui/silhouette.js'
import { PRODUCT_TYPES, GRADE } from '../products.js'
import { COUNTRIES, isUnlocked } from '../world.js'
import * as C from '../collection.js'

export const TIER_LETTER = ['B', 'S', 'G', 'P', 'D'] // 티어 배지 글자 (브론즈·실버·골드·플래티넘·다이아몬드)

export function gradeTag(grade) {
  const g = GRADE[grade]
  return h('span', { class: `grade-tag g${grade}` }, h('span', { class: 'gstars' }, '★'.repeat(grade)), getLang() === 'en' ? g.en || g.ko : g.ko)
}

const globalSiloCache = {} // id → 실루엣 dataURL (세션 전역 캐싱)

export function dexScreen(ctx) {
  return () => {
    const head = pageHead(ctx, t('dexTitle'), { tone: 'mint' })
    let country = ctx.country
    const tabs = h('div', { class: `pg-tabs five${COUNTRIES.length > 5 ? ' scroll' : ''}` }) // 나라가 6개 이상이면 한 줄 가로 스크롤(360폭에서 글자 잘림 방지)
    const info = h('div', { class: 'dx-info' })
    const grid = h('div', { class: 'dx-grid' })
    const note = h('div', { class: 'dx-note' })
    const scroll = h('div', { class: 'pg-body' }, info, grid, note)
    const setBar = h('div', { class: 'dx-set' })
    const root = h('div', { class: 'pg pg-dex' }, head.el, tabs, scroll, setBar)
    const silo = globalSiloCache

    function renderTabs() {
      tabs.replaceChildren(
        ...COUNTRIES.map((c) => {
          const open = isUnlocked(c.id) && c.available
          return h(
            'button',
            {
              type: 'button',
              class: `pg-tab${c.id === country ? ' on' : ''}${open ? '' : ' locked'}`,
              onclick: () => {
                if (!open) return ctx.toast(t('dexLocked'))
                country = c.id
                render()
                makeSilhouettes()
              },
            },
            open ? null : icon('lock', 'tab-lock'),
            pick(c.name),
          )
        }),
      )
      if (tabs.classList.contains('scroll'))
        requestAnimationFrame(() => {
          // 고른 탭이 보이게. scrollIntoView 는 overflow:hidden 인 위쪽 칸까지 밀어 올려 화면이 어긋날 수 있어 탭 줄만 직접 옮긴다
          const on = tabs.querySelector('.pg-tab.on')
          if (on) tabs.scrollLeft = on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2
        })
    }

    function renderGrid() {
      const items = C.COUNTRY_ITEMS[country]
      const have = C.countryOwned(country)
      const cdef = COUNTRIES.find((c) => c.id === country)
      info.replaceChildren(
        h('div', { class: 'dx-info-top' }, h('b', { class: 'num' }, t('dexCollected', { a: have, b: items.length })), h('span', {}, t('dexCountryItems', { c: pick(cdef.name) }))),
        h('div', { class: 'qc-bar dx-bar' }, h('div', { class: 'qc-fill', style: `width:${Math.round((have / items.length) * 100)}%` })),
      )
      const col = store.get().collection
      grid.replaceChildren(
        ...items.map((id) => {
          const type = PRODUCT_TYPES[id]
          const c = col[id]
          const own = c && c.count > 0
          // 실루엣을 못 만든 기기에서는 썸네일을 CSS 로 검게 칠해 보여 준다 (빈 src 는 깨진 그림 아이콘이 나옴)
          const src = own ? ctx.thumbs()[id] : silo[id] || ctx.thumbs()[id]
          const img = h('img', { alt: '', class: !own && !silo[id] ? 'dc-nosilo' : '' })
          if (src) img.src = src
          img.onerror = () => img.removeAttribute('src')
          const ti = own ? C.tierInfo(id) : null
          const tier = ti ? ti.tier : 0
          const card = h(
            'button',
            { type: 'button', class: `dcard g${type.grade}${own ? ' own' : ' empty'}${tier ? ` tier-${tier}` : ''}`, 'data-id': id, onclick: () => onCard(id, own, card) },
            h('div', { class: 'dc-img' }, img),
            h('div', { class: 'dc-name' }, own ? pick(type.name) : '???'),
            h('div', { class: 'dc-tag' }, gradeTag(type.grade)),
            own ? h('div', { class: 'dc-foot' }, h('span', { class: 'dc-count' }, h('b', { class: 'num' }, t('dexOwned', { n: c.count }))), c.shards > 0 ? h('span', { class: 'dc-shard' }, t('dexShards', { n: c.shards })) : null) : null,
            own && c.new ? h('span', { class: 'dc-new' }, t('dexNew')) : null,
            tier >= 4 ? h('span', { class: 'dc-deco', 'aria-hidden': 'true' }, h('b'), h('b'), h('b'), h('b')) : null,
            tier ? h('span', { class: 'dc-tier', 'aria-hidden': 'true' }, TIER_LETTER[tier - 1]) : null,
            ti && ti.claimable ? h('i', { class: 'dc-claim' }) : null,
          )
          return card
        }),
      )
      note.textContent = t('dexKinds', { a: C.ownedKinds(), b: C.totalKinds() })
    }

    function renderSet() {
      const items = C.COUNTRY_ITEMS[country]
      const cdef = COUNTRIES.find((c) => c.id === country)
      const have = C.countryOwned(country)
      const claimed = C.setClaimed(country)
      const can = C.canClaimSet(country)
      const btn = h(
        'button',
        {
          type: 'button',
          class: `btn dx-claim${can ? ' btn-primary' : ' btn-sub'}`,
          disabled: !can,
          onclick: () => {
            const done = (n) => {
              if (n) ctx.toast(t('gotCoins', { n }))
              render()
            }
            const r = C.claimSet(country)
            if (r && typeof r.then === 'function') {
              // 서버 모드: 서버가 도감 6종을 확인해 지급. 처리 중 중복 탭 방지
              btn.disabled = true
              r.then(done, (e) => {
                ctx.toast(e && e.code === 'offline' ? t('srvNeedOnline') : t('srvError'))
                render()
              })
            } else done(r)
          },
        },
        claimed ? t('claimed') : t('dexSetClaim', { n: cdef.setReward }),
      )
      setBar.replaceChildren(
        h('div', { class: 'dx-set-text' }, h('b', {}, t('dexSetTitle', { c: pick(cdef.name) })), h('span', { class: 'num' }, claimed ? t('dexSetDone') : `${have}/${items.length}`)),
        btn,
      )
      setBar.classList.toggle('ready', can)
    }

    function onCard(id, own, card) {
      if (!own) {
        card.classList.remove('shake')
        void card.offsetWidth
        card.classList.add('shake')
        ctx.toast(t('dexNotYet'))
        return
      }
      C.clearNew(id)
      card.querySelector('.dc-new')?.remove()
      ctx.nav.push('dexdetail', { id })
    }

    function render() {
      renderTabs()
      renderGrid()
      renderSet()
    }

    // 미획득 칸 실루엣은 한 번 만들어 두면 다시 쓴다 (전 국가 48종 전수 생성 및 캐싱)
    async function makeSilhouettes() {
      const thumbs = ctx.thumbs()
      if (!thumbs) return
      // 현재 선택된 나라부터 우선 생성하여 화면 즉시 갱신
      const cur = C.COUNTRY_ITEMS[country] || []
      let changed = false
      for (const id of cur) {
        if (!silo[id] && thumbs[id]) {
          try {
            silo[id] = await silhouette(id, thumbs[id])
            changed = true
          } catch {
            silo[id] = ''
          }
        }
      }
      if (changed) renderGrid()

      // 나머지 모든 국가도 백그라운드에서 미리 생성해 두어 탭 전환 시 박스 현상 영구 차단
      for (const c of COUNTRIES) {
        if (c.id === country) continue
        for (const id of (C.COUNTRY_ITEMS[c.id] || [])) {
          if (!silo[id] && thumbs[id]) {
            try {
              silo[id] = await silhouette(id, thumbs[id])
            } catch {
              silo[id] = ''
            }
          }
        }
      }
      renderGrid()
    }

    const onTierClaimed = () => renderGrid()
    document.addEventListener('dex-tier-claimed', onTierClaimed)

    return {
      el: root,
      show() {
        render()
        head.cbar.update()
        makeSilhouettes()
      },
      relabel: () => {
        head.titleEl.textContent = t('dexTitle')
        render()
      },
      destroy: () => {
        document.removeEventListener('dex-tier-claimed', onTierClaimed)
        head.cbar.destroy()
      },
    }
  }
}
