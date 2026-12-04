// 그림 찍기 큐·캐시·실패 대체 (three 없음 → node 에서 시험). 엔진(avatarSnap.js 의 createWebglEngine)을 받아 쓴다.
// 요청은 한 줄 큐로 하나씩 처리한다. 실패하면 엔진을 새로 만들어 1회 재시도하고, 그래도 안 되면 실루엣을 돌려준다(이모지 대체 없음).
import { lookKey, createLru } from '../avatar/avatarLook.js?v=39'

export const HOME_W = 192
export const HOME_H = 256

export function createAvatarSnap(_getView, { max = 8, engine, silhouette = () => null, schedule } = {}) {
  const cache = createLru(max) // 키 → { a, b } 또는 문자열(정면)
  let queue = []
  let timer = 0
  let busy = false
  const sched = schedule || ((run) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(run, { timeout: 1500 }) : setTimeout(run, 120)))

  const cacheKey = (state, kind) => `${kind}:${lookKey(state)}`
  const kindKey = (kind, size) => (kind === 'home' ? 'home' : `${kind}${size || 0}`)

  // 동기로 찍는다(캐시 있으면 그대로). 실패하면 엔진을 새로 만들어 1회 재시도, 그래도 안 되면 null
  // 아이템 그림('item:<슬롯>:<붙는곳>')의 캐시는 부르는 쪽이 맡는다(홈 그림 캐시를 밀어내지 않게 여기선 저장 안 함)
  // 2026-12-03: 몸을 공식 3D GLB 로 그리면서 shootState 가 Promise 를 돌려준다 → await 로 받는다
  async function make(state, kind, size) {
    const isItem = kind.startsWith('item:')
    const key = cacheKey(state, kindKey(kind, size))
    const hit = isItem ? null : cache.get(key)
    if (hit) return hit
    let res = null
    for (let n = 0; n < 2 && !res; n++) {
      try {
        res = await engine.shootState(state, kind, size)
      } catch (e) {
        console.warn('avatar snap error', e)
        res = null
      }
      if (!res && n === 0) { try { engine.reset() } catch {} }
    }
    if (res && !isItem) cache.set(key, res)
    return res
  }

  // 실패 대체: 정면/홈은 실루엣(캐시하지 않음), 아이템은 null
  function fallback(kind, size) {
    if (kind.startsWith('item:')) return null
    if (kind === 'home') {
      const u = silhouette(HOME_W, HOME_H)
      return u ? { a: u, b: u } : null
    }
    const s = size || 128
    return silhouette(s, Math.round((s * HOME_H) / HOME_W))
  }

  function pump() {
    if (timer || busy || !queue.length) return
    const run = () => {
      timer = 0
      const job = queue.shift()
      if (!job) return
      busy = true // 한 번에 하나만 (동시 렌더 금지)
      Promise.resolve()
        .then(() => make(job.state, job.kind, job.size))
        .catch((e) => {
          console.warn('avatar snap error', e)
          return null
        })
        .then((r) => {
          const res = r || fallback(job.kind, job.size)
          busy = false
          try {
            job.cb(res)
          } catch {}
          pump()
        })
    }
    timer = sched(run)
  }

  return {
    key: lookKey,
    // 캐시에 있으면 바로, 없으면 null (찍지 않음)
    peek: (state, kind = 'home', size) => cache.get(cacheKey(state, kindKey(kind, size))) || null,
    // 유휴 시간에 찍어서 cb(결과|대체 실루엣|null). 같은 요청이 이미 대기 중이면 콜백만 갈아 끼운다
    request(state, kind, cb, size) {
      const hit = this.peek(state, kind, size)
      if (hit) { cb(hit); return }
      const k = cacheKey(state, kindKey(kind, size))
      queue = queue.filter((j) => j.k !== k)
      queue.push({ k, state: JSON.parse(JSON.stringify(state)), kind, size, cb })
      pump()
    },
    makeNow: make,
    supported: () => engine.available(),
    clear: () => cache.clear(),
    cancel() {
      queue = []
      if (timer) { typeof cancelIdleCallback === 'function' ? cancelIdleCallback(timer) : clearTimeout(timer); timer = 0 }
    },
    get size() { return cache.size },
    get pending() { return queue.length + (busy ? 1 : 0) },
  }
}
