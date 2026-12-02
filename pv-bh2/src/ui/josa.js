// 한국어 조사 고르기. 마지막 글자의 받침 유무로 고른다.
// 한글 음절은 받침(종성) 계산, 숫자는 읽는 소리(영·일·삼·육·칠·팔은 받침 있음), 그 밖(영문 등)은 받침 없음으로 본다.
const DIGIT_BATCHIM = new Set(['0', '1', '3', '6', '7', '8'])
export function hasBatchim(word) {
  const s = String(word == null ? '' : word).trim()
  for (let i = s.length - 1; i >= 0; i--) {
    const ch = s[i]
    const code = ch.charCodeAt(0)
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0
    if (ch >= '0' && ch <= '9') return DIGIT_BATCHIM.has(ch)
    if (/[\s)\]}"'.,!?·~-]/.test(ch)) continue // 문장부호는 건너뛰고 앞 글자를 본다
    return false
  }
  return false
}
// kind: 'eul'(을/를) | 'iga'(이/가) | 'eun'(은/는)
const PAIRS = { eul: ['을', '를'], iga: ['이', '가'], eun: ['은', '는'] }
export const josa = (word, kind) => (hasBatchim(word) ? PAIRS[kind][0] : PAIRS[kind][1])
