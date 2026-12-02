// 캐나다(8번째 나라) 데이터 시험 (node:test): 20스테이지 틀·얼음 바닥 수치·보스·상품 등록. 물리는 tools/test_claw.mjs, 정적 검사는 tools/check_stages.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { installViteEnv } from './_envhook.mjs'
installViteEnv()

const { STAGES_CANADA } = await import('../src/stages/canada.js')
const { PRODUCT_TYPES_CANADA } = await import('../src/products_canada.js')
const { PRODUCT_TYPES } = await import('../src/products.js')
const { COUNTRY_ITEMS } = await import('../src/collection.js')
const { ICE_THICK, ICE_EDGE_MIN, ICE_FRICTION_MIN, ICE_FRICTION_MAX } = await import('../src/fx.js')
const { hasStage, stageCount, countryName } = await import('../src/stage.js')

test('캐나다: 20스테이지, avgTries 합 395, 마지막이 보스', () => {
  assert.equal(STAGES_CANADA.length, 20)
  assert.equal(stageCount('canada'), 20)
  assert.equal(hasStage('canada', 20), true)
  assert.equal(countryName('canada').ko, '캐나다')
  assert.equal(STAGES_CANADA.reduce((a, s) => a + s.avgTries, 0), 395)
  assert.equal(STAGES_CANADA.filter((s) => s.boss).length, 1)
  assert.equal(STAGES_CANADA[19].boss, true)
})
test('캐나다: 1·2·4·8번은 기믹 없음, 나머지 16개는 ice(박자 없음)', () => {
  STAGES_CANADA.forEach((s, i) => {
    const calm = [1, 2, 4, 8].includes(i + 1)
    assert.equal(!!s.fx, !calm, `스테이지 ${i + 1}`)
    if (!calm) {
      assert.equal(s.fx.type, 'ice')
      assert.equal(s.fx.period, undefined)
    }
  })
})
// 얼음판 사각형 ~ 출구 칸막이(x=0.9, z=0.9 에서 벽까지 두 선분) 최소 거리 (선분을 촘촘히 찍어 잰다)
function distToPartition(q) {
  let best = Infinity
  for (let i = 0; i <= 200; i++) {
    const t = 0.9 + (2.0 * i) / 200
    for (const [px, pz] of [[0.9, t], [t, 0.9]]) best = Math.min(best, Math.hypot(Math.max(Math.abs(px - q.x) - q.w / 2, 0), Math.max(Math.abs(pz - q.z) - q.d / 2, 0)))
  }
  return best
}
test('캐나다: 얼음판 마찰·두께·출구 거리, 구조물(props)과 1:1', () => {
  STAGES_CANADA.forEach((s, i) => {
    if (!s.fx) return
    const iceProps = s.props.filter((p) => p.look === 'ice')
    assert.equal(iceProps.length, s.fx.zones.length, `${i + 1} 개수`)
    s.fx.zones.forEach((q, k) => {
      assert.ok(q.friction >= ICE_FRICTION_MIN && q.friction <= ICE_FRICTION_MAX, `${i + 1} 마찰`)
      assert.equal(iceProps[k].size[1], ICE_THICK)
      assert.equal(iceProps[k].friction, q.friction)
      assert.ok(distToPartition(q) >= ICE_EDGE_MIN - 1e-6, `${i + 1} 출구 거리 ${distToPartition(q).toFixed(2)}`)
    })
  })
  assert.equal(STAGES_CANADA[2].fx.zones[0].friction, 0.15) // 3번 첫 얼음
  assert.equal(STAGES_CANADA[19].fx.zones[0].friction, 0.08) // 보스
})
test('캐나다: 얼음 위 인형은 판 두께만큼 올라가 있다', () => {
  const s = STAGES_CANADA[2]
  const q = s.fx.zones[0]
  const on = s.layout.filter((c) => Math.abs(c.x - q.x) <= q.w / 2 && Math.abs(c.z - q.z) <= q.d / 2)
  assert.ok(on.length > 0)
  for (const c of on) assert.ok(c.y >= ICE_THICK, `y ${c.y}`)
})
test('캐나다: 집게 힘 계수 0.92, 쉬운 스테이지 1개 이하, 보스 대왕 1.5·목표 3종', () => {
  const k = STAGES_CANADA.map((s) => s.gripScale)
  assert.ok(k.every((v) => v > 0.5 && v < 1.2))
  assert.equal(k[0], Math.round(1.25 * 0.92 * 1000) / 1000)
  const boss = STAGES_CANADA[19]
  assert.equal(boss.goals.length, 3)
  assert.ok(boss.goals.some((g) => g.product === 'logbeaver' && g.count === 1))
  assert.equal(boss.layout.find((c) => c.id === 'logbeaver').scale, 1.5)
})
test('캐나다: 인형 6종 등록, 다른 나라 상품 id 와 겹치지 않음', () => {
  const ids = Object.keys(PRODUCT_TYPES_CANADA)
  assert.equal(ids.length, 6)
  assert.deepEqual(COUNTRY_ITEMS.canada, ['chickadee', 'poutine', 'maplesyrup', 'moose', 'polarbear', 'logbeaver'])
  for (const id of ids) assert.ok(PRODUCT_TYPES[id], id)
  for (const [c, list] of Object.entries(COUNTRY_ITEMS)) if (c !== 'canada') assert.ok(!list.some((id) => ids.includes(id)), c)
  assert.deepEqual(ids.map((id) => PRODUCT_TYPES_CANADA[id].grade), [1, 1, 2, 2, 3, 4])
})
