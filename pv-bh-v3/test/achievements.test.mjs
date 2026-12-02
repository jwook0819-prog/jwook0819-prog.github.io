// 업적 단계 시험 (node:test). questdata.js 는 순수 파일이라 바로 불러온다. enabled·done 로직은 quests.js(브라우저 환경 필요)라 실제 앱에서 확인.
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { ACHIEVEMENT_RAW } = await import('../src/questdata.js')

const get = (k) => ACHIEVEMENT_RAW.find((a) => a.key === k)
const rewards = (k) => get(k).tiers.map((t) => t.reward)
const targets = (k) => get(k).tiers.map((t) => t.target)

// 기존 6단계 뒤에 신규 5개국 단계가 붙는다 (questdata.js ACHIEVEMENT_NEW_COUNTRIES, 나라당 +1단계)
test('stages: 기존 6단계 + 신규 5개국 단계(목표와 보상, rw 적용 후)', () => {
  assert.deepEqual(targets('stages'), [1, 9, 25, 45, 70, 100, 120, 140, 160, 180, 200])
  assert.deepEqual(rewards('stages').slice(4), [180, 280, 100, 100, 100, 100, 100])
})
test('stars: 기존 6단계 + 신규 5개국 단계(목표와 보상, rw 적용 후)', () => {
  assert.deepEqual(targets('stars'), [10, 30, 81, 135, 200, 300, 360, 420, 480, 540, 600])
  assert.deepEqual(rewards('stars').slice(4), [160, 240, 80, 80, 80, 80, 80])
})
test('기존 단계 값 불변', () => {
  assert.deepEqual(rewards('stages').slice(0, 4), [10, 30, 60, 120])
  assert.deepEqual(rewards('stars').slice(0, 4), [15, 40, 80, 120])
  assert.deepEqual(targets('dolls'), [10, 50, 200, 500])
})
test('drops: 목표 50/200/500/1000/3000, 보상 10/15/30/60/100', () => {
  assert.deepEqual(targets('drops'), [50, 200, 500, 1000, 3000])
  assert.deepEqual(rewards('drops'), [10, 15, 30, 60, 100])
})
test('모든 분류 목표 단조 증가, 기존 단계의 보상도 단조 증가 (신규 나라 단계는 나라당 고정 보상)', () => {
  const NEW = 5 // 신규 나라 단계 수 (stages·dex·stars·countries)
  for (const a of ACHIEVEMENT_RAW) {
    const base = ['stages', 'dex', 'stars', 'countries'].includes(a.key) ? a.tiers.length - NEW : a.tiers.length
    for (let i = 1; i < a.tiers.length; i++) assert.ok(a.tiers[i].target > a.tiers[i - 1].target, a.key)
    for (let i = 1; i < base; i++) assert.ok(a.tiers[i].reward >= a.tiers[i - 1].reward, a.key)
  }
})
