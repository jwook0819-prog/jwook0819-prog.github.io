import test from 'node:test'
import assert from 'node:assert/strict'
import { BUILDERS_KOREA } from '../src/visual/buildersKorea.js'
import { BUILDERS_JAPAN } from '../src/visual/buildersJapan.js'
import { BUILDERS_FRANCE } from '../src/visual/products_france_visual.js'
import { BUILDERS_USA } from '../src/visual/products_usa_visual.js'
import { BUILDERS_BRAZIL } from '../src/visual/products_brazil_visual.js'
import { BUILDERS_AUSTRALIA } from '../src/visual/products_australia_visual.js'
import { BUILDERS_NEWZEALAND } from '../src/visual/products_newzealand_visual.js'
import { BUILDERS_CANADA } from '../src/visual/products_canada_visual.js'
import { BUILDERS_SPACE_MOON } from '../src/visual/buildersSpaceMoon.js'
import { BUILDERS_SPACE_MARS } from '../src/visual/buildersSpaceMars.js'
import { BUILDERS_SPACE_SATURN } from '../src/visual/buildersSpaceSaturn.js'
import { BUILDERS_SPACE_JUPITER } from '../src/visual/buildersSpaceJupiter.js'
import { SCHEMA, getAt, setAt, deepClone, mergeOverride } from '../src/dev/parteditCore.js'

const BUILDERS = { ...BUILDERS_KOREA, ...BUILDERS_JAPAN, ...BUILDERS_FRANCE, ...BUILDERS_USA, ...BUILDERS_BRAZIL, ...BUILDERS_AUSTRALIA, ...BUILDERS_NEWZEALAND, ...BUILDERS_CANADA, ...BUILDERS_SPACE_MOON, ...BUILDERS_SPACE_MARS, ...BUILDERS_SPACE_SATURN, ...BUILDERS_SPACE_JUPITER }

// 인형 하나를 부품 편집기와 같은 방식(__PART_OVERRIDE 훅)으로 만든다. overrides: { 번호: 저장 JSON }
function build(id, overrides = {}) {
  const parts = []
  globalThis.__PART_OVERRIDE = (i, kind, args) => {
    const ov = overrides[i]
    const merged = ov ? mergeOverride(args, ov) : null
    parts.push({ i, kind, args: deepClone(merged || args) })
    return merged
  }
  let built
  try { built = BUILDERS[id]() } finally { globalThis.__PART_OVERRIDE = null }
  return { built, parts }
}
const sum = (geo) => { const a = geo.attributes.position.array; let t = 0; for (let i = 0; i < a.length; i++) t += a[i] * (1 + (i % 7) * 0.01); return t }

test('모든 인형의 편집 가능한 부품은 만지면 실제 지오메트리가 바뀐다 (죽은 부품 없음)', () => {
  const dead = []
  let checked = 0
  for (const id of Object.keys(BUILDERS)) {
    const { built: base, parts } = build(id)
    const baseSum = sum(base.geo)
    for (const part of parts) {
      const fields = SCHEMA[part.kind]
      if (!fields) { dead.push(`${id}#${part.i}(${part.kind}: 스키마 없음)`); continue }
      checked++
      // 숫자·각도 필드 중 하나라도 지오메트리를 바꾸면 살아 있는 부품 (예: 극점의 poly 는 yaw 가 무의미해서 pitch 로 확인)
      let alive = false
      for (const f of fields.filter((x) => x.kind === 'num' || x.kind === 'deg')) {
        const edited = deepClone(part.args)
        setAt(edited, f.path, (getAt(edited, f.path) ?? 0) + 0.08)
        const { built } = build(id, { [part.i]: edited })
        if (Math.abs(sum(built.geo) - baseSum) > 1e-9) { alive = true; break }
      }
      if (!alive) dead.push(`${id}#${part.i}(${part.kind})`)
    }
  }
  assert.ok(checked > 1500, `검사한 부품 수가 너무 적음: ${checked}`)
  assert.deepEqual(dead, [], `만져도 안 변하는 부품:\n${dead.join('\n')}`)
})

test('편집 목록의 모든 부품은 화면(본체 지오메트리)에 실제로 그려진다 — 키링 체인처럼 안 그려지는 부품이 섞이지 않는다', () => {
  const missing = []
  for (const id of Object.keys(BUILDERS)) {
    const { built, parts } = build(id)
    const pi = built.geo.attributes.partIdx
    const seen = new Set()
    for (let i = 0; i < pi.count; i++) seen.add(Math.round(pi.getX(i)))
    for (const p of parts) if (!seen.has(p.i)) missing.push(`${id}#${p.i}(${p.kind})`)
  }
  assert.deepEqual(missing, [], `목록에는 있지만 화면에 없는 부품:\n${missing.join('\n')}`)
})

test('정점마다 부품 번호(partIdx)가 들어 있어 클릭한 자리의 부품을 정확히 알 수 있다', () => {
  const { built, parts } = build('mongle')
  const pi = built.geo.attributes.partIdx
  assert.ok(pi, 'partIdx 속성 없음')
  const seen = new Set()
  for (let i = 0; i < pi.count; i++) seen.add(Math.round(pi.getX(i)))
  for (const p of parts) assert.ok(seen.has(p.i), `부품 #${p.i}(${p.kind})의 정점이 지오메트리에 없음`)
})

test('게임에서는 훅이 없으므로 partIdx 속성이 생기지 않는다', () => {
  const built = BUILDERS.mongle()
  assert.equal(built.geo.attributes.partIdx, undefined)
})
