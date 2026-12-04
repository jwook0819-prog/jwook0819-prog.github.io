// 오디오 세션 계획 (순수 함수 - 단위 시험용). audio.js 가 사용한다.
export function isIOSDevice(ua = '', touchPoints = 0) {
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)
}
// 반환: { useSilentAudio, sessionType }
// - iOS + audioSession API(Safari 16.4+): 'ambient' (다른 앱 음악과 섞임, 무음 스위치를 따름), 무음 <audio> 안 씀
// - iOS + API 없음(구형): 예전 동작 유지 = 무음 <audio> 반복 재생 (다른 앱 음악이 끊길 수 있음)
// - 그 외(안드로이드·PC): 아무것도 안 함
export function planAudioSession({ ua = '', touchPoints = 0, hasAudioSession = false, mode = 'A' } = {}) {
  if (!isIOSDevice(ua, touchPoints)) return { useSilentAudio: false, sessionType: null }
  const m = AUDIO_MODES[mode] ? mode : 'A'
  if (!hasAudioSession) {
    // 구형 iOS: 세션 API 가 없어 바꿀 수 없다. A(기본)·C 는 예전 동작(무음 audio), B·D 는 아무것도 안 함
    return { useSilentAudio: m === 'A' || m === 'C', sessionType: null }
  }
  return { useSilentAudio: m === 'C', sessionType: AUDIO_MODES[m].sessionType }
}

// ===== [시험용: 결과 확정 후 제거/고정] 소리 방식 시험 모드 (아이폰 전용, 설정 > 맨 아래 시험 줄) =====
// 확정되면: AUDIO_MODES 를 지우고 planAudioSession 을 원하는 한 가지 동작으로 고정한다.
export const AUDIO_MODES = {
  A: { sessionType: 'ambient', silent: false, desc: '섞임·무음 스위치 따름 (지금 방식)' },
  B: { sessionType: 'playback', silent: false, desc: 'playback, 무음 audio 없음' },
  C: { sessionType: 'playback', silent: true, desc: 'playback + 무음 audio 반복 (예전 방식)' },
  D: { sessionType: 'auto', silent: false, desc: 'auto (기본 세션), 무음 audio 없음' },
}
export const AUDIO_MODE_KEY = 'omg.audioMode'
export const nextAudioMode = (m) => {
  const k = Object.keys(AUDIO_MODES)
  return k[(k.indexOf(m) + 1) % k.length]
}
export function getAudioMode(storage) {
  try {
    const v = (storage || globalThis.localStorage)?.getItem(AUDIO_MODE_KEY)
    return AUDIO_MODES[v] ? v : 'A'
  } catch { return 'A' }
}
export function saveAudioMode(mode, storage) {
  try { (storage || globalThis.localStorage)?.setItem(AUDIO_MODE_KEY, mode) } catch {}
}
// ===== 시험용 끝 =====
