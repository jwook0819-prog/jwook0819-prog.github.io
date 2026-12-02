// 홈 대신 마을을 첫 화면으로 쓴다(집 안에서 시작 → 문으로 나가면 마을). 2026-11-21: 정식 홈으로 승격.
// 비교용: 주소에 ?oldhome 이 있으면 옛 홈(테스트 빌드 한정 — 출시 빌드에서는 ({ DEV: false, MODE: 'production' }).MODE 분기로 이 조건이 번들에서 빠진다).

export function villageHomeOn() {
  try {
    if (({ DEV: false, MODE: 'production' }).MODE === 'testmode' && new URLSearchParams(location.search).has('oldhome')) return false
  } catch {}
  return true
}
