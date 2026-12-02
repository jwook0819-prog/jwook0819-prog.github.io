// node:test 에서 Vite 전용 import.meta.env 를 빈 객체로 대신하는 로더 (src/ 파일을 그대로 시험하기 위함)
import { register } from 'node:module'
export function installViteEnv() {
  register('data:text/javascript,' + encodeURIComponent(`
    export async function load(url, ctx, next) {
      const r = await next(url, ctx)
      if (url.startsWith('file:') && url.includes('/src/') && r.source) {
        const src = String(r.source).replaceAll('import.meta.env', '({})')
        return { ...r, source: src }
      }
      return r
    }`), import.meta.url)
}
