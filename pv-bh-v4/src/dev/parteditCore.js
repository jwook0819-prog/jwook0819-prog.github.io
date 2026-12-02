// 부품 편집기(partedit)의 순수 로직 — 화면(DOM) 없이 노드에서도 테스트할 수 있게 분리했다.
import * as THREE from 'three'

// ---------- 부품별 필드 스키마 ----------
// kind 별로 args 배열의 어느 자리가 무엇인지(벡터3/스칼라/색/회전/옵션) 정의한다.
// args 모양: ell=[c,r,color,opts] limb/arm=[a,b,r,color,opts] cone=[c,r,h,color,rot,opts]
// coneBT=[b,t,r,color,opts] arc=[c,R,tube,arcLen,color,opts] face=[head,yaw,pitch,r,color,opts]
export const SCHEMA = {
  ell: [
    { path: '0.0', label: '중심 X', kind: 'num', step: 0.005 }, { path: '0.1', label: '중심 Y', kind: 'num', step: 0.005 }, { path: '0.2', label: '중심 Z', kind: 'num', step: 0.005 },
    { path: '1.0', label: '크기 X', kind: 'num', step: 0.005, min: 0.005 }, { path: '1.1', label: '크기 Y', kind: 'num', step: 0.005, min: 0.005 }, { path: '1.2', label: '크기 Z', kind: 'num', step: 0.005, min: 0.005 },
    { path: '2', label: '색', kind: 'color' },
    { path: '3.rot.0', label: '회전 X', kind: 'deg' }, { path: '3.rot.1', label: '회전 Y', kind: 'deg' }, { path: '3.rot.2', label: '회전 Z', kind: 'deg' },
    { path: '3.outline', label: '외곽선', kind: 'bool', default: true },
    { path: '3.fur', label: '털', kind: 'fur' },
  ],
  limb: [
    { path: '0.0', label: 'A점 X', kind: 'num', step: 0.005 }, { path: '0.1', label: 'A점 Y', kind: 'num', step: 0.005 }, { path: '0.2', label: 'A점 Z', kind: 'num', step: 0.005 },
    { path: '1.0', label: 'B점 X', kind: 'num', step: 0.005 }, { path: '1.1', label: 'B점 Y', kind: 'num', step: 0.005 }, { path: '1.2', label: 'B점 Z', kind: 'num', step: 0.005 },
    { path: '2', label: '굵기', kind: 'num', step: 0.002, min: 0.002 },
    { path: '3', label: '색', kind: 'color' },
    { path: '4.fur', label: '털', kind: 'fur' },
  ],
  arm: [
    { path: '0.0', label: 'A점(어깨) X', kind: 'num', step: 0.005 }, { path: '0.1', label: 'A점 Y', kind: 'num', step: 0.005 }, { path: '0.2', label: 'A점 Z', kind: 'num', step: 0.005 },
    { path: '1.0', label: 'B점(손끝) X', kind: 'num', step: 0.005 }, { path: '1.1', label: 'B점 Y', kind: 'num', step: 0.005 }, { path: '1.2', label: 'B점 Z', kind: 'num', step: 0.005 },
    { path: '2', label: '어깨 굵기', kind: 'num', step: 0.002, min: 0.002 },
    { path: '3', label: '색', kind: 'color' },
    { path: '4.rEnd', label: '손끝 굵기', kind: 'num', step: 0.002, min: 0.002 },
    { path: '4.bend.0', label: '휘는 정도 X', kind: 'num', step: 0.005 }, { path: '4.bend.1', label: '휘는 정도 Y', kind: 'num', step: 0.005 }, { path: '4.bend.2', label: '휘는 정도 Z', kind: 'num', step: 0.005 },
    { path: '4.fur', label: '털', kind: 'fur' },
  ],
  cone: [
    { path: '0.0', label: '중심 X', kind: 'num', step: 0.005 }, { path: '0.1', label: '중심 Y', kind: 'num', step: 0.005 }, { path: '0.2', label: '중심 Z', kind: 'num', step: 0.005 },
    { path: '1', label: '반지름', kind: 'num', step: 0.002, min: 0.002 },
    { path: '2', label: '높이', kind: 'num', step: 0.005, min: 0.005 },
    { path: '3', label: '색', kind: 'color' },
    { path: '4.0', label: '회전 X', kind: 'deg' }, { path: '4.1', label: '회전 Y', kind: 'deg' }, { path: '4.2', label: '회전 Z', kind: 'deg' },
    { path: '5.fur', label: '털', kind: 'fur' },
  ],
  coneBT: [
    { path: '0.0', label: '밑면 X', kind: 'num', step: 0.005 }, { path: '0.1', label: '밑면 Y', kind: 'num', step: 0.005 }, { path: '0.2', label: '밑면 Z', kind: 'num', step: 0.005 },
    { path: '1.0', label: '꼭짓점 X', kind: 'num', step: 0.005 }, { path: '1.1', label: '꼭짓점 Y', kind: 'num', step: 0.005 }, { path: '1.2', label: '꼭짓점 Z', kind: 'num', step: 0.005 },
    { path: '2', label: '반지름', kind: 'num', step: 0.002, min: 0.002 },
    { path: '3', label: '색', kind: 'color' },
    { path: '4.fur', label: '털', kind: 'fur' },
  ],
  cyl: [
    { path: '0.0', label: '중심 X', kind: 'num', step: 0.005 }, { path: '0.1', label: '중심 Y', kind: 'num', step: 0.005 }, { path: '0.2', label: '중심 Z', kind: 'num', step: 0.005 },
    { path: '1', label: '윗면 반지름', kind: 'num', step: 0.002, min: 0.002 }, { path: '2', label: '높이', kind: 'num', step: 0.005, min: 0.005 },
    { path: '3', label: '색', kind: 'color' }, { path: '4.rBot', label: '아랫면 반지름', kind: 'num', step: 0.002, min: 0.002 },
    { path: '4.outline', label: '외곽선', kind: 'bool', default: true }, { path: '4.fur', label: '털', kind: 'fur' },
  ],
  slab: [
    { path: '0.0', label: '중심 X', kind: 'num', step: 0.005 }, { path: '0.1', label: '중심 Y', kind: 'num', step: 0.005 }, { path: '0.2', label: '중심 Z', kind: 'num', step: 0.005 },
    { path: '1.0', label: '크기 X', kind: 'num', step: 0.005, min: 0.005 }, { path: '1.1', label: '크기 Y', kind: 'num', step: 0.005, min: 0.005 }, { path: '1.2', label: '크기 Z', kind: 'num', step: 0.005, min: 0.005 },
    { path: '2', label: '색', kind: 'color' }, { path: '3.n', label: '각진 정도', kind: 'num', step: 0.1, min: 2, max: 8 },
    { path: '3.outline', label: '외곽선', kind: 'bool', default: true }, { path: '3.fur', label: '털', kind: 'fur' },
  ],
  arc: [
    { path: '0.0', label: '중심 X', kind: 'num', step: 0.005 }, { path: '0.1', label: '중심 Y', kind: 'num', step: 0.005 }, { path: '0.2', label: '중심 Z', kind: 'num', step: 0.005 },
    { path: '1', label: '반지름', kind: 'num', step: 0.002, min: 0.002 },
    { path: '2', label: '굵기(튜브)', kind: 'num', step: 0.001, min: 0.001 },
    { path: '3', label: '호 길이(라디안, 6.28=원)', kind: 'num', step: 0.05, min: 0.1, max: 6.29 },
    { path: '4', label: '색', kind: 'color' },
    { path: '5.rot.0', label: '회전 X', kind: 'deg' }, { path: '5.rot.1', label: '회전 Y', kind: 'deg' }, { path: '5.rot.2', label: '회전 Z', kind: 'deg' },
  ],
  face: [
    { path: '1', label: '좌우(yaw)', kind: 'num', step: 0.01 }, { path: '2', label: '위아래(pitch)', kind: 'num', step: 0.01 },
    { path: '3.0', label: '크기 X', kind: 'num', step: 0.002, min: 0.002 }, { path: '3.1', label: '크기 Y', kind: 'num', step: 0.002, min: 0.002 },
    { path: '4', label: '색', kind: 'color' },
    { path: '5.lift', label: '띄우기', kind: 'num', step: 0.002 }, { path: '5.spin', label: '기울기(spin)', kind: 'deg' },
  ],
  bump: [
    { path: '1', label: '좌우(yaw)', kind: 'num', step: 0.01 }, { path: '2', label: '위아래(pitch)', kind: 'num', step: 0.01 },
    { path: '3', label: '가로 반폭', kind: 'num', step: 0.002, min: 0.002 }, { path: '4', label: '세로 반폭', kind: 'num', step: 0.002, min: 0.002 },
    { path: '5', label: '솟는 높이', kind: 'num', step: 0.002, min: 0.002 }, { path: '6', label: '색', kind: 'color' },
  ],
  poly: [
    { path: '1', label: '좌우(yaw)', kind: 'num', step: 0.01 }, { path: '2', label: '위아래(pitch)', kind: 'num', step: 0.01 },
    { path: '3', label: '가로 반폭', kind: 'num', step: 0.002, min: 0.002 }, { path: '4', label: '세로 반폭', kind: 'num', step: 0.002, min: 0.002 },
    { path: '6', label: '색', kind: 'color' },
    { path: '7.lift', label: '띄우기', kind: 'num', step: 0.002 }, { path: '7.spin', label: '기울기(spin)', kind: 'deg' },
  ],
  arcOn: [
    { path: '0.0', label: '구 중심 X', kind: 'num', step: 0.005 }, { path: '0.1', label: '구 중심 Y', kind: 'num', step: 0.005 }, { path: '0.2', label: '구 중심 Z', kind: 'num', step: 0.005 },
    { path: '1', label: '구 반지름', kind: 'num', step: 0.002, min: 0.01 }, { path: '2', label: '굵기(튜브)', kind: 'num', step: 0.001, min: 0.001 },
    { path: '3.0', label: '시작 방향 X', kind: 'num', step: 0.02 }, { path: '3.1', label: '시작 방향 Y', kind: 'num', step: 0.02 }, { path: '3.2', label: '시작 방향 Z', kind: 'num', step: 0.02 },
    { path: '4.0', label: '끝 방향 X', kind: 'num', step: 0.02 }, { path: '4.1', label: '끝 방향 Y', kind: 'num', step: 0.02 }, { path: '4.2', label: '끝 방향 Z', kind: 'num', step: 0.02 },
    { path: '5', label: '색', kind: 'color' },
  ],
}

export function getAt(obj, path) {
  const parts = path.split('.')
  let o = obj
  for (const p of parts) { if (o == null) return undefined; o = o[/^\d+$/.test(p) ? Number(p) : p] }
  return o
}
export function setAt(obj, path, val) {
  const parts = path.split('.')
  let o = obj
  for (let i = 0; i < parts.length - 1; i++) {
    const k = /^\d+$/.test(parts[i]) ? Number(parts[i]) : parts[i]
    if (o[k] == null) o[k] = /^\d+$/.test(parts[i + 1]) ? [] : {}
    o = o[k]
  }
  const lastK = /^\d+$/.test(parts[parts.length - 1]) ? Number(parts[parts.length - 1]) : parts[parts.length - 1]
  o[lastK] = val
}
export function colorToHex(c) {
  if (typeof c === 'string') return c.startsWith('#') ? c : '#' + new THREE.Color(c).getHexString()
  return '#' + new THREE.Color(c).getHexString()
}
export function deepClone(a) {
  return JSON.parse(JSON.stringify(a, (k, v) => (v instanceof THREE.Vector3 ? [v.x, v.y, v.z] : v)))
}

// ---------- 편집값 합치기 ----------
// 저장된 편집값(JSON, 함수·THREE 객체는 사라진 상태)을 빌더가 넘긴 원래 인수 위에 덮어 쓴다.
// 그래야 tint 의 paint 함수(몸에 칠한 무늬)나 quat 같은 객체가 편집 한 번에 사라지지 않는다.
// 값이 null 이면 그 키를 지운다(털 '기본' 선택 등).
const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype
export function mergeOverride(orig, ov) {
  if (ov === undefined) return orig
  if (typeof orig === 'function') return orig
  if (Array.isArray(ov)) {
    if (!Array.isArray(orig)) return orig !== null && typeof orig === 'object' ? orig : ov // Quaternion 등은 JSON 으로 배열이 되지만 원본 객체를 유지
    const out = orig.slice()
    for (let i = 0; i < ov.length; i++) out[i] = mergeOverride(orig[i], ov[i])
    return out
  }
  if (isPlain(ov)) {
    if (!isPlain(orig)) return orig !== null && typeof orig === 'object' && !Array.isArray(orig) ? orig : ov // 클래스 객체(Quaternion 등)는 원본 유지
    const out = { ...orig }
    for (const k of Object.keys(ov)) {
      if (ov[k] === null) delete out[k]
      else out[k] = mergeOverride(orig[k], ov[k])
    }
    return out
  }
  return ov
}

// 부품 목록 모양 서명 — 코드가 바뀌어 부품 개수·순서가 달라지면 번호로 저장한 편집값이 엉뚱한 부품에 붙는다. 그걸 알아채는 용도
export function partsSignature(parts) {
  return `${parts.length}:${parts.map((p) => p.kind).join(',')}`
}

// ---------- 털(쉘 퍼) 설정 ----------
// furtune.html 과 같은 슬라이더. 부품별 털(있음/없음·길이 배율)과 별개로, 인형 전체 털의 길이·모량·모양을 정한다.
export const FUR_KEYS = [
  { sect: '길이·양', k: 'len', label: '털 길이', min: 0.01, max: 0.15, step: 0.002 },
  { k: 'existB', label: '모량 — 기본 밀도(옅은 곳도 남는 양)', min: 0, max: 1, step: 0.02 },
  { k: 'existW', label: '모량 — 뭉치 대비(빽빽함 차이)', min: 0, max: 1.2, step: 0.02 },
  { k: 'thick', label: '가닥 굵기', min: 0.2, max: 2.5, step: 0.02 },
  { k: 'shellCount', label: '겹 수(부드러움, 많을수록 무거움)', min: 4, max: 24, step: 1 },
  { sect: '가닥 모양', k: 'clumpFreq', label: '뭉치 크기(작을수록 큰 뭉치)', min: 0.05, max: 1, step: 0.01 },
  { k: 'stopMin', label: '가장 짧은 가닥 비율', min: 0.1, max: 1, step: 0.02 },
  { k: 'stopMax', label: '가장 긴 가닥 비율', min: 0.5, max: 1.6, step: 0.02 },
  { sect: '보들보들함', k: 'droop', label: '처짐(중력)', min: 0, max: 1.5, step: 0.02 },
  { k: 'curl', label: '휘어짐(흐트러짐)', min: 0, max: 1.5, step: 0.02 },
  { k: 'taper', label: '끝 가늘어짐', min: 0, max: 1, step: 0.02 },
  { k: 'root', label: '뿌리 어둡게(깊이감)', min: 0, max: 0.8, step: 0.02 },
  { sect: '빛·얼굴', k: 'rim', label: '가장자리 밝힘(림라이트)', min: 0, max: 1.5, step: 0.02 },
  { k: 'diffMin', label: '그림자 쪽 최소 밝기', min: 0, max: 1, step: 0.02 },
  { k: 'diffAmt', label: '빛 받는 쪽 밝기 증가', min: 0, max: 1, step: 0.02 },
  { k: 'tipBright', label: '털 끝 밝기', min: 0, max: 1, step: 0.02 },
  { k: 'faceMul', label: '눈·볼 제외 범위', min: 0.5, max: 4, step: 0.05 },
]
export const SHELL_DEFAULT = 20

// 인형 하나의 실제 적용 털 설정: 기본값 + 게임 코드의 FUR_OVERRIDES + 편집기에서 바꾼 값(changes)
// changes: { off?: boolean, ...tuneKeys }
export function effectiveFur(changes, base, tuneDefaults) {
  const baseObj = base && typeof base === 'object' ? base : {}
  const { off: changeOff, ...rest } = changes || {}
  const merged = { ...tuneDefaults, ...baseObj, ...rest }
  const shellCount = merged.shellCount ?? SHELL_DEFAULT
  const off = changeOff ?? base === false
  return { off, tune: merged, shellCount }
}

// 내보내기용 한 줄: 게임 코드 FUR_OVERRIDES 에 그대로 붙일 수 있는 형태 (기본값과 다른 키만)
export function furOverrideLiteral(id, eff, tuneDefaults) {
  if (eff.off) return `${id}: false,`
  const diff = {}
  for (const k of Object.keys(eff.tune)) {
    if (k === 'shellCount') { if (eff.tune[k] !== SHELL_DEFAULT) diff[k] = eff.tune[k]; continue }
    if (eff.tune[k] !== tuneDefaults[k]) diff[k] = Number(Number(eff.tune[k]).toFixed(4))
  }
  const body = Object.entries(diff).map(([k, v]) => `${k}: ${v}`).join(', ')
  return body ? `${id}: { ${body} },` : `${id}: {}, // 기본값`
}
