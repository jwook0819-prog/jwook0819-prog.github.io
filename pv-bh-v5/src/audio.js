// 소리 (Web Audio 로 코드에서 합성 — 외부 음원 파일 없음, 저작권 걱정 없음. public/assets/CREDITS.md 참고)
//  - 배경음악: 밝고 경쾌한 오락실풍 칩튠 8마디 루프(펄스 멜로디 + 삼각파 베이스 + 아르페지오 + 킥·스네어·하이햇). 무작위 없음
//  - 효과음: 버튼 탭 · 코인 투입 · 집게 이동(작은 모터음, 움직이는 동안만) · 하강 · 닫힘 · 상승 · 획득 · 클리어
//  - iOS Safari 는 첫 터치 뒤에야 소리를 낼 수 있어서, 첫 사용자 입력 때 AudioContext 를 만들고 resume 한다
//  - 설정(settings.music / settings.sfx)은 저장에 있고, 바꾼 뒤 refresh() 를 부른다
import * as store from './storage.js?v=38'
import { planAudioSession, getAudioMode, saveAudioMode } from './audioPlan.js?v=38'

let ctx = null
let master = null
let musicBus = null
let sfxBus = null
let noiseBuf = null
let musicOn = false
let schedTimer = 0
let nextTime = 0
let step = 0
let duck = 1 // 플레이 중에는 음악을 조금 낮춘다 (효과음이 잘 들리게)

const cfg = () => store.get().settings
const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12)

// ---------------------------------------------------------------------------
// 시작 · 설정 반영
// ---------------------------------------------------------------------------
function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return false
    try {
      ctx = new AC()
    } catch {
      return false
    }
    master = ctx.createGain()
    master.gain.value = 0.85
    master.connect(ctx.destination)
    musicBus = ctx.createGain()
    musicBus.gain.value = 0
    musicBus.connect(master)
    sfxBus = ctx.createGain()
    sfxBus.gain.value = 0.7
    sfxBus.connect(master)
    // 하이햇·스네어용 잡음 (고정 수열 — 무작위 함수를 쓰지 않는다)
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noiseBuf.getChannelData(0)
    let x = 12345
    for (let i = 0; i < d.length; i++) {
      x = (x * 1664525 + 1013904223) >>> 0
      d[i] = (x / 4294967296) * 2 - 1
    }
    // iOS: 짧은 무음을 한 번 재생해 소리를 깨운다
    const b = ctx.createBuffer(1, 1, 22050)
    const s = ctx.createBufferSource()
    s.buffer = b
    s.connect(ctx.destination)
    s.start(0)
  }
  wakeCtx()
  return true
}

function wakeCtx() {
  if (!ctx || ctx.state === 'running') return
  try {
    const p = ctx.resume?.()
    // running 이 된 뒤 설정을 다시 반영 → 첫 입력 직후 BGM 이 빠지지 않는다
    if (p && p.then) p.then(() => { nextTime = 0; refresh() }, () => {})
  } catch {}
}

// iOS 무음 스위치 대응: 오디오 세션을 playback 으로 (신형 iOS) + 무음 <audio> 반복 재생 (구형 iOS)
let silentEl = null
let silentWanted = false
function makeSilentWavUri() {
  const n = 800 // 8kHz 16bit 모노 0.1초 무음
  const bytes = new Uint8Array(44 + n * 2)
  const dv = new DataView(bytes.buffer)
  const str = (o, s) => { for (let i = 0; i < s.length; i++) bytes[o + i] = s.charCodeAt(i) }
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ')
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true)
  dv.setUint32(24, 8000, true); dv.setUint32(28, 16000, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true)
  str(36, 'data'); dv.setUint32(40, n * 2, true)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return 'data:audio/wav;base64,' + btoa(bin)
}
// 안드로이드에서는 <audio> 를 재생하면 WebView 가 오디오 포커스를 가져가 유튜브·음악 앱이 멈춘다.
// 그래서 무음 <audio> 와 audioSession 설정은 iOS 에서만 쓴다 (Web Audio 만 쓰면 다른 앱 소리와 섞여 나온다).
// iOS 도 'playback' + 무음 <audio> 는 다른 앱 음악을 끊는다. 신형 iOS(audioSession API)는 'ambient' 로 섞어 재생(무음 스위치는 따름),
// 구형 iOS 만 예전처럼 무음 <audio> 를 쓴다. 판단은 audioPlan.js (단위 시험 있음).
function playbackSession() {
  const plan = planAudioSession({
    ua: navigator.userAgent || '',
    touchPoints: navigator.maxTouchPoints || 0,
    hasAudioSession: 'audioSession' in navigator && !!navigator.audioSession,
    mode: getAudioMode(), // 시험용: 결과 확정 후 제거/고정
  })
  if (plan.sessionType) {
    try { navigator.audioSession.type = plan.sessionType } catch {}
  }
  silentWanted = plan.useSilentAudio
  if (!plan.useSilentAudio) { // 시험용: 모드가 바뀌면 무음 audio 정지
    try { silentEl?.pause() } catch {}
    return
  }
  try {
    if (!silentEl) {
      silentEl = document.createElement('audio')
      silentEl.src = makeSilentWavUri()
      silentEl.loop = true
      silentEl.preload = 'auto'
      silentEl.setAttribute('playsinline', '')
      silentEl.setAttribute('x-webkit-airplay', 'deny')
      silentEl.volume = 1
    }
    if (document.visibilityState !== 'hidden') {
      const p = silentEl.play()
      if (p && p.catch) p.catch(() => {})
    }
  } catch {}
}

// 설정(음악·효과음 켬/끔)을 소리에 반영
let musicHold = false
// 로딩 화면·캐릭터 만들기에서는 배경음악을 쉰다(효과음은 그대로). true 면 음악 끔, false 면 설정을 따름
export function setMusicHold(v) {
  musicHold = !!v
  refresh()
}
export function refresh() {
  if (!ctx) return
  const wantMusic = cfg().music !== false && !musicHold
  if (wantMusic && !musicOn) startMusic()
  else if (!wantMusic && musicOn) stopMusic()
  if (!(cfg().sfx !== false)) stopAllLoops()
}

// 첫 사용자 입력에서 소리를 깨운다 (iOS Safari). 이후 입력에서도 멈춰 있으면 다시 resume
export function initAudio() {
  const wake = () => {
    playbackSession()
    if (ensure()) refresh()
  }
  for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) window.addEventListener(ev, wake, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      silentEl?.pause()
      ctx?.suspend?.()
    } else {
      if (silentEl && silentWanted) silentEl.play?.()?.catch?.(() => {})
      if (ctx && ctx.state !== 'running') {
        nextTime = 0
        wakeCtx()
      }
    }
  })
  // 백그라운드에서 돌아올 때 (suspended / interrupted)
  window.addEventListener('pageshow', () => {
    if (ctx && ctx.state !== 'running') {
      nextTime = 0
      wakeCtx()
    }
    if (silentEl && silentWanted && document.visibilityState !== 'hidden') silentEl.play?.()?.catch?.(() => {})
  })
}

// 확인용: 'none' | 'suspended' | 'running' …
export const audioState = () => (ctx ? ctx.state : 'none')

// ===== [시험용: 결과 확정 후 제거/고정] 소리 방식 시험 =====
// 모드 변경 즉시 적용: 저장 → 세션 type·무음 audio 갱신 → AudioContext resume
export function setAudioMode(mode) {
  saveAudioMode(mode)
  playbackSession()
  if (ensure()) { nextTime = 0; wakeCtx(); refresh() }
}
// 한 줄 상태: 모드 · audioSession.type · AudioContext 상태 · 무음 audio 재생 여부
export function audioDebugLine() {
  let type = 'n/a'
  try { if (navigator.audioSession) type = navigator.audioSession.type } catch {}
  const playing = !!silentEl && !silentEl.paused
  return `모드 ${getAudioMode()} · session ${type} · ctx ${audioState()} · 무음audio ${playing ? '재생중' : '정지'}`
}
// ===== 시험용 끝 =====

export function setDuck(v) {
  duck = v
  if (musicBus && musicOn) musicBus.gain.setTargetAtTime(0.32 * duck, ctx.currentTime, 0.2)
}

// ---------------------------------------------------------------------------
// 도구: 음 하나 · 잡음 하나
// ---------------------------------------------------------------------------
function tone(bus, { type = 'square', f0, f1 = f0, t = 0, dur = 0.1, vol = 0.2, attack = 0.004, filter = 0, detune = 0, vib = 0, vibDepth = 0.008 }) {
  const t0 = ctx.currentTime + t
  const o = ctx.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(f0, t0)
  if (detune) o.detune.value = detune
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur)
  if (vib) {
    // 비브라토(LFO) — 아코디언·피리용
    const l = ctx.createOscillator()
    l.frequency.value = vib
    const lg = ctx.createGain()
    lg.gain.value = f0 * vibDepth
    l.connect(lg)
    lg.connect(o.frequency)
    l.start(t0)
    l.stop(t0 + dur + 0.05)
  }
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  let node = o
  if (filter) {
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = filter
    o.connect(f)
    node = f
  }
  node.connect(g)
  g.connect(bus)
  o.start(t0)
  o.stop(t0 + dur + 0.05)
}

function noise(bus, { t = 0, dur = 0.05, vol = 0.2, freq = 6000, type = 'highpass', q = 0.7 }) {
  const t0 = ctx.currentTime + t
  const s = ctx.createBufferSource()
  s.buffer = noiseBuf
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  const g = ctx.createGain()
  g.gain.setValueAtTime(vol, t0)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  s.connect(f)
  f.connect(g)
  g.connect(bus)
  s.start(t0, 0)
  s.stop(t0 + dur + 0.02)
}

const sfxOk = () => ctx && ctx.state === 'running' && cfg().sfx !== false

// ---------------------------------------------------------------------------
// 효과음
// ---------------------------------------------------------------------------
// 이어지는 소리(모터·하강·상승): 켜 두는 동안만 난다. name 마다 하나씩
const loops = {}
const LOOP_DEF = {
  motor: { type: 'triangle', f: 88, to: 88, lp: 420, vol: 0.075, lfo: 9 }, // 작은 모터음
}
// 오락실풍 칩튠 '삐뽀': 음 높이(Hz)를 계단식으로 내려가거나 올라간다 (글라이드·저역 필터·LFO 없음)
const ARP_NOTE = 0.09 // 음 하나 길이(초)
const ARP_REST = 0.18 // 한 바퀴 끝의 쉼
const ARP_VOL = 0.085
const ARP_DEF = {
  descend: [1320, 1047, 880, 784],
  rise: [784, 880, 1047, 1320],
}
function arpLoopStart(name) {
  const freqs = ARP_DEF[name]
  const t0 = ctx.currentTime
  const g = ctx.createGain()
  g.gain.setValueAtTime(1, t0)
  const hp = ctx.createBiquadFilter() // 약한 하이패스
  hp.type = 'highpass'
  hp.frequency.value = 500
  hp.connect(g)
  g.connect(sfxBus)
  const period = ARP_NOTE * freqs.length + ARP_REST
  const play = () => {
    if (!ctx) return
    freqs.forEach((f, i) => tone(hp, { type: 'square', f0: f, t: i * ARP_NOTE, dur: ARP_NOTE * 0.95, vol: ARP_VOL, attack: 0.004 }))
  }
  play()
  return { g, hp, timer: setInterval(play, period * 1000) }
}
function loopSet(name, on) {
  if (!ctx) return
  const L = loops[name]
  if (ARP_DEF[name]) {
    if (on && sfxOk()) {
      if (!L) loops[name] = arpLoopStart(name)
    } else if (!on && L) {
      clearInterval(L.timer)
      const t0 = ctx.currentTime
      L.g.gain.cancelScheduledValues(t0)
      L.g.gain.setValueAtTime(0.0001, t0 + 0.02)
      delete loops[name]
      // 하강이 끝나면 짧은 '딩'
      if (name === 'descend' && sfxOk()) {
        tone(sfxBus, { type: 'square', f0: 1568, dur: 0.16, vol: 0.09 })
        tone(sfxBus, { type: 'triangle', f0: 3136, dur: 0.12, vol: 0.03 })
      }
    }
    return
  }
  if (on && sfxOk()) {
    if (L) return
    const d = LOOP_DEF[name]
    const t0 = ctx.currentTime
    const o = ctx.createOscillator()
    o.type = d.type
    o.frequency.setValueAtTime(d.f, t0)
    if (d.glide) o.frequency.linearRampToValueAtTime(d.to, t0 + d.glide)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = d.lp
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.linearRampToValueAtTime(d.vol, t0 + 0.06)
    const lfo = ctx.createOscillator()
    lfo.frequency.value = d.lfo
    const lg = ctx.createGain()
    lg.gain.value = d.f * 0.05
    lfo.connect(lg)
    lg.connect(o.frequency)
    o.connect(lp)
    lp.connect(g)
    g.connect(sfxBus)
    o.start(t0)
    lfo.start(t0)
    loops[name] = { o, lfo, g }
  } else if (!on && L) {
    const t0 = ctx.currentTime
    L.g.gain.cancelScheduledValues(t0)
    L.g.gain.setValueAtTime(L.g.gain.value, t0)
    L.g.gain.linearRampToValueAtTime(0.0001, t0 + 0.12)
    L.o.stop(t0 + 0.15)
    L.lfo.stop(t0 + 0.15)
    delete loops[name]
  }
}
function stopAllLoops() {
  for (const n of Object.keys(loops)) loopSet(n, false)
}

export const sfx = {
  tap() {
    if (!sfxOk()) return
    tone(sfxBus, { type: 'triangle', f0: 620, f1: 900, dur: 0.06, vol: 0.16 })
  },
  coin() {
    if (!sfxOk()) return
    tone(sfxBus, { type: 'square', f0: 988, dur: 0.07, vol: 0.13 })
    tone(sfxBus, { type: 'square', f0: 1319, t: 0.07, dur: 0.26, vol: 0.13 })
    tone(sfxBus, { type: 'triangle', f0: 2637, t: 0.07, dur: 0.18, vol: 0.05 })
  },
  // 집게가 좌우·앞뒤로 움직이는 동안의 모터음은 사용자 요청(2026-10-14)으로 제거했다. 호출부(game.js)는 그대로 두고 소리만 끈다.
  // 켜져 있던 것도 확실히 끄도록 on 값과 상관없이 정지시킨다.
  motor: () => loopSet('motor', false),
  descend: (on) => loopSet('descend', on),
  rise: (on) => loopSet('rise', on),
  close() {
    if (!sfxOk()) return
    noise(sfxBus, { dur: 0.05, vol: 0.22, freq: 1800, type: 'bandpass', q: 1.2 })
    tone(sfxBus, { type: 'square', f0: 190, f1: 80, dur: 0.12, vol: 0.14 })
    noise(sfxBus, { t: 0.2, dur: 0.05, vol: 0.14, freq: 1500, type: 'bandpass', q: 1.2 })
    tone(sfxBus, { type: 'square', f0: 170, f1: 90, t: 0.2, dur: 0.1, vol: 0.09 })
  },
  acquire() {
    if (!sfxOk()) return
    ;[72, 76, 79, 84].forEach((m, i) => tone(sfxBus, { type: 'square', f0: NOTE(m), t: i * 0.075, dur: i === 3 ? 0.4 : 0.11, vol: 0.12 }))
    tone(sfxBus, { type: 'triangle', f0: NOTE(96), t: 0.3, dur: 0.35, vol: 0.06 })
  },
  // 깡충 패드(호주, src/fx.js): 박자 0.4초 전 낮은 "통", 튀는 순간 짧게 올라가는 "뿅". 효과음 설정(sfx)을 따른다
  fxWarn() {
    if (!sfxOk()) return
    tone(sfxBus, { type: 'triangle', f0: 220, f1: 165, dur: 0.14, vol: 0.12 })
  },
  fxHop() {
    if (!sfxOk()) return
    tone(sfxBus, { type: 'square', f0: 520, f1: 1040, dur: 0.1, vol: 0.07 })
    tone(sfxBus, { type: 'triangle', f0: 1040, f1: 1560, t: 0.04, dur: 0.08, vol: 0.05 })
  },
  // 산들바람(뉴질랜드, src/fx.js wind): 돌풍 0.6초 전 낮게 부는 "후우"(풍향 자루 예고), 돌풍 시작 때 더 센 바람 소리
  fxWindWarn() {
    if (!sfxOk()) return
    noise(sfxBus, { dur: 0.5, vol: 0.1, freq: 500, type: 'bandpass', q: 0.8 })
    tone(sfxBus, { type: 'sine', f0: 180, f1: 260, dur: 0.4, vol: 0.05 })
  },
  fxGust() {
    if (!sfxOk()) return
    noise(sfxBus, { dur: 0.9, vol: 0.16, freq: 900, type: 'bandpass', q: 0.7 })
    tone(sfxBus, { type: 'sine', f0: 300, f1: 200, dur: 0.6, vol: 0.05 })
  },
  clear() {
    if (!sfxOk()) return
    ;[[67, 0], [72, 0.12], [76, 0.24], [79, 0.36], [84, 0.52]].forEach(([m, t]) => tone(sfxBus, { type: 'square', f0: NOTE(m), t, dur: t > 0.5 ? 0.7 : 0.14, vol: 0.12 }))
    ;[60, 64, 67].forEach((m) => tone(sfxBus, { type: 'triangle', f0: NOTE(m), t: 0.52, dur: 0.7, vol: 0.09 }))
  },
  // 붐힐마을 '톡!' — 물풍선이 터지며 물이 튀는 소리 (획득 때 acquire 위에 겹쳐 낸다)
  waterPop() {
    if (!sfxOk()) return
    tone(sfxBus, { type: 'sine', f0: 760, f1: 210, dur: 0.11, vol: 0.16 }) // 톡 터지는 몸통
    tone(sfxBus, { type: 'triangle', f0: 1560, f1: 980, dur: 0.06, vol: 0.06 })
    noise(sfxBus, { dur: 0.26, vol: 0.11, freq: 2400, type: 'bandpass', q: 0.8 }) // 물이 튀는 소리
    noise(sfxBus, { t: 0.03, dur: 0.1, vol: 0.05, freq: 5200, type: 'highpass' })
  },
}

// ---------------------------------------------------------------------------
// 배경음악: 8마디(C – Am – F – G 가 두 번), 128 BPM, 16분음표 64칸 × 2
// ---------------------------------------------------------------------------
const BPM = 128
const SIXTEENTH = 60 / BPM / 4
// 멜로디: 마디마다 8칸(8분음표), 0 = 쉼 (MIDI 번호)
const LEAD = [
  [72, 0, 76, 79, 76, 0, 74, 72],
  [69, 0, 72, 76, 72, 0, 71, 69],
  [65, 0, 69, 72, 77, 0, 76, 72],
  [67, 71, 74, 0, 79, 77, 76, 74],
  [76, 0, 79, 84, 79, 0, 76, 72],
  [81, 0, 76, 72, 76, 0, 69, 0],
  [77, 0, 81, 77, 74, 0, 72, 69],
  [74, 0, 79, 83, 86, 0, 79, 0],
]
const ROOT = [48, 45, 41, 43, 48, 45, 41, 43] // 마디별 베이스 근음
const CHORD = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]

// 나라별 음색 프리셋: 곡(LEAD·ROOT·CHORD·리듬 자리·템포)은 그대로이고 악기 합성만 다르다.
// 각 함수 인자: m = MIDI 번호, dt = 재생 시각 오프셋(초), S = 16분음표 길이
const S = SIXTEENTH
const M = () => musicBus
const MUSIC_PRESETS = {
  // 한국: 기존 칩튠 음색 그대로
  korea: {
    lead: (m, dt) => tone(M(), { type: 'square', f0: NOTE(m), t: dt, dur: S * 1.7, vol: 0.075, filter: 3200 }),
    bass: (m, dt) => tone(M(), { type: 'triangle', f0: NOTE(m), t: dt, dur: S * 1.8, vol: 0.2 }),
    arp: (m, dt) => tone(M(), { type: 'square', f0: NOTE(m), t: dt, dur: S * 0.8, vol: 0.022, filter: 2600 }),
    kick: (dt) => tone(M(), { type: 'sine', f0: 150, f1: 45, t: dt, dur: 0.14, vol: 0.28 }),
    snare: (dt) => noise(M(), { t: dt, dur: 0.1, vol: 0.12, freq: 1800, type: 'bandpass', q: 0.6 }),
    hat: (s, dt) => { if (s % 2 === 0) noise(M(), { t: dt, dur: 0.03, vol: s % 4 === 2 ? 0.07 : 0.045, freq: 7500, type: 'highpass' }) },
  },
  // 붐힐마을: 크레이지아케이드풍 통통 튀는 마림바 + 물방울 아르페지오 + 귀여운 스네어
  boomhill: {
    lead: (m, dt) => {
      // 마림바(나무 막대): 기본음이 빠르게 사라지고 2·4배음이 살짝 남는다
      tone(M(), { type: 'sine', f0: NOTE(m), t: dt, dur: S * 1.25, vol: 0.085, attack: 0.003 })
      tone(M(), { type: 'sine', f0: NOTE(m + 12), t: dt, dur: S * 0.75, vol: 0.028, attack: 0.002 })
      tone(M(), { type: 'sine', f0: NOTE(m + 24), t: dt, dur: S * 0.4, vol: 0.012, attack: 0.002 })
    },
    bass: (m, dt) => {
      tone(M(), { type: 'sine', f0: NOTE(m), t: dt, dur: S * 1.5, vol: 0.2, attack: 0.006 })
      tone(M(), { type: 'triangle', f0: NOTE(m + 12), t: dt, dur: S * 0.5, vol: 0.035 })
    },
    // 물방울이 또옥 떨어지는 소리 (위로 휘는 짧은 사인)
    arp: (m, dt) => tone(M(), { type: 'sine', f0: NOTE(m + 12), f1: NOTE(m + 24), t: dt, dur: S * 0.5, vol: 0.034, attack: 0.002 }),
    kick: (dt) => tone(M(), { type: 'sine', f0: 160, f1: 62, t: dt, dur: 0.12, vol: 0.24 }),
    snare: (dt) => {
      noise(M(), { t: dt, dur: 0.07, vol: 0.085, freq: 2600, type: 'bandpass', q: 1.1 })
      tone(M(), { type: 'triangle', f0: 420, f1: 300, t: dt, dur: 0.05, vol: 0.05 })
    },
    hat: (s, dt) => {
      if (s % 2 === 0) noise(M(), { t: dt, dur: 0.025, vol: s % 4 === 2 ? 0.05 : 0.032, freq: 8200, type: 'highpass' })
    },
  },
  // 일본: 대나무 피리 리드 · 고토/샤미센 뜯는 소리 · 타이코 저음 북
  japan: {
    lead: (m, dt) => {
      tone(M(), { type: 'sine', f0: NOTE(m), t: dt, dur: S * 2.0, vol: 0.12, attack: 0.03, vib: 5.5, vibDepth: 0.006 })
      tone(M(), { type: 'triangle', f0: NOTE(m + 12), t: dt, dur: S * 1.6, vol: 0.02, attack: 0.04 })
      noise(M(), { t: dt, dur: S * 1.4, vol: 0.03, freq: 2800, type: 'bandpass', q: 1.5 }) // 숨소리
    },
    bass: (m, dt) => tone(M(), { type: 'sawtooth', f0: NOTE(m), t: dt, dur: S * 1.4, vol: 0.16, filter: 900, attack: 0.002 }),
    arp: (m, dt) => tone(M(), { type: 'sawtooth', f0: NOTE(m), t: dt, dur: S * 0.55, vol: 0.026, filter: 3600, attack: 0.002 }),
    kick: (dt) => {
      tone(M(), { type: 'sine', f0: 115, f1: 50, t: dt, dur: 0.24, vol: 0.32 })
      noise(M(), { t: dt, dur: 0.05, vol: 0.08, freq: 500, type: 'lowpass' })
    },
    snare: (dt) => {
      noise(M(), { t: dt, dur: 0.07, vol: 0.1, freq: 2400, type: 'bandpass', q: 1.2 })
      tone(M(), { type: 'sine', f0: 240, f1: 170, t: dt, dur: 0.08, vol: 0.1 })
    },
    hat: (s, dt) => { if (s % 2 === 0) noise(M(), { t: dt, dur: 0.025, vol: s % 4 === 2 ? 0.05 : 0.03, freq: 8500, type: 'highpass' }) },
  },
  // 프랑스: 아코디언(디튜닝 리드 뱅크 + 비브라토) · 피치카토 베이스 · 브러시 스네어
  france: {
    lead: (m, dt) => {
      const o = { f0: NOTE(m), t: dt, dur: S * 1.9, vol: 0.04, filter: 2600, attack: 0.02, vib: 5.2, vibDepth: 0.004 }
      tone(M(), { ...o, type: 'sawtooth', detune: -8 })
      tone(M(), { ...o, type: 'sawtooth', detune: 8 })
      tone(M(), { ...o, type: 'square', f0: NOTE(m + 12), vol: 0.014, detune: 3 })
    },
    bass: (m, dt) => {
      tone(M(), { type: 'triangle', f0: NOTE(m), t: dt, dur: S * 1.1, vol: 0.24, attack: 0.003 })
      tone(M(), { type: 'sine', f0: NOTE(m + 12), t: dt, dur: S * 0.6, vol: 0.05 })
    },
    arp: (m, dt) => tone(M(), { type: 'triangle', f0: NOTE(m), t: dt, dur: S * 0.9, vol: 0.03, attack: 0.01 }),
    kick: (dt) => tone(M(), { type: 'sine', f0: 130, f1: 50, t: dt, dur: 0.14, vol: 0.22 }),
    snare: (dt) => noise(M(), { t: dt, dur: 0.16, vol: 0.075, freq: 3500, type: 'bandpass', q: 0.4 }), // 브러시
    hat: (s, dt) => { if (s % 2 === 0) noise(M(), { t: dt, dur: 0.04, vol: s % 4 === 2 ? 0.035 : 0.022, freq: 9000, type: 'highpass' }) },
  },
  // 미국: 하모니카 리드 · 밴조(아르페지오) · 슬랩 업라이트 베이스 · 브러시
  usa: {
    lead: (m, dt) => {
      tone(M(), { type: 'square', f0: NOTE(m), t: dt, dur: S * 1.8, vol: 0.06, filter: 2200, attack: 0.015, vib: 5, vibDepth: 0.005, detune: 4 })
      noise(M(), { t: dt, dur: S * 1.2, vol: 0.02, freq: 3200, type: 'bandpass', q: 1 })
    },
    bass: (m, dt) => {
      tone(M(), { type: 'triangle', f0: NOTE(m), t: dt, dur: S * 1.2, vol: 0.23, attack: 0.002 })
      noise(M(), { t: dt, dur: 0.025, vol: 0.07, freq: 1100, type: 'bandpass', q: 1.5 }) // 슬랩 클릭
    },
    arp: (m, dt) => tone(M(), { type: 'sawtooth', f0: NOTE(m), t: dt, dur: S * 0.5, vol: 0.03, filter: 4800, attack: 0.001 }),
    kick: (dt) => tone(M(), { type: 'sine', f0: 140, f1: 50, t: dt, dur: 0.15, vol: 0.26 }),
    snare: (dt) => noise(M(), { t: dt, dur: 0.13, vol: 0.09, freq: 3000, type: 'bandpass', q: 0.5 }), // 브러시
    hat: (s, dt) => { if (s % 2 === 0) noise(M(), { t: dt, dur: 0.03, vol: s % 4 === 2 ? 0.05 : 0.03, freq: 7000, type: 'highpass' }) },
  },
  // 브라질: 마림바 리드 · 나일론 기타 · 수르두 저음 · 셰이커·쿠이카·카이샤 타악
  brazil: {
    lead: (m, dt) => {
      tone(M(), { type: 'sine', f0: NOTE(m), t: dt, dur: S * 1.3, vol: 0.14, attack: 0.002 })
      tone(M(), { type: 'sine', f0: NOTE(m) * 4, t: dt, dur: S * 0.45, vol: 0.04, attack: 0.001 })
    },
    bass: (m, dt) => {
      tone(M(), { type: 'triangle', f0: NOTE(m), t: dt, dur: S * 1.5, vol: 0.19, attack: 0.004 })
      tone(M(), { type: 'sine', f0: NOTE(m), t: dt, dur: S * 1.5, vol: 0.06 })
    },
    arp: (m, dt) => {
      tone(M(), { type: 'triangle', f0: NOTE(m), t: dt, dur: S * 0.9, vol: 0.032, attack: 0.003 })
      tone(M(), { type: 'sawtooth', f0: NOTE(m), t: dt, dur: S * 0.5, vol: 0.01, filter: 1800, attack: 0.002 })
    },
    kick: (dt) => tone(M(), { type: 'sine', f0: 105, f1: 62, t: dt, dur: 0.24, vol: 0.32 }), // 수르두
    snare: (dt) => {
      noise(M(), { t: dt, dur: 0.05, vol: 0.1, freq: 3600, type: 'bandpass', q: 1.2 }) // 카이샤
      tone(M(), { type: 'sine', f0: 320, f1: 260, t: dt, dur: 0.05, vol: 0.05 })
    },
    hat: (s, dt, bar) => {
      noise(M(), { t: dt, dur: 0.025, vol: s % 2 === 0 ? 0.045 : 0.026, freq: 6500, type: 'highpass' }) // 셰이커 16분음표
      if (s === 6 || s === 14) { // 쿠이카 느낌 고음 찍는 소리
        noise(M(), { t: dt, dur: 0.04, vol: 0.05, freq: 2200, type: 'bandpass', q: 4 })
        tone(M(), { type: 'triangle', f0: 800, f1: 1250, t: dt, dur: 0.08, vol: 0.035 })
      }
    },
  },
  // 호주: 서프 기타(트왱) 리드 + 약한 휘파람 · 팜뮤트 스트럼 · 탬버린 (디저리두·클래핑 스틱 같은 원주민 악기는 쓰지 않는다)
  australia: {
    lead: (m, dt) => {
      tone(M(), { type: 'sawtooth', f0: NOTE(m), t: dt, dur: S * 1.5, vol: 0.05, filter: 3000, attack: 0.002, vib: 6, vibDepth: 0.004 }) // 서프 기타 트왱
      tone(M(), { type: 'sine', f0: NOTE(m + 12), t: dt, dur: S * 1.7, vol: 0.022, attack: 0.04, vib: 5.5, vibDepth: 0.008 }) // 휘파람
    },
    bass: (m, dt) => tone(M(), { type: 'triangle', f0: NOTE(m), t: dt, dur: S * 1.3, vol: 0.21, attack: 0.003 }),
    arp: (m, dt) => tone(M(), { type: 'sawtooth', f0: NOTE(m), t: dt, dur: S * 0.4, vol: 0.022, filter: 1700, attack: 0.001 }), // 팜뮤트 스트럼
    kick: (dt) => tone(M(), { type: 'sine', f0: 140, f1: 48, t: dt, dur: 0.15, vol: 0.27 }),
    snare: (dt) => noise(M(), { t: dt, dur: 0.1, vol: 0.09, freq: 2600, type: 'bandpass', q: 0.6 }),
    hat: (s, dt) => { // 탬버린: 뒤박에 짤랑
      if (s % 4 === 2) {
        noise(M(), { t: dt, dur: 0.07, vol: 0.06, freq: 9000, type: 'highpass' })
        tone(M(), { type: 'square', f0: 6100, t: dt, dur: 0.04, vol: 0.008 })
      } else if (s % 2 === 0) noise(M(), { t: dt, dur: 0.025, vol: 0.028, freq: 8000, type: 'highpass' })
    },
  },
  // 뉴질랜드: 어쿠스틱 기타(뜯는 소리) 리드 · 글로켄슈필 아르페지오 · 부드러운 베이스 · 바람 소리 패드(마오리 전통 악기는 쓰지 않는다)
  newzealand: {
    lead: (m, dt) => {
      tone(M(), { type: 'triangle', f0: NOTE(m), t: dt, dur: S * 1.5, vol: 0.075, attack: 0.002 }) // 기타 몸통
      tone(M(), { type: 'sawtooth', f0: NOTE(m), t: dt, dur: S * 0.5, vol: 0.02, filter: 2200, attack: 0.001 }) // 뜯는 순간
      noise(M(), { t: dt, dur: 0.02, vol: 0.012, freq: 3000, type: 'bandpass', q: 1.5 }) // 피크 소리
    },
    bass: (m, dt) => tone(M(), { type: 'triangle', f0: NOTE(m), t: dt, dur: S * 1.4, vol: 0.2, attack: 0.004 }),
    arp: (m, dt) => {
      tone(M(), { type: 'sine', f0: NOTE(m), t: dt, dur: S * 0.9, vol: 0.03, attack: 0.001 }) // 글로켄슈필
      tone(M(), { type: 'sine', f0: NOTE(m) * 3, t: dt, dur: S * 0.35, vol: 0.008, attack: 0.001 }) // 종소리 배음
    },
    kick: (dt) => tone(M(), { type: 'sine', f0: 120, f1: 50, t: dt, dur: 0.16, vol: 0.22 }),
    snare: (dt) => noise(M(), { t: dt, dur: 0.12, vol: 0.06, freq: 3200, type: 'bandpass', q: 0.5 }), // 브러시
    hat: (s, dt) => { // 바람 소리: 마디 앞·가운데에 부드럽게 부는 잡음 + 가벼운 셰이커
      if (s === 0) noise(M(), { t: dt, dur: S * 7, vol: 0.026, freq: 800, type: 'bandpass', q: 0.6 })
      else if (s === 8) noise(M(), { t: dt, dur: S * 5, vol: 0.02, freq: 1300, type: 'bandpass', q: 0.7 })
      if (s % 4 === 2) noise(M(), { t: dt, dur: 0.03, vol: 0.02, freq: 9000, type: 'highpass' })
    },
  },
  // 캐나다: 포크 피들(톱니파 리드) · 발 구르기 킥 · 썰매 방울 아르페지오 · 얼음 위를 스윽 미끄러지는 바람 소리 (원주민 전통 악기는 쓰지 않는다)
  canada: {
    lead: (m, dt) => {
      tone(M(), { type: 'sawtooth', f0: NOTE(m), t: dt, dur: S * 1.2, vol: 0.05, filter: 2400, attack: 0.012 }) // 피들 활 소리
      tone(M(), { type: 'triangle', f0: NOTE(m) * 2, t: dt, dur: S * 0.8, vol: 0.012, attack: 0.02 })
    },
    bass: (m, dt) => tone(M(), { type: 'triangle', f0: NOTE(m), t: dt, dur: S * 1.3, vol: 0.2, attack: 0.004 }),
    arp: (m, dt) => { // 썰매 방울
      tone(M(), { type: 'sine', f0: NOTE(m) * 2, t: dt, dur: S * 0.7, vol: 0.022, attack: 0.001 })
      tone(M(), { type: 'sine', f0: NOTE(m) * 4, t: dt, dur: S * 0.25, vol: 0.007, attack: 0.001 })
    },
    kick: (dt) => tone(M(), { type: 'sine', f0: 110, f1: 46, t: dt, dur: 0.17, vol: 0.25 }), // 발 구르기
    snare: (dt) => noise(M(), { t: dt, dur: 0.08, vol: 0.07, freq: 1800, type: 'bandpass', q: 0.8 }), // 나무 바닥 짝
    hat: (s, dt) => { // 마디 앞에 길게 스윽 하는 하이패스 잡음 + 가벼운 방울
      if (s === 0) noise(M(), { t: dt, dur: S * 6, vol: 0.016, freq: 5200, type: 'highpass' })
      if (s % 4 === 2) tone(M(), { type: 'sine', f0: 3300, t: dt, dur: 0.05, vol: 0.008 })
    },
  },
}
let musicPreset = MUSIC_PRESETS.korea

// ---- 음원 파일 배경음악 (크리스마스 루프 등): 켜져 있는 동안 칩튠 대신 이 파일을 반복 재생한다. 음악 설정·듀킹은 같은 musicBus 를 쓰므로 그대로 따른다 ----
let fileUrl = null
let fileSrc = null
const fileBufs = new Map()
function stopFileSrc() {
  if (!fileSrc) return
  try { fileSrc.stop() } catch {}
  try { fileSrc.disconnect() } catch {}
  fileSrc = null
}
async function syncFileBgm() {
  const url = fileUrl
  if (!ctx || !musicOn || !url || fileSrc) return
  try {
    let buf = fileBufs.get(url)
    if (!buf) {
      const res = await fetch(url)
      buf = await ctx.decodeAudioData(await res.arrayBuffer())
      fileBufs.set(url, buf)
    }
    if (fileUrl !== url || !musicOn || fileSrc) return // 기다리는 사이에 꺼졌거나 바뀜
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    src.connect(musicBus)
    src.start()
    fileSrc = src
  } catch {}
}
// url 이 있으면 그 파일을 반복 재생(칩튠은 쉼), null 이면 원래 칩튠으로 돌아간다
export function setFileBgm(url) {
  if (url === fileUrl) return
  fileUrl = url || null
  stopFileSrc()
  if (fileUrl) syncFileBgm()
  else if (musicOn) nextTime = 0
}

// 나라 id(korea/japan/france/usa/brazil)에 맞는 음색으로 전환. 모르는 id 는 한국. 곡은 끊기지 않고 다음 칸부터 새 음색
export function setMusicTheme(id) {
  musicPreset = MUSIC_PRESETS[id] || MUSIC_PRESETS.korea
}

function scheduleStep(i, when) {
  const bar = Math.floor(i / 16) % 8
  const s = i % 16
  const dt = when - ctx.currentTime
  const P = musicPreset
  // 멜로디 (8분음표 단위: s 가 짝수일 때)
  if (s % 2 === 0) {
    const m = LEAD[bar][s / 2]
    if (m) P.lead(m, dt)
  }
  // (hat 의 3번째 인자 bar 는 필요한 프리셋만 사용)
  // 베이스: 8분음표마다 근음 ↔ 옥타브 위
  if (s % 2 === 0) P.bass(ROOT[bar] + (s % 4 === 2 ? 12 : 0), dt)
  // 아르페지오(코드 음 순환, 16분음표)
  P.arp(CHORD[bar][s % 3] + 12, dt)
  // 드럼: 킥(1·3박), 스네어(2·4박), 하이햇
  if (s === 0 || s === 8) P.kick(dt)
  if (s === 4 || s === 12) P.snare(dt)
  P.hat(s, dt, bar)
}

function pump() {
  if (!ctx || !musicOn) return
  if (fileUrl) return // 음원 파일 배경음악이 켜져 있으면 칩튠 합성은 쉰다
  if (ctx.state !== 'running') return
  if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.06
  while (nextTime < ctx.currentTime + 0.18) {
    scheduleStep(step, nextTime)
    nextTime += SIXTEENTH
    step = (step + 1) % (16 * 8)
  }
}

function startMusic() {
  if (musicOn || !ctx) return
  musicOn = true
  syncFileBgm()
  nextTime = 0
  musicBus.gain.cancelScheduledValues(ctx.currentTime)
  musicBus.gain.setValueAtTime(musicBus.gain.value, ctx.currentTime)
  musicBus.gain.linearRampToValueAtTime(0.32 * duck, ctx.currentTime + 0.6)
  schedTimer = setInterval(pump, 30)
  pump()
}

function stopMusic() {
  musicOn = false
  stopFileSrc()
  clearInterval(schedTimer)
  if (!ctx) return
  musicBus.gain.cancelScheduledValues(ctx.currentTime)
  musicBus.gain.setValueAtTime(musicBus.gain.value, ctx.currentTime)
  musicBus.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.25)
}
