// 프레임 시간 측정·적응형 품질 판정 (순수 로직 — DOM·three 의존 없음, test\perf.test.mjs 로 시험)

export function createFrameMeter() {
  let sum = 0
  let count = 0
  let elapsed = 0
  return {
    push(ms) {
      sum += ms
      count++
      elapsed += ms
    },
    average() {
      return count ? sum / count : 0
    },
    elapsedSec() {
      return elapsed / 1000
    },
  }
}

// 렌더 픽셀 수 상한(MP). 큰 화면(태블릿)에서 pixelRatio 를 이 안으로 줄인다. 폰(1080x2340 급)은 이 안에 들어 기존과 같다
export const PIXEL_BUDGET = 2.4e6

// css 크기 w×h, 기기 비율 dpr, 단계별 상한 cap 으로 실제 쓸 pixelRatio. 최소 1(그보다 작으면 흐려짐)
export function pickPixelRatio(w, h, dpr, cap, budget = PIXEL_BUDGET) {
  const area = Math.max(1, w * h)
  const byBudget = Math.sqrt(budget / area)
  return Math.max(1, Math.min(dpr || 1, cap, byBudget))
}

// 적응형 품질 감시자: 프레임 간격(ms)을 넣으면 '한 단계 내릴 때'만 새 단계 번호를 돌려준다(아니면 null). 한 번 내리면 다시 올리지 않는다.
//  - 최근 windowN 프레임 평균이 slowMs(약 30fps 미만)를 넘는 상태가 holdMs 동안 이어져야 내린다 (한 번의 끊김으로는 안 내려감)
//  - 시작·단계 변경 직후 graceMs 는 셰이더 준비 등으로 느리므로 재지 않는다
//  - hitchMs 를 넘는 프레임(앱 전환·일시정지 복귀)은 무시한다
export function createGovernor({ level = 0, maxLevel = 3, windowN = 60, slowMs = 34, holdMs = 3000, graceMs = 1500, hitchMs = 500 } = {}) {
  let lv = level
  const buf = new Float64Array(windowN)
  let n = 0
  let head = 0
  let sum = 0
  let slowT = 0
  let grace = graceMs
  const reset = () => {
    n = 0
    head = 0
    sum = 0
    slowT = 0
    grace = graceMs
  }
  return {
    push(ms) {
      if (ms > hitchMs || ms <= 0) return null
      if (grace > 0) {
        grace -= ms
        return null
      }
      if (n === windowN) sum -= buf[head]
      else n++
      buf[head] = ms
      sum += ms
      head = (head + 1) % windowN
      if (n < windowN) return null
      if (sum / n > slowMs) slowT += ms
      else slowT = 0
      if (slowT >= holdMs && lv < maxLevel) {
        lv++
        reset()
        return lv
      }
      return null
    },
    level: () => lv,
    average: () => (n ? sum / n : 0),
  }
}
