// 붐힐마을 캐릭터 7종 기본 프록시 빌더 (동기 초기화·폴백·충돌 크기 정합용)
// 실제 플레이 화면에서는 boomhillGlb.js 가 공식 3D GLB 모델과 애니메이션을 비동기 로드하여 대체 렌더합니다.
import { makeParts } from './productVisual.js'

const buildChar = (bodyCol, headCol, accentCol) => () => {
  const p = makeParts()
  p.ell([0, 0.30, 0], [0.28, 0.28, 0.26], bodyCol) // 몸통
  p.ell([0, 0.80, 0], [0.32, 0.30, 0.30], headCol) // 머리
  p.ell([0, 0.96, 0.05], [0.26, 0.14, 0.24], accentCol) // 모자/장식
  const head = { c: [0, 0.80, 0], r: [0.32, 0.30, 0.30] }
  p.face(head, -0.25, 0.05, [0.045, 0.055, 0.02], '#1e293b')
  p.face(head, 0.25, 0.05, [0.045, 0.055, 0.02], '#1e293b')
  return p.build()
}

export const BUILDERS_BOOMHILL = {
  dao: buildChar('#388bff', '#ffe0c4', '#1d4ed8'),
  bazzi: buildChar('#ef4444', '#ffe0c4', '#b91c1c'),
  dizni: buildChar('#f472b6', '#ffe0c4', '#facc15'),
  marid: buildChar('#ec4899', '#ffe0c4', '#fb923c'),
  kephi: buildChar('#fb923c', '#ffe0c4', '#9a3412'),
  uni: buildChar('#fde047', '#ffe0c4', '#ffffff'),
  lodumani: buildChar('#1e293b', '#f5cba7', '#dc2626'),
}
