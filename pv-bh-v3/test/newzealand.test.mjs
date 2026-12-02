// 뉴질랜드(7번째 나라) 데이터 시험 (node:test): 20스테이지 틀·산들바람 수치·보스·상품 등록. 물리는 tools/test_claw.mjs, 정적 검사는 tools/check_stages.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { installViteEnv } from './_envhook.mjs'
installViteEnv()

const { STAGES_NEWZEALAND } = await import('../src/stages/newzealand.js')
const { PRODUCT_TYPES_NEWZEALAND } = await import('../src/products_newzealand.js')
const { PRODUCT_TYPES } = await import('../src/products.js')
const { COUNTRY_ITEMS } = await import('../src/collection.js')
const { WIND_MIN_GAP, WIND_MAX_STRENGTH } = await import('../src/fx.js')
const { hasStage, stageCount, countryName } = await import('../src/stage.js')

test('뉴질랜드: 20스테이지, avgTries 합 395, 마지막이 보스', () => {
  assert.equal(STAGES_NEWZEALAND.length, 20)
  assert.equal(stageCount('newzealand'), 20)
  assert.equal(hasStage('newzealand', 20), true)
  assert.equal(countryName('newzealand').ko, '뉴질랜드')
  assert.equal(STAGES_NEWZEALAND.reduce((a, s) => a + s.avgTries, 0), 395)
  assert.equal(STAGES_NEWZEALAND.filter((s) => s.boss).length, 1)
  assert.equal(STAGES_NEWZEALAND[19].boss, true)
})
test('뉴질랜드: 1·2·4·8번은 기믹 없음, 나머지 16개는 wind', () => {
  STAGES_NEWZEALAND.forEach((s, i) => {
    const calm = [1, 2, 4, 8].includes(i + 1)
    assert.equal(!!s.fx, !calm, `스테이지 ${i + 1}`)
    if (!calm) assert.equal(s.fx.type, 'wind')
  })
})
test('뉴질랜드: 산들바람 수치 (간격≥지속+0.5, 세기≤0.6, 3번은 출구 쪽 순풍, 하강 중 배율은 16번부터 0.5)', () => {
  STAGES_NEWZEALAND.forEach((s, i) => {
    if (!s.fx) return
    const no = i + 1
    assert.ok(s.fx.period >= s.fx.gust + WIND_MIN_GAP - 1e-9, `${no} 간격`)
    assert.ok(s.fx.period >= 4, `${no} 4초 이상`)
    assert.ok(s.fx.strength > 0 && s.fx.strength <= WIND_MAX_STRENGTH, `${no} 세기`)
    assert.equal(s.fx.drop ?? 0, no >= 16 ? 0.5 : 0, `${no} drop`)
  })
  assert.equal(STAGES_NEWZEALAND[2].fx.dir, 45) // 출구(+x,+z) 쪽
  assert.equal(STAGES_NEWZEALAND[2].fx.strength, 0.25)
})
test('뉴질랜드: 집게 힘 계수 0.92, 쉬운 스테이지 1개 이하, 보스 대왕 1.6·목표 3종', () => {
  const k = STAGES_NEWZEALAND.map((s) => s.gripScale)
  assert.ok(k.every((v) => v > 0.5 && v < 1.2))
  assert.equal(k[0], Math.round(1.25 * 0.92 * 1000) / 1000)
  const boss = STAGES_NEWZEALAND[19]
  assert.equal(boss.goals.length, 3)
  assert.ok(boss.goals.some((g) => g.product === 'kiwibird' && g.count === 1))
  assert.equal(boss.layout.find((c) => c.id === 'kiwibird').scale, 1.6)
})
test('뉴질랜드: 인형 6종 등록, 다른 나라 상품 id 와 겹치지 않음', () => {
  const ids = Object.keys(PRODUCT_TYPES_NEWZEALAND)
  assert.equal(ids.length, 6)
  assert.deepEqual(COUNTRY_ITEMS.newzealand, ['kiwifruit', 'sheep', 'penguin', 'tuatara', 'kakapo', 'kiwibird'])
  for (const id of ids) assert.ok(PRODUCT_TYPES[id], id)
  for (const [c, list] of Object.entries(COUNTRY_ITEMS)) if (c !== 'newzealand') assert.ok(!list.some((id) => ids.includes(id)), c)
  assert.deepEqual(ids.map((id) => PRODUCT_TYPES_NEWZEALAND[id].grade), [1, 1, 2, 2, 3, 4])
})

test('출구 근처 배치 금지 구역: 6번은 구역 안 인형 0, 양 개수 그대로(4), 규칙 함수 값', async () => {
  const { inExitKeepout, EXIT_KEEPOUT } = await import('../src/stages/layout.js')
  assert.equal(EXIT_KEEPOUT, 1.1)
  assert.equal(inExitKeepout(2, 0.4), true)
  assert.equal(inExitKeepout(0, 0), false)
  assert.equal(inExitKeepout(-0.3, 2), false)
  assert.equal(inExitKeepout(-0.3, 2, 1.5), true)
  const s6 = STAGES_NEWZEALAND[5]
  assert.equal(s6.layout.length, 15)
  assert.equal(s6.layout.filter((c) => c.id === 'sheep').length, 4)
  assert.equal(s6.layout.filter((c) => inExitKeepout(c.x, c.z, c.scale ?? 1)).length, 0)
})
