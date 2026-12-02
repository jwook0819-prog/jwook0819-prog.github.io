// 캐릭터 그림 찍기·조립 단위 시험 (node:test). 실행: npm run test:unit
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lookOf, lookKey, createLru } from '../src/avatar/avatarLook.js'
import { mergeItemModules, attachItems } from '../src/visual/avatarRegistry.js'
import { defaultAvatar, finishMake } from '../src/avatar/avatar.js'

const mk = (patch = {}) => { const s = { coins: 0, paid: [], avatar: defaultAvatar() }; assert.ok(finishMake(s, { body: 'f', skin: 3, hair: 2, hairColor: 'hc_pink', ...patch }).ok); return s.avatar }

test('lookOf: 저장값을 그리기 입력으로 바꾼다(피부 +1, 머리 id, 머리색 id)', () => {
  const l = lookOf(mk())
  assert.equal(l.gender, 'f')
  assert.equal(l.skin, 4)
  assert.equal(l.hair, 'hair_f3')
  assert.equal(l.hairColor, 'pink')
  assert.equal(l.equip.top, '') // 만들기 직후엔 아무것도 안 입는다
})
test('lookOf: 이상한 값은 기본값으로', () => {
  const l = lookOf({ body: 'x', skin: 99, hair: -1, hairColor: 'zzz', equip: { hat: 5 } })
  assert.deepEqual([l.gender, l.skin, l.hair, l.hairColor, l.equip.hat], ['m', 3, 'hair_m1', 'brown', ''])
  assert.doesNotThrow(() => lookOf(null))
})
test('lookKey: 같은 구성은 같은 키, 외형·착용이 바뀌면 다른 키, 이름은 상관없음', () => {
  const a = mk()
  assert.equal(lookKey(a), lookKey(JSON.parse(JSON.stringify(a))))
  assert.equal(lookKey(a), lookKey({ ...a, name: '다른이름' }))
  assert.notEqual(lookKey(a), lookKey({ ...a, skin: 4 }))
  assert.notEqual(lookKey(a), lookKey({ ...a, equip: { ...a.equip, hat: 'hat_x' } }))
  assert.notEqual(lookKey(a), lookKey({ ...a, hairColor: 'hc_black' }))
})
test('createLru: 한도를 넘으면 가장 오래 안 쓴 것부터 버린다', () => {
  const c = createLru(3)
  c.set('a', 1); c.set('b', 2); c.set('c', 3)
  c.get('a')
  c.set('d', 4)
  assert.equal(c.size, 3)
  assert.equal(c.has('b'), false)
  assert.equal(c.get('a'), 1)
})
test('mergeItemModules: 파일이 없거나 이상해도 깨지지 않고 합친다', () => {
  assert.deepEqual(mergeItemModules(undefined), {})
  assert.deepEqual(mergeItemModules({}), {})
  const f = () => {}
  const r = mergeItemModules({ a: { ITEM_VISUALS: { x: f, y: 5 } }, b: {}, c: { ITEM_VISUALS: { z: f } }, d: null })
  assert.deepEqual(Object.keys(r).sort(), ['x', 'z'])
})
test('attachItems: covers 합치기·미등록 건너뛰기(가림 없음)·던지는 아이템 건너뛰기·dispose 모으기', () => {
  const calls = []
  const reg = {
    hat1: () => { calls.push('hat1'); return { covers: ['hairCrown'], dispose: () => calls.push('d1') } },
    top1: () => { calls.push('top1'); return { covers: ['hairCrown', 'underTop'] } },
    boom: () => { throw new Error('x') },
    none: () => undefined,
  }
  const warn = console.warn; console.warn = () => {}
  const r = attachItems({}, ['hat1', 'unknown_id', '', 'boom', 'top1', 'none'], reg, {})
  console.warn = warn
  assert.deepEqual(calls, ['hat1', 'top1'])
  assert.deepEqual(r.applied, ['hat1', 'top1', 'none'])
  assert.deepEqual(r.covers.sort(), ['hairCrown', 'underTop'])
  assert.equal(r.disposers.length, 1)
  const empty = attachItems({}, ['hat1'], {}, {})
  assert.deepEqual(empty.covers, [])
})
test('buildFromState: 아이템 파일이 없어도 몸만 만들어지고, 등록 아이템의 covers 가 적용된다', async () => {
  const { buildFromState } = await import('../src/visual/avatarBuild.js').then((m) => ({ buildFromState: (a, o) => m.buildWith(a, o.registry) })).catch(() => ({ buildFromState: null }))
  if (!buildFromState) return // three 를 node 에서 못 불러오면 건너뜀
  const a = mk(); a.equip.hat = 'hat_free_cap'
  const b = buildFromState(a, { registry: {} })
  assert.ok(b.av.userData.parts.hairCrown.visible)
  b.dispose()
  const c = buildFromState(a, { registry: { hat_free_cap: () => ({ covers: ['hairCrown'] }) } })
  assert.equal(c.av.userData.parts.hairCrown.visible, false)
  assert.deepEqual(c.applied, ['hat_free_cap'])
  c.dispose()
})
