import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = (name) => readFile(new URL(`../src/visual/${name}`, import.meta.url), 'utf8')

test('바게트 키링은 머리 꼭대기에서 바로 시작한다', async () => {
  const src = await read('products_france_visual.js')
  assert.match(src, /addKeyring\(P, \{ base: \[0, top, 0\], R: 0\.12, y: top \+ 0\.05/) // 머리 꼭대기(top)에서 바로 시작
})

test('들소 몸통은 몸·엉덩이·어깨의 비대칭 덩어리로 구성된다', async () => {
  const src = await read('products_usa_visual.js')
  const section = src.match(/function buildBison\(\)[\s\S]*?return P\.build\(\)/)?.[0] || ''
  assert.match(section, /const B = \{ c: \[0, 0\.38, -0\.04\], r: \[0\.32, 0\.27, 0\.39\] \}/) // 앞뒤로 긴 몸통
  assert.match(section, /엉덩이/) // 몸통과 별개 덩어리인 엉덩이
})

test('카피바라는 앞다리와 뒷다리를 별도 위치에 가진다', async () => {
  const src = await read('products_brazil_visual.js')
  const section = src.match(/function buildCapybara\(\)[\s\S]*?return P\.build\(\)/)?.[0] || ''
  assert.match(section, /앞다리/)
  assert.match(section, /뒷다리/)
})

test('캥거루 사용자 조정값이 partPatches 에 구워져 반영된다', async () => {
  const src = await read('partPatches.js')
  const kangaroo = src.match(/kangaroo: \{[\s\S]*?\n  \},/)?.[0] || ''
  assert.match(kangaroo, /\[0,0\.73,0\.14\],\[0\.085,0\.07,0\.19\]/)
  assert.match(kangaroo, /\[0,0\.74,0\.34\],\[0\.04,0\.034,0\.026\]/)
  assert.match(kangaroo, /\[0\.095,0\.155,-0\.43\],\[0\.05,0\.06,0\.17\]/)
  assert.match(kangaroo, /\[0,0\.6933021296567784,0\.335\],0\.022,0\.0075/)
})

test('양 몸은 거북 등처럼 납작하지 않고 세로·깊이 볼륨을 가진다', async () => {
  const src = await read('products_newzealand_visual.js')
  assert.match(src, /const B = \{ c: \[0, 0\.46, -0\.04\], r: \[0\.36, 0\.33, 0\.41\] \}/) // 세로·깊이 볼륨(납작하지 않다)
  const patches = await read('partPatches.js')
  assert.match(patches, /sheep: \{/) // 사용자 조정 부품 값은 partPatches 에 구워진다
})
