// 스테이지 배치 생성 함수 (docs/STAGES_KOREA.md 3절). 무작위 없음 — 모든 값이 칸 번호(i, j)의 정수 함수라 매번 같은 배치.
// 순수 함수만 있다(three·rapier 를 부르지 않음). 결과 [{id, x, z, y, yaw, scale?}] 는 stageLoad.js 가 물리에 올린다.

const SIX = Math.PI / 6
export const WALL_GAP = 2.15 // 인형 중심이 벽에서 최소 0.75 = 반지름 0.44(몸통, 인형 1.3배) + 발 두께 0.1 + 여유 (벽에 붙은 인형은 어떤 집게로도 못 잡음)
export const MAGPIE_YAW = -Math.PI / 4 // 까봉이 꼬리(뒤쪽)가 이웃 사이 대각선 틈(오른쪽 뒤)을 향하게

// 층 한 장의 칸 목록. 아직 상품 종류는 없다.
//  격자: (x, z) = (x0 + i*s, z0 + j*s)  [hex: 홀수 줄 x += s/2]. bound: |x|,|z| 가 이보다 큰 칸은 뺌(벽에서 중심 0.6 이상)
//  y = 층 바닥 높이 y + surface(x, z)(경사·계단 위 보정) + 0.02*((i+j)%2)  (같은 층끼리 높이를 살짝 달리해 겹침 방지)
//  yaw = ((i*7 + j*13) % 12) * 30°
//  skip(x, z) 가 true 인 칸(출구·구조물 자리), keep(i, j) 가 false 인 칸은 뺀다
export function gridLayer({ x0, z0, nx, nz, s = 1.07, y = 0, hex = false, bound = WALL_GAP, skip, keep, surface }) {
  const cells = []
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * s + (hex && j % 2 === 1 ? s / 2 : 0)
      const z = z0 + j * s
      if (Math.abs(x) > bound || Math.abs(z) > bound) continue
      if (skip && skip(x, z)) continue
      if (keep && !keep(i, j)) continue
      cells.push({ x, z, y: y + (surface ? surface(x, z) : 0) + 0.02 * ((i + j) % 2), yaw: ((i * 7 + j * 13) % 12) * SIX })
    }
  }
  return cells
}

// 원주 위의 칸 (중심 cx, cz / 반지름 r / n 개 / 시작 각도 start). 상자 안(|x|,|z| ≤ bound)·skip 밖만 남긴다
export function ringLayer({ cx, cz, r, n, start = 0, y = 0, skip, surface, bound = WALL_GAP, yawIn = false }) {
  const cells = []
  for (let k = 0; k < n; k++) {
    const a = start + (k * Math.PI * 2) / n
    const x = cx + r * Math.cos(a)
    const z = cz + r * Math.sin(a)
    if (Math.abs(x) > bound || Math.abs(z) > bound) continue
    if (skip && skip(x, z)) continue
    // yawIn: 몸통 앞이 원 안쪽(중심)을 보게
    cells.push({ x, z, y: y + (surface ? surface(x, z) : 0) + 0.02 * (k % 2), yaw: yawIn ? Math.atan2(cx - x, cz - z) : ((k * 7) % 12) * SIX })
  }
  return cells
}

// 가중치(counts, 아무 비율) 대로 n 개의 상품 id 를 정확한 개수로 나눈다. 부드러운 가중 순환(고르게 섞임)으로 순서를 만든다.
function patternList(counts, n) {
  const ids = Object.keys(counts).filter((id) => counts[id] > 0)
  const sum = ids.reduce((a, id) => a + counts[id], 0)
  // 최대 잔여법으로 정확한 개수
  const exact = ids.map((id) => (counts[id] / sum) * n)
  const num = {}
  let used = 0
  ids.forEach((id, k) => {
    num[id] = Math.floor(exact[k])
    used += num[id]
  })
  const order = ids.map((id, k) => [id, exact[k] - Math.floor(exact[k]), k]).sort((a, b) => b[1] - a[1] || a[2] - b[2])
  for (let k = 0; used < n; k++, used++) num[order[k % order.length][0]]++
  // 부드러운 가중 순환
  const cur = {}
  for (const id of ids) cur[id] = 0
  const list = []
  for (let k = 0; k < n; k++) {
    let best = null
    for (const id of ids) {
      cur[id] += num[id]
      if (best === null || cur[id] > cur[best]) best = id
    }
    cur[best] -= n
    list.push(best)
  }
  return list
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a)

// 칸 목록에 상품 종류를 붙인다: id = pattern[(k * step) % n] (step 은 n 과 서로소인 고정 소수). 같은 입력 → 같은 결과
// counts: { mongle: 13, rabbit: 8, ... } (합이 칸 수와 달라도 비율대로 정확히 나눔)
export function assign(cells, counts) {
  const n = cells.length
  if (!n) return []
  const list = patternList(counts, n)
  let step = 1
  for (const p of [7, 11, 13, 17, 19, 23, 5, 3]) {
    if (gcd(p, n) === 1 && p < n) {
      step = p
      break
    }
  }
  return cells.map((c, k) => {
    const id = list[(k * step) % n]
    return { id, x: c.x, z: c.z, y: c.y, yaw: id === 'magpie' ? MAGPIE_YAW : c.yaw }
  })
}

// 칸 목록 중 spots([x, z, y?]) 에 가장 가까운 칸을 id 로 고정하고(목표 인형 위치 = 난이도), 나머지 칸은 rest 비율로 채운다
// clear(0~3): 목표 둘레에 집게 발이 들어갈 틈을 낸다 — 발 3개가 내려앉는 자리(목표에서 0.7, 각도 285°·165°·45°)에 걸친 이웃 칸을 clear 개 방향만큼 뺀다
const FOOT_DIRS = [285, 165, 45].map((d) => [Math.cos((d * Math.PI) / 180) * 0.9, Math.sin((d * Math.PI) / 180) * 0.9]) // 인형 1.3배 → 발 자리도 0.7 → 0.9
export function pinned(cells, spots, id, rest, clear = 0) {
  const pin = new Set()
  for (const [x, z, y] of spots) {
    let best = -1, bd = Infinity
    cells.forEach((c, k) => {
      const d = Math.hypot(c.x - x, c.z - z) + (y === undefined ? 0 : 2 * Math.abs(c.y - y))
      if (!pin.has(k) && d < bd) { bd = d; best = k }
    })
    if (best >= 0) pin.add(best)
  }
  const gone = new Set()
  for (const k of pin) for (const [fx, fz] of FOOT_DIRS.slice(0, clear)) {
    cells.forEach((c, j) => { if (!pin.has(j) && Math.abs(c.y - cells[k].y) < 0.4 && Math.hypot(c.x - cells[k].x - fx, c.z - cells[k].z - fz) < 0.65) gone.add(j) })
  }
  const keepCells = cells.filter((_, k) => !gone.has(k))
  const pinK = new Set([...pin].map((k) => keepCells.indexOf(cells[k])))
  const others = assign(keepCells.filter((_, k) => !pinK.has(k)), rest)
  let o = 0
  return keepCells.map((c, k) => (pinK.has(k) ? { id, x: c.x, z: c.z, y: c.y, yaw: id === 'magpie' ? MAGPIE_YAW : c.yaw } : others[o++]))
}

// spots 에 가장 가까운 인형을 대형 id(기본 몽글곰, 방해물, 크기 scale)로 바꾼다
export function bigAt(layout, spots, scale = 1.15, id = 'mongle') {
  const out = layout.map((c) => ({ ...c }))
  for (const [x, z] of spots) {
    let best = null
    for (const c of out) if (!c.scale && (!best || Math.hypot(c.x - x, c.z - z) < Math.hypot(best.x - x, best.z - z))) best = c
    if (best) Object.assign(best, { id, scale })
  }
  return out
}

// ---- 출구 근처 배치 금지 구역 (2026-11-06, 대표 지시: 앞으로 만드는 스테이지는 출구 근처에 인형을 두지 않는다) ----
// 출구 구멍 = x, z 모두 0.9(EXIT_INNER) ~ 2.9(BIN) 인 정사각형. 인형 중심이 이 정사각형에서 EXIT_KEEPOUT 안쪽이면 위반.
// 근거: 칸막이(0.9)에서 몸통 반지름 0.44(1.3배 기준) + 이웃 머리·귀가 칸막이 너머로 겹쳐 보이지 않을 여유 0.2 + 발 두께·흔들림 0.46 = 약 1.1
// 큰 인형(scale > 1)은 커진 반지름만큼 더한다. 이미 만든 기존 스테이지는 검사 예외(check_stages EXIT_LEGACY), 새 스테이지와 뉴질랜드 6번은 지킨다
export const EXIT_KEEPOUT = 1.1
export const exitDistance = (x, z) => Math.hypot(Math.max(0.9 - x, 0, x - 2.9), Math.max(0.9 - z, 0, z - 2.9))
export const inExitKeepout = (x, z, scale = 1) => exitDistance(x, z) < EXIT_KEEPOUT + 0.44 * Math.max(0, scale - 1)

// 출구 칸막이 주변을 비우는 기본 규칙 (밀집 기준 4칸). 1-1 은 0.5, 일반 0.95
export const exitZone = (t) => (x, z) => x >= t && z >= t

// 개별 인형 크기: layout 의 각 칸에 상대 크기 배수 scale 을 붙인다 (이미 scale 이 있는 칸은 건드리지 않음). spec = 숫자(전부) 또는 { 상품id: 배수 }, pick(칸, 순번) 이 false 면 그 칸은 건너뜀
// 범위(0.8~1.3, 보스 스테이지 2.0)·출구 가드는 stageLoad.js 가 적용하므로 여기서는 값만 붙인다. 종류 전체를 키우려면 스테이지 데이터에 productScale: { id: 배수 } 가 더 간단하다
export function withScale(layout, spec, pick = () => true) {
  return layout.map((c, k) => {
    const s = typeof spec === 'number' ? spec : spec[c.id]
    return s && !c.scale && pick(c, k) ? { ...c, scale: s } : { ...c }
  })
}

// 보스 위 쌓기 (2026-10-25, 사용자 지시: 보스가 너무 쉽게 접근돼 한 번에 못 뽑게): 보스 머리 둘레에 다른 인형 n 개를 높이를 달리해 떨어뜨려
// 정착 중 보스 위·어깨에 걸쳐 쌓이게 한다. ids = 목표가 아닌 종류(순환), bossTop = 보스 1배 키(products 의 top) → 실제 키 = top × 1.3 × 보스 배율
// 위치·높이는 정수 규칙(무작위 없음). 쌓인 높이가 hubTop - 1.9 를 넘으면 check_stages 가 경고한다
export function bossPile(layout, bossId, bossTop, ids, { n = 4, scale = 1, r = 0.34 } = {}) {
  const b = layout.find((c) => c.id === bossId)
  if (!b) return layout
  const H = bossTop * 1.3 * (b.scale || 1)
  const out = layout.map((c) => ({ ...c }))
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI * 2) / n + 0.5
    out.push({ id: ids[i % ids.length], x: b.x + r * Math.cos(a), z: b.z + r * Math.sin(a), y: H * 0.62 + i * 0.5, yaw: ((i * 7) % 12) * (Math.PI / 6), scale })
  }
  return out
}

// ---- 경사로: 출구 쪽(+x)으로 내려가는 경사판 + 아래 끝 턱 + 그림용 받침 기둥 (미국 3·5·6·8·9번) ----
// 반환: props(스테이지 props 에 그대로), cells(경사 위 칸 15개: x -1.9·-0.8·0.3 × 5줄), surf(x → 판 윗면 높이), lipX
// !! 경사 끝(endX) 바깥 바닥(x > endX)에는 인형을 두지 말 것: 집게 발 3개의 둘레(약 0.95)에 경사 끝·턱이 들어와 발이 턱(높이 endTopY~+0.3) 위에서 먼저 멈추므로
//    바닥에 선 인형(높이 1.0~1.4)에는 발이 끝내 닿지 못한다 (tools/check_stages.mjs 가 '접근 불가'로 잡는다)
// 경사판은 출구 반대(뒤쪽)로 물려 두었다: 판 끝 endX 0.9(예전 1.55), 길이 3.6(예전 3.9), 칸 x -2.0·-1.0·0.0(예전 -1.9·-0.8·0.3). 출구 앞(x > 0.9)은 평평한 빈 바닥
export function makeSlope(deg, { len = 3.6, width = 5.8, thick = 0.12, endX = 0.9, endTopY = 1.25, lip = true } = {}) {
  const angle = (deg * Math.PI) / 180
  const cx = endX - (len * Math.cos(angle)) / 2
  const cy = endTopY - thick / 2 / Math.cos(angle) + (len * Math.sin(angle)) / 2
  const surf = slopeSurface(cx, cy, angle, thick)
  const bottom = (x) => surf(x) - thick / Math.cos(angle)
  const lipX = endX - 0.12
  const props = [
    { kind: 'box', pos: [cx, cy, 0], size: [len, thick, width], rotZ: -angle, friction: 0.45 },
    ...(lip ? [{ kind: 'box', pos: [lipX, surf(lipX) + 0.14, 0], size: [0.2, 0.3, width], friction: 0.5 }] : []), // 턱: 굴러온 상품이 여기서 멈춘다
    ...[[-2.0, -2.6], [-2.0, 2.6], [0.2, -2.6], [0.2, 2.6]].map(([x, z]) => ({ kind: 'post', pos: [x, bottom(x) / 2, z], r: 0.11, h: bottom(x) })),
  ]
  const G = 1.07
  const cells = [-2 * G, -G, 0, G, 2 * G].flatMap((z) => gridLayer({ x0: endX - 2.9, z0: z, nx: 3, nz: 1, s: 1.0, y: 0.03, surface: surf }))
  return { props, cells, surf, lipX }
}

// 구조물 위 높이 보정
export const slopeSurface = (cx, cy, angle, thick = 0.12) => {
  // 중심 (cx, cy), 오른쪽이 낮은 경사판(z 축 기준 angle 기울임) 윗면의 높이
  const t = Math.tan(angle)
  const lift = (thick / 2) / Math.cos(angle)
  return (x) => cy - (x - cx) * t + lift
}
