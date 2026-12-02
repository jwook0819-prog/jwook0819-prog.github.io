// 나라별 인형 그림 함수(BUILDERS_<나라>)를 src/visual 안에서 자동으로 찾는다 (2026-10-26).
// 새 나라를 더해도 도구 목록을 고칠 필요가 없다: src/visual/ 의 builders*.js·products_*_visual.js 가 `export const BUILDERS_AUSTRALIA = {...}` 처럼 내보내기만 하면 된다.
// 사용: 호출 전에 globalThis.__PARTS_HOOK 를 정해 둘 것 (그림 함수가 부품을 알려 주는 개발용 훅). 반환: { byCountry: { korea: {...}, ... }, all: {전부 합침} }
import { readdirSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join, dirname } from 'node:path'

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'visual')

export async function loadBuilders() {
  const byCountry = {}
  for (const f of readdirSync(dir).sort()) {
    if (!/^(builders\w*|products_\w+_visual)\.js$/.test(f)) continue
    const mod = await import(pathToFileURL(join(dir, f)).href)
    for (const [k, v] of Object.entries(mod)) {
      const m = k.match(/^BUILDERS_([A-Z0-9_]+)$/)
      if (m) byCountry[m[1].toLowerCase()] = v
    }
  }
  return { byCountry, all: Object.assign({}, ...Object.values(byCountry)) }
}
