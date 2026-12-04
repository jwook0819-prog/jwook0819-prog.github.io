// 전시 공방 규칙 (순수 함수 — THREE·DOM 없이 단위 테스트한다)
// 칸 = (x, y, z): x·z 는 0..GRID-1, y 는 층(0 이 바닥 위 첫 층). 블록과 인형은 칸 하나를 차지한다.
export const GRID = 9
export const MAX_H = 6
export const MAX_BLOCKS = 400
export const STORE_KEY = 'omg_village_v1'

// 블록 팔레트 (색은 studio3d 가 쓴다). glass 는 반투명, cloud 는 솜, star 는 은은한 발광
export const BLOCKS = [
  { id: 'wood', name: { ko: '나무', en: 'Wood' }, color: 0xc89a5e },
  { id: 'brick', name: { ko: '벽돌', en: 'Brick' }, color: 0xc5543f },
  { id: 'glass', name: { ko: '유리', en: 'Glass' }, color: 0xa8e4ff },
  { id: 'grass', name: { ko: '잔디', en: 'Grass' }, color: 0x7ac77a },
  { id: 'cloud', name: { ko: '구름', en: 'Cloud' }, color: 0xf6f8ff },
  { id: 'star', name: { ko: '별빛', en: 'Star' }, color: 0xffe27a },
]
export const BLOCK_IDS = BLOCKS.map((b) => b.id)

export const key = (x, y, z) => `${x},${y},${z}`
export const parseKey = (k) => k.split(',').map(Number)
export const inBounds = (x, y, z) => Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(z) && x >= 0 && x < GRID && z >= 0 && z < GRID && y >= 0 && y < MAX_H

export const createEmpty = () => ({ v: 1, blocks: {}, dolls: {} })
const isBlock = (s, x, y, z) => !!s.blocks[key(x, y, z)]
const isDoll = (s, x, y, z) => !!s.dolls[key(x, y, z)]
export const occupied = (s, x, y, z) => isBlock(s, x, y, z) || isDoll(s, x, y, z)
const supported = (s, x, y, z) => y === 0 || isBlock(s, x, y - 1, z) // 인형 위에는 아무것도 못 쌓는다

export const blockCount = (s) => Object.keys(s.blocks).length
export const dollCount = (s, id) => Object.values(s.dolls).filter((d) => !id || d.id === id).length

// 이 기둥(x,z)에서 다음에 놓을 수 있는 층 (꽉 찼으면 -1)
export function nextFreeY(s, x, z) {
  for (let y = 0; y < MAX_H; y++) if (!occupied(s, x, y, z)) return y
  return -1
}

export function placeBlock(s, x, y, z, type) {
  if (!inBounds(x, y, z)) return { ok: false, reason: 'bounds' }
  if (!BLOCK_IDS.includes(type)) return { ok: false, reason: 'type' }
  if (occupied(s, x, y, z)) return { ok: false, reason: 'occupied' }
  if (!supported(s, x, y, z)) return { ok: false, reason: 'support' }
  if (blockCount(s) >= MAX_BLOCKS) return { ok: false, reason: 'limit' }
  s.blocks[key(x, y, z)] = type
  return { ok: true }
}

// ownedOf(id) → 보유 수량. 배치 수 ≤ 보유 수량
export function placeDoll(s, x, y, z, id, ownedOf, rot = 0) {
  if (!inBounds(x, y, z)) return { ok: false, reason: 'bounds' }
  if (occupied(s, x, y, z)) return { ok: false, reason: 'occupied' }
  if (!supported(s, x, y, z)) return { ok: false, reason: 'support' }
  if (dollCount(s, id) >= (ownedOf(id) || 0)) return { ok: false, reason: 'owned' }
  s.dolls[key(x, y, z)] = { id, rot: ((rot % 4) + 4) % 4 }
  return { ok: true }
}

export function rotateDoll(s, x, y, z) {
  const d = s.dolls[key(x, y, z)]
  if (!d) return { ok: false, reason: 'none' }
  d.rot = (d.rot + 1) % 4
  return { ok: true }
}

// 칸을 지운다. 그 위에 쌓인 것(블록·인형)도 함께 무너진다(중력). 지운 개수를 돌려준다
export function removeAt(s, x, y, z) {
  if (!occupied(s, x, y, z)) return { ok: false, reason: 'none', removed: 0 }
  let removed = 0
  for (let yy = y; yy < MAX_H; yy++) {
    const k = key(x, yy, z)
    if (s.blocks[k]) { delete s.blocks[k]; removed++ }
    if (s.dolls[k]) { delete s.dolls[k]; removed++ }
  }
  return { ok: true, removed }
}

// 전시 점수 = 배치 인형 등급(1~4) 합 + 블록 수 ÷ 10(내림)
export function score(s, gradeOf) {
  let g = 0
  for (const d of Object.values(s.dolls)) g += Math.max(1, Math.min(4, gradeOf(d.id) || 1))
  return g + Math.floor(blockCount(s) / 10)
}

// 저장 문자열 → 안전한 상태. 규칙을 어기는 칸(허공·범위 밖·종류 오류·보유 초과)은 버린다. 아래층부터 검사해야 허공 판정이 맞다
export function sanitize(raw, ownedOf = () => 1e9, knownDoll = () => true) {
  const s = createEmpty()
  if (!raw || typeof raw !== 'object') return s
  const bl = raw.blocks && typeof raw.blocks === 'object' ? raw.blocks : {}
  const dl = raw.dolls && typeof raw.dolls === 'object' ? raw.dolls : {}
  const cells = []
  for (const [k, v] of Object.entries(bl)) cells.push({ k, kind: 'b', v })
  for (const [k, v] of Object.entries(dl)) cells.push({ k, kind: 'd', v })
  const xyz = (c) => (typeof c.k === 'string' && /^-?\d+,-?\d+,-?\d+$/.test(c.k) ? parseKey(c.k) : null)
  const parsed = cells.map((c) => ({ ...c, p: xyz(c) })).filter((c) => c.p).sort((a, b) => a.p[1] - b.p[1])
  for (const c of parsed) {
    const [x, y, z] = c.p
    if (c.kind === 'b') placeBlock(s, x, y, z, c.v)
    else if (c.v && typeof c.v.id === 'string' && knownDoll(c.v.id)) placeDoll(s, x, y, z, c.v.id, ownedOf, Number(c.v.rot) || 0)
  }
  return s
}

export function load(storage = globalThis.localStorage, ownedOf, knownDoll) {
  try {
    const raw = storage && storage.getItem(STORE_KEY)
    return sanitize(raw ? JSON.parse(raw) : null, ownedOf, knownDoll)
  } catch {
    return createEmpty()
  }
}
export function save(s, storage = globalThis.localStorage) {
  try {
    storage && storage.setItem(STORE_KEY, JSON.stringify({ v: 1, blocks: s.blocks, dolls: s.dolls }))
    return true
  } catch {
    return false
  }
}
