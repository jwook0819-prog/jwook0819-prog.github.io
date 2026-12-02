// 비밀 스테이지(포탈) 개방 조건: (8개국 × 20스테이지 모두 클리어) 또는 (후원·결제 트로피 4개 모두 획득) — 둘 중 하나면 열린다.
// 2026-11-20 사용자 정정: "클리어 + 결제"가 아니라 "클리어 or 결제". 클리어로도, 결제로도 열 수 있다.
// 읽기 전용 — 저장값을 바꾸지 않는다. (나라 진행 기록: storage.js progress[cid].stars)
import * as store from './storage.js?v=29'
import { isUnlimited } from './testMode.js?v=29'
import { getSupport } from './iap.js?v=29'

export function spaceGateProgress() {
  const s = store.get()
  const countries = store.COUNTRY_IDS.map((id) => {
    const stars = (s.progress && s.progress[id] && s.progress[id].stars) || []
    let cleared = 0
    for (let i = 0; i < store.STAGES_PER_COUNTRY; i++) if ((stars[i] || 0) > 0) cleared++
    return { id, cleared, total: store.STAGES_PER_COUNTRY }
  })
  const cleared = countries.reduce((a, c) => a + c.cleared, 0)
  const total = countries.reduce((a, c) => a + c.total, 0)
  // 테스트 모드에서만: 비밀의 섬 화면의 [테스트] 버튼으로 포탈을 강제로 열고 닫아 연출을 확인한다(출시 빌드에서는 isUnlimited() 가 항상 false)
  const forced = isUnlimited() && store.loadValue('gateTestOpen', false) === true
  const cleared160 = cleared >= total
  const trophies = getSupport().earned.every(Boolean)
  return { open: forced || cleared160 || trophies, cleared, total, countries, byClear: cleared160, byTrophy: trophies }
}

export const isSpaceGateOpen = () => spaceGateProgress().open
