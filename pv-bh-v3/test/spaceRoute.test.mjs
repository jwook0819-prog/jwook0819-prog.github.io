import test from 'node:test'
import assert from 'node:assert/strict'
import { routePoints, segCtrl, routeCtrls, bez3, bez3Tan, curveLen, routesToCode } from '../src/spaceRouteMath.js'
import { SPACE_ROUTES } from '../src/spaceRoutes.js'

const planets = { moon: { orbitPx: 110, angleDeg: -90 }, mars: { orbitPx: 190, angleDeg: -150 } }
const pts = routePoints(planets, ['moon', 'mars'])

test('기본 곡선은 항상 출발·도착 행성 중심을 정확히 지난다', () => {
  for (let i = 0; i < pts.length - 1; i++) {
    const { c1, c2 } = segCtrl(pts, i)
    const s = bez3(pts[i], c1, c2, pts[i + 1], 0), e = bez3(pts[i], c1, c2, pts[i + 1], 1)
    assert.ok(Math.hypot(s.x - pts[i].dx, s.y - pts[i].dy) < 1e-9)
    assert.ok(Math.hypot(e.x - pts[i + 1].dx, e.y - pts[i + 1].dy) < 1e-9)
  }
})

test('값이 없으면 기본 곡선, flight 가 없으면 line 을 따라간다', () => {
  const def = segCtrl(pts, 0)
  assert.deepEqual(routeCtrls({}, 'moon', 'line', def), def)
  const o = { moon: { line: { c1: [10, -20], c2: [30, -90] } } }
  assert.deepEqual(routeCtrls(o, 'moon', 'line', def).c1, { dx: 10, dy: -20 })
  assert.deepEqual(routeCtrls(o, 'moon', 'flight', def), routeCtrls(o, 'moon', 'line', def))
  o.moon.flight = { c1: [-5, -30], c2: [-5, -80] }
  assert.deepEqual(routeCtrls(o, 'moon', 'flight', def).c2, { dx: -5, dy: -80 })
  assert.deepEqual(routeCtrls({ moon: { line: { c1: ['x', 1], c2: [1, 1] } } }, 'moon', 'line', def), def, '깨진 값은 무시')
})

test('접선은 진행 방향이고 길이는 직선 거리 이상이다', () => {
  const { c1, c2 } = segCtrl(pts, 0)
  assert.ok(bez3Tan(pts[0], c1, c2, pts[1], 0.5).y < 0, '달은 위(−y)')
  assert.ok(curveLen(pts[0], c1, c2, pts[1]) >= 110 - 1e-6)
})

test('내보낸 코드를 다시 읽으면 같은 값이다', () => {
  const routes = { moon: { line: { c1: [10.04, -20], c2: [30, -90] }, flight: { c1: [-5, -30], c2: [-5, -80] } }, mars: { line: { c1: [1, 2], c2: [3, 4] } } }
  const code = routesToCode(routes)
  const back = new Function(`return (${code.replace(/^export const SPACE_ROUTES =/, '')})`)()
  assert.deepEqual(back.moon.line.c1, [10, -20])
  assert.deepEqual(back.moon.flight.c2, [-5, -80])
  assert.equal(back.mars.flight, undefined)
})

test('적용된 항로값(사용자 편집)은 네 행성 모두 line 이 있고 형식이 올바르다', () => {
  for (const id of ['moon', 'mars', 'jupiter', 'saturn']) {
    const o = SPACE_ROUTES[id]
    assert.ok(o && o.line, id)
    for (const k of ['c1', 'c2']) assert.ok(o.line[k].length === 2 && o.line[k].every(Number.isFinite), `${id} ${k}`)
  }
  assert.deepEqual(SPACE_ROUTES.saturn.line.c1, [268.8, 134.8])
  assert.equal(SPACE_ROUTES.saturn.flight, undefined, '토성은 우주선이 선을 그대로 따라간다')
})
