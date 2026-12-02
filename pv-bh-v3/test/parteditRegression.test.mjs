import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

const read = (p) => fs.readFile(new URL(p, import.meta.url), 'utf8')

test('캥거루 사용자 확정값과 카피바라 뒷다리가 소스에 반영된다', async () => {
  const kangaroo = await read('../src/visual/partPatches.js') // 사용자 조정값은 partPatches 에 구워진다
  assert.match(kangaroo, /\[0,0\.73,0\.14\],\[0\.085,0\.07,0\.19\]/)
  assert.match(kangaroo, /\[0\.095,0\.155,-0\.43\],\[0\.05,0\.06,0\.17\]/)
  assert.match(kangaroo, /0\.6933021296567784/)
  const brazil = await read('../src/visual/products_brazil_visual.js')
  assert.match(brazil, /뒷다리/)
})

test('부품 편집기에 인형 전체 털 설정과 부품 번호 기반 클릭 선택이 있다', async () => {
  const html = await read('../partedit.html')
  const js = await read('../src/dev/partedit.js')
  assert.match(html, /털 설정 \(이 인형 전체\)/)
  assert.match(js, /furBox/)
  assert.match(js, /partIdx/) // 몸통 메쉬의 부품 번호로 클릭한 부품을 찾는다
})
