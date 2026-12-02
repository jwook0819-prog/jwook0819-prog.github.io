// 공유하기 (2026-11-20): 홈의 [공유] 버튼 → 내 캐릭터 카드 이미지를 만들어 친구에게 보내고, 다운로드 링크도 같이 전달한다.
// 공유에 성공하면 선물 코인(SHARE_REWARD)을 준다. 악용(같은 사람이 반복 공유로 코인 복사)을 막으려고 하루 한 번만 준다(기기 게임 시각 기준).
// 결제·광고·서버와 무관하다. 서버 모드(SERVER_ON)에서는 코인 잔액을 서버가 갖고 있어 로컬 지급을 하지 않는다.
import { Capacitor } from '@capacitor/core'
import { Share } from '@capacitor/share'
import { Filesystem, Directory } from '@capacitor/filesystem'
import * as store from './storage.js?v=10'
import { gameDay } from './clock.js?v=10'
import { SERVER_ON } from './server/config.js?v=10'
import { t, getLang, LOGO_TEXT } from './ui/i18n.js?v=10'
import { displayName } from './avatar/avatar.js?v=10'
import { isUnlimited } from './testMode.js?v=10'
import { COUNTRY_ITEMS, owned as isOwned } from './collection.js?v=10'
import { spaceGateProgress } from './spaceGate.js?v=10'

export const SHARE_REWARD = 300 // 공유 성공 선물 코인
const REWARD_DAY_KEY = 'shareRewardDay' // 선물을 마지막으로 받은 날(게임 저장과 별개 키 'omg.shareRewardDay')

const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.onemoregrab.clawgame'
const IOS_URL = 'https://apps.apple.com/app/id6832755431'

// 이 기기에서 보낼 다운로드 링크: 안드로이드 = 구글 플레이, iOS = 앱스토어, 웹(테스트) = 둘 다
export function downloadLinks() {
  const p = Capacitor.getPlatform()
  if (p === 'android') return [PLAY_URL]
  if (p === 'ios') return [IOS_URL]
  return [PLAY_URL, IOS_URL]
}

// 오늘 선물을 아직 안 받았는가 (시계 확인 보류 중이면 false — 지급하지 않는다)
export function canRewardToday() {
  if (SERVER_ON) return false
  const d = gameDay()
  return !!d && store.loadValue(REWARD_DAY_KEY, '') !== d
}

function payReward(force = false) {
  const d = gameDay()
  if (!d || SERVER_ON) return 0
  if (!force && store.loadValue(REWARD_DAY_KEY, '') === d) return 0
  store.saveValue(REWARD_DAY_KEY, d) // 먼저 기록해서 중복 지급을 막는다
  store.update((s) => { s.coins += SHARE_REWARD })
  store.save()
  return SHARE_REWARD
}

export const hasCharacter = () => {
  const a = store.get().avatar
  return !!(a && a.made)
}

// ---- 캐릭터 그림 받기 (visual/avatarSnap.js 가 유휴 시간에 찍는다) ----
function charImage(ctx) {
  const a = store.get().avatar
  const snapshot = JSON.parse(JSON.stringify(a))
  return import('./visual/avatarSnap.js?v=10').then(
    ({ sharedSnap }) =>
      new Promise((resolve) => {
        const sn = sharedSnap(() => ctx.avatarView())
        if (!sn.supported()) return resolve(null)
        const timer = setTimeout(() => resolve(null), 6000)
        sn.request(snapshot, 'front', (url) => { clearTimeout(timer); resolve(url || null) }, 640)
      }),
  )
}
const loadImg = (url) =>
  new Promise((resolve) => {
    if (!url) return resolve(null)
    const im = new Image()
    im.onload = () => resolve(im)
    im.onerror = () => resolve(null)
    im.src = url
  })

const W = 1080
const H = 1350
const PX = 170 // 캐릭터 무대 좌우 여백(스티커가 무대·글자와 겹치지 않고 이 여백에만 놓인다)
const FONT = "'Jua', 'Pretendard', system-ui, sans-serif"

// ---- 카드 꾸미기 요소 (팝업에서 고른다. 선택은 게임 저장과 별개 키 'omg.shareCardOpts' 에 기억) ----
export const THEMES = [
  { id: 'sunset', stops: ['#2b1e4a', '#5b3a9e', '#ff7eb3'] },
  { id: 'mint', stops: ['#0f766e', '#2dd4bf', '#fef08a'] },
  { id: 'sky', stops: ['#1e3a8a', '#38bdf8', '#e0f2fe'] },
  { id: 'candy', stops: ['#be185d', '#f472b6', '#fde68a'] },
  { id: 'night', stops: ['#0f172a', '#312e81', '#7c3aed'] },
]
export const STICKERS = [{ id: 'none' }, { id: 'stars' }, { id: 'hearts' }, { id: 'crown' }, { id: 'party' }]
const DEFAULT_OPTS = { theme: 'sunset', sticker: 'stars', info: true }
export function loadOpts() {
  const v = store.loadValue('shareCardOpts', null)
  const o = { ...DEFAULT_OPTS, ...(v && typeof v === 'object' ? v : {}) }
  if (!THEMES.some((x) => x.id === o.theme)) o.theme = DEFAULT_OPTS.theme
  if (!STICKERS.some((x) => x.id === o.sticker)) o.sticker = DEFAULT_OPTS.sticker
  delete o.phrase // 예전 버전의 한마디 선택은 없앴다
  o.info = o.info !== false
  return o
}
export const saveOpts = (o) => store.saveValue('shareCardOpts', o)

function roundRect(g, x, y, w, h, r) {
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
}
function outlined(g, text, x, y, size, fill, stroke, sw) {
  g.font = `${size}px ${FONT}`
  g.textAlign = 'center'
  g.lineJoin = 'round'
  g.lineWidth = sw
  g.strokeStyle = stroke
  g.strokeText(text, x, y)
  g.fillStyle = fill
  g.fillText(text, x, y)
}
function fitText(g, text, maxW, size) {
  let s = size
  g.font = `${s}px ${FONT}`
  while (s > 24 && g.measureText(text).width > maxW) { s -= 2; g.font = `${s}px ${FONT}` }
  return s
}

// ---- 스티커: 이모지 글꼴에 기대지 않고 직접 그린다 (폰마다 이모지가 흰 실루엣으로 나오던 문제 — 2026-11-20) ----
const NAVY = '#2b1e4a'
function shapeStar(g, r) {
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45
    const an = (Math.PI / 5) * i - Math.PI / 2
    g[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(an) * rad, Math.sin(an) * rad)
  }
  g.closePath()
}
function shapeSparkle(g, r) {
  g.beginPath()
  g.moveTo(0, -r)
  g.quadraticCurveTo(0, 0, r, 0)
  g.quadraticCurveTo(0, 0, 0, r)
  g.quadraticCurveTo(0, 0, -r, 0)
  g.quadraticCurveTo(0, 0, 0, -r)
  g.closePath()
}
function shapeHeart(g, r) {
  g.beginPath()
  g.moveTo(0, r * 0.9)
  g.bezierCurveTo(-r * 1.3, r * 0.1, -r * 0.9, -r * 0.9, 0, -r * 0.35)
  g.bezierCurveTo(r * 0.9, -r * 0.9, r * 1.3, r * 0.1, 0, r * 0.9)
  g.closePath()
}
function paint(g, fill, lw) {
  g.fillStyle = fill
  g.fill()
  g.lineWidth = lw
  g.lineJoin = 'round'
  g.strokeStyle = NAVY
  g.stroke()
}
// 한 개 그리기: (x, y) 중심, r 은 절반 크기, i 는 같은 스티커 안에서 모양·색을 번갈아 쓰기 위한 번호
function drawSticker(g, id, x, y, r, rot, i) {
  g.save()
  g.translate(x, y)
  g.rotate(rot)
  const lw = Math.max(2, r * 0.12)
  if (id === 'stars') {
    if (i % 2 === 0) { shapeStar(g, r); paint(g, '#ffd54a', lw) } else { shapeSparkle(g, r); paint(g, '#fff7c2', lw) }
  } else if (id === 'hearts') {
    shapeHeart(g, r)
    paint(g, i % 2 === 0 ? '#ff5d8f' : '#ffa6c9', lw)
    g.beginPath()
    g.ellipse(-r * 0.42, -r * 0.2, r * 0.16, r * 0.1, -0.6, 0, Math.PI * 2)
    g.fillStyle = 'rgba(255,255,255,0.8)'
    g.fill()
  } else if (id === 'crown') {
    g.beginPath()
    g.moveTo(-r, r * 0.65)
    g.lineTo(-r, -r * 0.35)
    g.lineTo(-r * 0.5, r * 0.1)
    g.lineTo(0, -r * 0.8)
    g.lineTo(r * 0.5, r * 0.1)
    g.lineTo(r, -r * 0.35)
    g.lineTo(r, r * 0.65)
    g.closePath()
    paint(g, '#ffc928', lw)
    g.fillStyle = '#ff5d73'
    for (const [cx, cy] of [[-r, -r * 0.35], [0, -r * 0.8], [r, -r * 0.35]]) { g.beginPath(); g.arc(cx, cy, r * 0.16, 0, Math.PI * 2); g.fill(); g.lineWidth = lw * 0.7; g.strokeStyle = NAVY; g.stroke() }
    g.fillStyle = '#fff3b0'
    g.fillRect(-r * 0.85, r * 0.4, r * 1.7, r * 0.12)
  } else if (id === 'party') {
    if (i % 2 === 0) { // 풍선
      g.beginPath()
      g.ellipse(0, -r * 0.1, r * 0.72, r * 0.9, 0, 0, Math.PI * 2)
      paint(g, i % 4 === 0 ? '#4da3ff' : '#ff7eb3', lw)
      g.beginPath()
      g.moveTo(0, r * 0.8); g.lineTo(-r * 0.14, r * 1.0); g.lineTo(r * 0.14, r * 1.0); g.closePath()
      paint(g, '#2b1e4a', 1)
      g.beginPath()
      g.moveTo(0, r * 1.0)
      g.quadraticCurveTo(r * 0.3, r * 1.3, 0, r * 1.6)
      g.lineWidth = lw * 0.6
      g.strokeStyle = NAVY
      g.stroke()
    } else { // 색종이 조각
      const cols = ['#ff5d73', '#4da3ff', '#ffd54a', '#39d98a']
      for (let k = 0; k < 6; k++) {
        const an = (k / 6) * Math.PI * 2
        g.save()
        g.translate(Math.cos(an) * r * 0.55, Math.sin(an) * r * 0.55)
        g.rotate(an + 0.6)
        g.fillStyle = cols[k % 4]
        g.fillRect(-r * 0.16, -r * 0.34, r * 0.32, r * 0.68)
        g.strokeStyle = NAVY
        g.lineWidth = lw * 0.5
        g.strokeRect(-r * 0.16, -r * 0.34, r * 0.32, r * 0.68)
        g.restore()
      }
    }
  }
  g.restore()
}
// 팝업 선택 칸에 쓸 작은 그림(dataURL). 'none' 은 null
export function stickerIcon(id, px = 56) {
  if (id === 'none' || typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = c.height = px
  drawSticker(c.getContext('2d'), id, px / 2, px / 2, px * (id === 'party' ? 0.3 : 0.38), 0, 0)
  return c.toDataURL('image/png')
}

// 도감(8개국 인형)과 클리어한 스테이지 수 — 카드 배지용 (읽기 전용)
function progressBadge() {
  const kinds = [...new Set(Object.values(COUNTRY_ITEMS).flat())]
  const owned = kinds.filter(isOwned).length
  const g = spaceGateProgress()
  return t('shareBadge', { a: owned, b: kinds.length, c: g.cleared, d: g.total })
}

// 캐릭터 그림을 한 번 받아 둔다(옵션을 바꿀 때마다 다시 찍지 않게)
export async function prepareCharacter(ctx) {
  try { await document.fonts?.load(`40px ${FONT}`) } catch { /* 글꼴 준비 실패는 대체 글꼴로 계속 */ }
  return loadImg(await charImage(ctx))
}

// 카드 이미지(1080×1350 PNG Blob). 이름·로고·캐릭터·꾸밈만 — 이용자번호·결제 정보는 들어가지 않는다.
export function renderCard(im, opts = loadOpts()) {
  const s = store.get()
  const lang = getLang()
  const theme = THEMES.find((x) => x.id === opts.theme) || THEMES[0]
  const sticker = STICKERS.find((x) => x.id === opts.sticker) || STICKERS[0]

  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')

  // 배경 + 반짝이(위치는 고정 규칙 — 같은 선택은 늘 같은 카드)
  const bg = g.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, theme.stops[0])
  bg.addColorStop(0.55, theme.stops[1])
  bg.addColorStop(1, theme.stops[2])
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  for (let i = 0; i < 46; i++) {
    g.fillStyle = `rgba(255,255,255,${0.15 + ((i * 7) % 5) * 0.07})`
    g.beginPath()
    g.arc((i * 197) % W, (i * 311) % H, 3 + (i % 4) * 2, 0, Math.PI * 2)
    g.fill()
  }

  // 로고
  const lg = LOGO_TEXT[lang] || LOGO_TEXT.ko
  const [a, b] = lg.home
  outlined(g, `${a.txt} ${b.txt}`, W / 2, 150, fitText(g, `${a.txt} ${b.txt}`, 940, 104), '#fff3b0', '#3a1f6e', 14)
  g.fillStyle = 'rgba(255,255,255,0.85)'
  g.font = `38px ${FONT}`
  g.textAlign = 'center'
  g.fillText(lg.sub || 'ONE MORE GRAB', W / 2, 205)

  // 캐릭터 무대
  roundRect(g, PX, 250, W - PX * 2, 760, 56)
  const panel = g.createLinearGradient(0, 250, 0, 1010)
  panel.addColorStop(0, 'rgba(255,255,255,0.95)')
  panel.addColorStop(1, 'rgba(255,255,255,0.8)')
  g.fillStyle = panel
  g.fill()
  g.lineWidth = 10
  g.strokeStyle = '#2b1e4a'
  g.stroke()
  if (im) {
    const k = Math.min(700 / im.height, (W - PX * 2 - 70) / im.width)
    g.drawImage(im, (W - im.width * k) / 2, 250 + (760 - im.height * k) / 2, im.width * k, im.height * k)
  } else {
    g.font = '300px serif'
    g.textAlign = 'center'
    g.fillText('🧸', W / 2, 680)
  }

  // 스티커: 무대 바깥 좌우 여백에만 놓는다(무대·이름표·글자와 겹치지 않음). 왕관은 네 모서리
  if (sticker.id !== 'none') {
    const spots = sticker.id === 'crown'
      ? [[85, 400, 46, -0.25], [W - 85, 400, 46, 0.25], [85, 820, 46, 0.2], [W - 85, 820, 46, -0.2]]
      : [[85, 360, 46, -0.25], [W - 85, 470, 42, 0.25], [85, 640, 40, 0.2], [W - 85, 740, 46, -0.2], [85, 900, 42, -0.15], [W - 85, 960, 40, 0.2]]
    spots.forEach(([x, y, r, rot], i) => drawSticker(g, sticker.id, x, y, r, rot, i))
  }

  // 이름표
  const name = displayName(s, lang)
  const ns = fitText(g, name, 700, 76)
  const nw = Math.min(820, g.measureText(name).width + 120)
  roundRect(g, (W - nw) / 2, 1040, nw, 110, 55)
  g.fillStyle = '#ffd54a'
  g.fill()
  g.lineWidth = 8
  g.strokeStyle = '#2b1e4a'
  g.stroke()
  g.fillStyle = '#2b1e4a'
  g.font = `${ns}px ${FONT}`
  g.textAlign = 'center'
  g.fillText(name, W / 2, 1040 + 74)

  // 진행 배지 (도감·스테이지) + 스토어 안내
  let y = 1290
  if (opts.info) {
    const badge = progressBadge()
    const bs = fitText(g, badge, 880, 40)
    const bw = Math.min(940, g.measureText(badge).width + 80)
    roundRect(g, (W - bw) / 2, 1172, bw, 66, 33)
    g.fillStyle = 'rgba(43,30,74,0.78)'
    g.fill()
    g.fillStyle = '#fff'
    g.font = `${bs}px ${FONT}`
    g.fillText(badge, W / 2, 1172 + 45)
  } else {
    y = 1262
  }
  g.fillStyle = 'rgba(255,255,255,0.92)'
  g.font = `${fitText(g, t('shareCardStore'), 940, 34)}px ${FONT}`
  g.textAlign = 'center'
  g.fillText(t('shareCardStore'), W / 2, y)

  return new Promise((resolve) => c.toBlob((blob) => resolve(blob), 'image/png'))
}

const blobToBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] || '')
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 앱 안(네이티브)에서 공유창에 넘길 파일을 미리 캐시에 써 둔다 → [공유하기]를 누르는 즉시 공유창이 뜬다
const staged = new WeakMap()
export function warmCard(blob) {
  if (!blob || !Capacitor.isNativePlatform() || staged.has(blob)) return
  const p = blobToBase64(blob)
    .then((data) => Filesystem.writeFile({ path: `share_card_${Date.now()}.png`, data, directory: Directory.Cache }))
    .then((f) => f.uri)
  p.catch(() => {})
  staged.set(blob, p)
}

// 폰 공유창을 열고, 사용자가 공유창에서 빠져나와 앱으로 돌아올 때까지 기다린다.
// 안드로이드는 Share.share() 가 공유창이 "열린 순간" 바로 끝나서, 앱의 활성 상태(appStateChange: 공유창이 뜨면 비활성 → 닫히거나 다른 앱에서 돌아오면 활성)로 닫힘을 알아낸다.
// iOS 는 공유창이 닫힌 뒤에 끝나므로 비활성 신호 없이 잠깐만 기다린다. 돌려주는 값: 취소했으면 throw (message 에 cancel)
async function openNativeSheet(blob, text) {
  const { App } = await import('@capacitor/app')
  const st = { inactive: false, active: true }
  const sub = await App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) st.inactive = true
    st.active = !!isActive
  })
  try {
    warmCard(blob)
    const uri = await staged.get(blob)
    await Share.share({ title: t('shareTitle'), text, files: [uri], dialogTitle: t('shareTitle') })
    const t1 = Date.now()
    for (;;) {
      await sleep(250)
      if (st.inactive && st.active) break // 공유창/다른 앱에서 돌아옴
      if (!st.inactive && Date.now() - t1 > 1500) break // 비활성 신호 없음(iOS 등): 이미 닫힌 뒤
      if (Date.now() - t1 > 15 * 60 * 1000) break // 안전장치
    }
    await sleep(350) // 화면이 다시 자리잡은 뒤에 지급·안내가 뜨게
  } finally {
    sub.remove()
  }
}

// 공유 보내기: 미리 만들어 둔 카드(blob)를 보낸다 — 터치 직후 바로 공유창을 열어야 웹에서도 허용되므로 카드는 팝업에서 미리 만든다.
// 돌려주는 값: { ok: 공유창을 취소 없이 통과했는가, reward: 받은 코인(0이면 없음), cancelled?: 사용자가 닫음, reason?: 실패 이유 }
export async function shareBlob(blob) {
  if (!hasCharacter()) return { ok: false, reason: 'nochar', reward: 0 }
  if (!blob) return { ok: false, reason: 'card', reward: 0 }
  const text = t('shareText', { link: downloadLinks().join('\n') })
  try {
    if (Capacitor.isNativePlatform()) {
      await openNativeSheet(blob, text) // 공유창을 닫고 앱으로 돌아온 뒤에야 아래에서 코인을 지급한다
    } else {
      // 웹(PC·테스트 링크): 파일 공유를 지원하는 브라우저면 공유창, 아니면 이미지를 내려받는다(이 경우 선물은 주지 않는다 — 실제로 보냈는지 알 수 없다)
      const file = new File([blob], 'my-character.png', { type: 'image/png' })
      let shared = false
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ title: t('shareTitle'), text, files: [file] })
          shared = true
        } catch (e) {
          if (e && e.name !== 'NotAllowedError') throw e
        }
      }
      if (!shared) {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = 'my-character.png'
        document.body.append(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(url), 4000)
        // 테스트 모드(출시 빌드에서는 isUnlimited() 가 항상 false)에서만: 선물 지급 흐름을 눈으로 확인할 수 있게 지급한다
        if (isUnlimited()) return { ok: true, reward: payReward(true) }
        return { ok: false, reason: 'download', reward: 0 }
      }
    }
  } catch (e) {
    const msg = String((e && (e.message || e.name)) || e)
    if (/cancel|abort|dismiss/i.test(msg)) return { ok: false, cancelled: true, reward: 0 }
    console.warn('[share] 공유 실패', e)
    return { ok: false, reason: 'fail', reward: 0 }
  }
  return { ok: true, reward: payReward() } // 공유는 횟수 제한 없음, 코인 선물만 하루 1회
}
