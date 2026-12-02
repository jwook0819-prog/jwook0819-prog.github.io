// perf.js 적응형 품질 판정·pixelRatio 상한 단위 시험 (node:test)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGovernor, pickPixelRatio, PIXEL_BUDGET } from '../src/perf.js'

// ms 간격 프레임을 sec 초 동안 넣고, 단계가 내려간 시각(초) 목록을 돌려준다
function feed(g, ms, sec) {
  const drops = []
  let t = 0
  while (t < sec * 1000) {
    const r = g.push(ms)
    t += ms
    if (r !== null) drops.push([t / 1000, r])
  }
  return drops
}

test('빠른 프레임(60fps)은 안 내려간다', () => {
  const g = createGovernor()
  assert.deepEqual(feed(g, 16.7, 30), [])
  assert.equal(g.level(), 0)
})

test('느린 프레임(25fps)이 이어지면 내려간다', () => {
  const g = createGovernor()
  const d = feed(g, 40, 8)
  assert.equal(d.length, 1)
  assert.equal(d[0][1], 1)
  assert.ok(d[0][0] >= 6, '유예 1.5초 + 창 채우기 2.4초 + 유지 3초 뒤')
})

test('한 번의 끊김(스파이크)으로는 안 내려간다', () => {
  const g = createGovernor()
  feed(g, 16.7, 3)
  g.push(300)
  assert.deepEqual(feed(g, 16.7, 10), [])
  assert.equal(g.level(), 0)
})

test('앱 전환 같은 긴 프레임(500ms 초과)은 무시', () => {
  const g = createGovernor()
  for (let i = 0; i < 20; i++) assert.equal(g.push(5000), null)
  assert.equal(g.average(), 0)
})

test('느린 상태가 계속되면 한 단계씩 최대 3까지, 올라가지는 않는다', () => {
  const g = createGovernor()
  const d = feed(g, 50, 60)
  assert.deepEqual(d.map((x) => x[1]), [1, 2, 3])
  assert.equal(g.level(), 3)
  feed(g, 10, 30) // 빨라져도 그대로
  assert.equal(g.level(), 3)
})

test('시작 단계가 저장값이면 거기서부터', () => {
  const g = createGovernor({ level: 2 })
  const d = feed(g, 50, 30)
  assert.deepEqual(d.map((x) => x[1]), [3])
})

test('pixelRatio: 태블릿은 예산으로 줄고 폰은 그대로', () => {
  // 갤럭시 탭 S6 세로: css 800x1280, dpr 2 → 물리 1600x2560 = 4.1MP
  const tab = pickPixelRatio(800, 1280, 2, 2)
  assert.ok(tab < 2 && tab >= 1.5)
  assert.ok(800 * 1280 * tab * tab <= PIXEL_BUDGET * 1.001)
  // 폰: css 412x915, dpr 2.625 → 상한 2 그대로
  assert.equal(pickPixelRatio(412, 915, 2.625, 2), 2)
  // 낮은 단계 상한
  assert.equal(pickPixelRatio(412, 915, 2.625, 1.25), 1.25)
  // 아주 큰 화면에서도 1 아래로는 안 간다
  assert.equal(pickPixelRatio(3000, 3000, 2, 2), 1)
})
