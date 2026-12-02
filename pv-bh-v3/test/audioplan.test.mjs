import test from 'node:test'
import assert from 'node:assert/strict'
import { isIOSDevice, planAudioSession } from '../src/audioPlan.js'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1'
const IPAD_DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36'
const MAC = IPAD_DESKTOP

test('iOS 판별', () => {
  assert.equal(isIOSDevice(IPHONE, 5), true)
  assert.equal(isIOSDevice(IPAD_DESKTOP, 5), true)
  assert.equal(isIOSDevice(MAC, 0), false)
  assert.equal(isIOSDevice(ANDROID, 5), false)
  assert.equal(isIOSDevice(), false)
})
test('신형 iOS: ambient, 무음 audio 안 씀', () => {
  assert.deepEqual(planAudioSession({ ua: IPHONE, touchPoints: 5, hasAudioSession: true }), { useSilentAudio: false, sessionType: 'ambient' })
})
test('구형 iOS: 무음 audio 유지', () => {
  assert.deepEqual(planAudioSession({ ua: IPHONE, touchPoints: 5, hasAudioSession: false }), { useSilentAudio: true, sessionType: null })
})
test('안드로이드·PC: 아무것도 안 함', () => {
  assert.deepEqual(planAudioSession({ ua: ANDROID, touchPoints: 5, hasAudioSession: true }), { useSilentAudio: false, sessionType: null })
  assert.deepEqual(planAudioSession({ ua: MAC, touchPoints: 0, hasAudioSession: true }), { useSilentAudio: false, sessionType: null })
})

// ===== 시험용 소리 방식 (결과 확정 후 제거/고정) =====
import { AUDIO_MODES, nextAudioMode, getAudioMode, saveAudioMode } from '../src/audioPlan.js'
const ios = (mode, hasAudioSession = true) => planAudioSession({ ua: IPHONE, touchPoints: 5, hasAudioSession, mode })
test('시험 모드 A~D (신형 iOS)', () => {
  assert.deepEqual(ios('A'), { useSilentAudio: false, sessionType: 'ambient' })
  assert.deepEqual(ios('B'), { useSilentAudio: false, sessionType: 'playback' })
  assert.deepEqual(ios('C'), { useSilentAudio: true, sessionType: 'playback' })
  assert.deepEqual(ios('D'), { useSilentAudio: false, sessionType: 'auto' })
  assert.deepEqual(ios('?'), ios('A'))
})
test('시험 모드: 안드로이드·PC 는 항상 아무것도 안 함', () => {
  for (const m of 'ABCD') {
    assert.deepEqual(planAudioSession({ ua: ANDROID, touchPoints: 5, hasAudioSession: true, mode: m }), { useSilentAudio: false, sessionType: null })
    assert.deepEqual(planAudioSession({ ua: MAC, touchPoints: 0, hasAudioSession: true, mode: m }), { useSilentAudio: false, sessionType: null })
  }
})
test('시험 모드: 구형 iOS(세션 API 없음)', () => {
  assert.deepEqual(ios('A', false), { useSilentAudio: true, sessionType: null })
  assert.deepEqual(ios('B', false), { useSilentAudio: false, sessionType: null })
  assert.deepEqual(ios('C', false), { useSilentAudio: true, sessionType: null })
  assert.deepEqual(ios('D', false), { useSilentAudio: false, sessionType: null })
})
test('시험 모드 순환·저장', () => {
  assert.deepEqual(Object.keys(AUDIO_MODES), ['A', 'B', 'C', 'D'])
  assert.equal(nextAudioMode('A'), 'B'); assert.equal(nextAudioMode('D'), 'A')
  const mem = { v: null, getItem() { return this.v }, setItem(_, x) { this.v = x } }
  assert.equal(getAudioMode(mem), 'A')
  saveAudioMode('C', mem); assert.equal(getAudioMode(mem), 'C')
  mem.v = 'zzz'; assert.equal(getAudioMode(mem), 'A')
})
