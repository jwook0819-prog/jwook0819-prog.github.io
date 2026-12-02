import test from 'node:test'
import assert from 'node:assert/strict'
import { makeParts } from '../src/visual/partsKit.js'

test('작은 귀·팔다리는 큰 몸보다 털이 짧아 이목구비와 실루엣을 가리지 않는다', () => {
  const P = makeParts()
  P.ell([0, 0, 0], [1, 1, 1], '#ffffff')
  P.ell([0.8, 0.8, 0], [0.15, 0.15, 0.15], '#ffffff')
  const built = P.build()
  const mul = built.outline.attributes.furMul.array
  assert.ok(Math.min(...mul) < 0.8)
  assert.equal(Math.max(...mul), 1)
})

test('털 없음 덧붙임은 아래 몸의 털 관통을 막는 제외 구역이 된다', () => {
  const P = makeParts()
  P.ell([0, 0, 0], [1, 1, 1], '#ffffff')
  P.ell([0, 0, 1], [0.2, 0.15, 0.08], '#222222', { outline: false, fur: false })
  const built = P.build()
  assert.ok(built.faces.some((f) => Math.abs(f.pos.z - 1) < 1e-6 && f.r >= 0.2))
})
