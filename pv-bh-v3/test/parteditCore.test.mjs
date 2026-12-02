import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { mergeOverride, partsSignature, effectiveFur, furOverrideLiteral, FUR_KEYS, SHELL_DEFAULT, deepClone } from '../src/dev/parteditCore.js'

test('편집값을 합쳐도 원래 인수의 paint 함수(몸에 칠한 무늬)가 사라지지 않는다', () => {
  const paint = () => 1
  const orig = [[0, 0, 0], [1, 1, 1], '#ffffff', { tint: [{ paint, color: '#ff0000', k: 1 }], seg: [8, 6] }]
  const saved = deepClone(orig) // JSON 을 거치면 함수가 사라진다
  saved[0][0] = 0.5
  const merged = mergeOverride(orig, saved)
  assert.equal(merged[0][0], 0.5)
  assert.equal(merged[3].tint[0].paint, paint)
  assert.deepEqual(merged[3].seg, [8, 6])
})

test('Quaternion 같은 클래스 객체는 편집 후에도 원본 그대로 유지된다', () => {
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0, 0))
  const orig = [[0, 0, 0], [1, 1, 1], '#fff', { quat }]
  const saved = deepClone(orig)
  const merged = mergeOverride(orig, saved)
  assert.ok(merged[3].quat instanceof THREE.Quaternion)
})

test('값이 null 이면 그 옵션이 지워진다(털 \'기본\' 선택)', () => {
  const orig = [[0, 0, 0], [1, 1, 1], '#fff', { fur: { len: 0.4 }, outline: false }]
  const merged = mergeOverride(orig, [[0, 0, 0], [1, 1, 1], '#fff', { fur: null }])
  assert.equal('fur' in merged[3], false)
  assert.equal(merged[3].outline, false)
})

test('털 없음 → 길이 지정처럼 타입이 바뀌어도 덮어쓴다', () => {
  const merged = mergeOverride([[0], [1], '#fff', { fur: false }], [[0], [1], '#fff', { fur: { len: 0.7 } }])
  assert.deepEqual(merged[3].fur, { len: 0.7 })
})

test('부품 목록 서명은 개수나 순서가 달라지면 달라진다', () => {
  const a = partsSignature([{ kind: 'ell' }, { kind: 'arm' }])
  assert.notEqual(a, partsSignature([{ kind: 'ell' }, { kind: 'arm' }, { kind: 'ell' }]))
  assert.notEqual(a, partsSignature([{ kind: 'arm' }, { kind: 'ell' }]))
  assert.equal(a, partsSignature([{ kind: 'ell' }, { kind: 'arm' }]))
})

test('털 설정: 기본값 위에 게임 코드 값, 그 위에 편집기에서 바꾼 값이 쌓인다', () => {
  const defaults = { len: 0.042, thick: 1.7, existB: 1 }
  const eff = effectiveFur({ thick: 1.2 }, { len: 0.03 }, defaults)
  assert.equal(eff.tune.len, 0.03)
  assert.equal(eff.tune.thick, 1.2)
  assert.equal(eff.off, false)
  assert.equal(eff.shellCount, SHELL_DEFAULT)
})

test('게임 코드에서 털이 꺼진(false) 인형은 꺼진 상태로 시작하고, 편집기에서 켤 수 있다', () => {
  const defaults = { len: 0.042 }
  assert.equal(effectiveFur({}, false, defaults).off, true)
  assert.equal(effectiveFur({ off: false }, false, defaults).off, false)
})

test('내보내기 문장은 기본값과 다른 키만 FUR_OVERRIDES 형태로 만든다', () => {
  const defaults = { len: 0.042, thick: 1.7, existB: 1 }
  const eff = effectiveFur({ len: 0.05, shellCount: 12 }, undefined, defaults)
  assert.equal(furOverrideLiteral('bison', eff, defaults), 'bison: { len: 0.05, shellCount: 12 },')
  assert.equal(furOverrideLiteral('bison', effectiveFur({ off: true }, undefined, defaults), defaults), 'bison: false,')
  assert.equal(furOverrideLiteral('bison', effectiveFur({}, undefined, defaults), defaults), 'bison: {}, // 기본값')
})

test('털 슬라이더 목록에 길이·모량·굵기·겹 수가 들어 있다', () => {
  const keys = FUR_KEYS.map((r) => r.k)
  for (const k of ['len', 'existB', 'existW', 'thick', 'shellCount', 'droop', 'faceMul']) assert.ok(keys.includes(k), k)
})
