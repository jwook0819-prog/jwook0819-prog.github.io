// 웃음 의상 50종이 실제로 만들어지는지(참조 오류·누락 없이) 가짜 몸통에 붙여 본다
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { CATALOG } from '../src/avatar/avatarData.js'
import { ITEM_VISUALS } from '../src/visual/avatarItems_fun.js'

const fakeAvatar = () => {
  const mk = () => new THREE.Group()
  const parts = { head: mk(), torso: mk(), armL: mk(), armR: mk(), legL: mk(), legR: mk(), faceFront: mk() }
  const av = new THREE.Group()
  for (const g of Object.values(parts)) av.add(g)
  av.userData = { parts, hair: 'hair_m1' }
  return av
}

test('웃음 의상 50종: 전부 만들어지고 메시가 붙으며 dispose 가 된다', () => {
  const fun = CATALOG.filter((x) => x.cat === 'fun')
  assert.equal(fun.length, 50)
  for (const it of fun) {
    const fn = ITEM_VISUALS[it.id]
    assert.equal(typeof fn, 'function', it.id)
    const av = fakeAvatar()
    const r = fn(av)
    let meshes = 0
    av.traverse((o) => o.isMesh && meshes++)
    assert.ok(meshes > 0, `${it.id} 메시 없음`)
    assert.ok(Array.isArray(r.covers), it.id)
    r.update?.(1.3)
    r.dispose()
    let left = 0
    av.traverse((o) => o.isMesh && left++)
    assert.equal(left, 0, `${it.id} dispose 후 남음`)
  }
})

test('웃음 의상 가격은 3단계(1,500 / 2,500 / 4,000)만 쓰고 개수는 18 / 22 / 10', () => {
  const fun = CATALOG.filter((x) => x.cat === 'fun')
  const by = {}
  for (const x of fun) by[x.price] = (by[x.price] || 0) + 1
  assert.deepEqual(by, { 1500: 18, 2500: 22, 4000: 10 })
  assert.ok(fun.every((x) => !x.free && x.grade === 'uncommon'))
})
