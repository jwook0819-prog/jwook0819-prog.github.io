import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { buildFurMeshes, FUR_TUNE_DEFAULTS } from '../src/visual/productVisual.js'
import { makeParts } from '../src/visual/partsKit.js'

test('부품 편집기는 우주 4개 빌더를 모두 등록한다', async () => {
  const src = await import('node:fs/promises').then((fs) => fs.readFile(new URL('../src/dev/partedit.js', import.meta.url), 'utf8'))
  for (const name of ['BUILDERS_SPACE_MOON', 'BUILDERS_SPACE_MARS', 'BUILDERS_SPACE_SATURN', 'BUILDERS_SPACE_JUPITER']) {
    assert.match(src, new RegExp(name))
  }
})

test('털 미리보기는 캐시 대신 방금 편집한 모델 지오메트리를 사용한다', () => {
  const outline = new THREE.SphereGeometry(1, 8, 6)
  const count = outline.attributes.position.count
  outline.setAttribute('furMul', new THREE.Float32BufferAttribute(new Float32Array(count).fill(1), 1))
  outline.setAttribute('furCol', new THREE.Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3))
  outline.setAttribute('furAtten', new THREE.Float32BufferAttribute(new Float32Array(count).fill(1), 1))
  const model = { outline, faces: [], furZones: [] }
  const meshes = buildFurMeshes('mongle', FUR_TUNE_DEFAULTS, 1, model)
  assert.equal(meshes[0].geometry, outline)
})

test('부품별 털 길이 배율은 병합 지오메트리의 furMul에 반영된다', () => {
  globalThis.__PART_OVERRIDE = (i, kind, args) => {
    if (kind !== 'ell') return null
    const copy = structuredClone(args)
    copy[3] = { ...(copy[3] || {}), fur: { len: 0.25 } }
    return copy
  }
  const P = makeParts()
  P.ell([0, 0, 0], [1, 1, 1], '#ffffff')
  const built = P.build()
  globalThis.__PART_OVERRIDE = null
  const values = [...built.geo.attributes.furMul.array]
  assert.ok(values.length > 0)
  assert.ok(values.every((v) => Math.abs(v - 0.25) < 1e-6))
})
