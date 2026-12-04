export const ADS_ENABLED = false // NEXON REPLAY: 인게임 광고 완전 차단
// 광고 설정 — 실제 광고 ID 교체는 이 파일 한 곳에서만 한다.
// 앱 ID·보상형·전면은 실제 AdMob ID(2026-10-20). 배너는 안 쓰는 구글 테스트 ID. IS_TESTING=true 인 동안은 실제 ID 로도 구글 테스트 광고만 나온다(수익 없음, 클릭 안전).
// 출시 전: AdMob 콘솔에서 앱·광고 단위를 만들고 아래 값을 실제 ID 로 바꾼 뒤 IS_TESTING 을 false 로 한다.
// 그리고 android/app/src/main/AndroidManifest.xml 의 APPLICATION_ID 메타데이터(앱 ID)도 같은 앱 ID 로 바꾼다.
// 개발/테스트 중에 실제 ID 로 자기 광고를 누르면 계정이 정지될 수 있으니 IS_TESTING 을 true 로 둔다.

export const IS_TESTING = false

const isIOS = () => typeof window !== 'undefined' && !!(window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'ios')

// 등록된 테스트 기기 목록 (종욱님 안드로이드폰 GAID 포함 — 무효 트래픽 방지 2중 안전망)
export const TEST_DEVICES = ['403cc581-5f3a-49a0-a2ed-c34737078adc']

// 광고 단위 ID. IS_TESTING=true 인 동안은 구글 공식 안드로이드 테스트 ID(항상 채워짐)를 쓰고,
// 출시(IS_TESTING=false)에서만 실제 ID 를 쓴다. 새 광고 단위는 앱 스토어 연결·승인 전에는 채워지지 않아 테스트 중 '광고를 불러오지 못했어요'가 났었다 (2026-10-24).
const REAL_IDS = {
  rewarded: 'ca-app-pub-2935589990735736/7739910636',
  interstitial: 'ca-app-pub-2935589990735736/7439518577',
}
const TEST_IDS = {
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
}
// iOS 광고 단위 (AdMob iOS 앱 단위, feature/ios-capacitor 에서 이식)
const REAL_IDS_IOS = {
  rewarded: 'ca-app-pub-2935589990735736/7287286354',
  interstitial: 'ca-app-pub-2935589990735736/8600368027',
}
// 진단용 스위치(2026-11-12 확인 완료: true 로 두면 iOS 에서 구글 테스트 광고가 정상 표시 = 코드·SDK 정상. 실제 단위는 AdMob 승인 대기로 오류 1). 출시 빌드는 반드시 false.
// 테스트 광고가 나오면 코드는 정상이고 AdMob 앱·광고 단위 승인 대기가 원인이다. 확인 즉시 false 로 되돌릴 것(true 로 출시하면 수익이 없다).
const IOS_FORCE_TEST_ADS = false
const TEST_IDS_IOS = {
  rewarded: 'ca-app-pub-3940256099942544/1712485313',
  interstitial: 'ca-app-pub-3940256099942544/4411468910',
}

export const AD_IDS = {
  appId: 'ca-app-pub-2935589990735736~6868672934', // 참고용 (실제 적용은 AndroidManifest.xml)
  get rewarded() {
    if (isIOS()) return IOS_FORCE_TEST_ADS || IS_TESTING ? TEST_IDS_IOS.rewarded : REAL_IDS_IOS.rewarded
    return IS_TESTING ? TEST_IDS.rewarded : REAL_IDS.rewarded
  },
  get interstitial() {
    if (isIOS()) return IOS_FORCE_TEST_ADS || IS_TESTING ? TEST_IDS_IOS.interstitial : REAL_IDS_IOS.interstitial
    return IS_TESTING ? TEST_IDS.interstitial : REAL_IDS.interstitial
  },
  banner: 'ca-app-pub-3940256099942544/6300978111', // 배너는 안 쓰는 테스트 ID (bannerEnabled=false)
}

// 광고 정책 (docs/MONETIZATION.md 3·4절)
export const AD_POLICY = {
  coinReward: 50, // 광고 1회 보상 코인 (2026-11-16 사용자 지시: 30→50로 인상) — 상점·코인 부족 시트 공통
  coinDailyCap: 10, // 코인 받기 광고 하루 상한 (상점 + 코인 부족 시트 합산, 광고정책서 v1 · 2026-10-19 사용자 결정 5→10)
  coinCooldownMs: 30 * 1000, // 상점 무료 코인 카드의 연속 시청 간격 (코인 부족 시트는 적용 안 함)
  totalDailyCap: 20, // 보상형 합계 하루 상한 (클리어 2배 광고 등 추가 시 공유)
  interEveryClears: 2, // 전면 광고: 스테이지 클리어 N번째마다 1번 (2·4·6…) — 2026-10-24 사용자 결정 (3→2)
  interDailyCap: 20, // 전면 광고 하루 상한 (안전망, 8→20). 별 5개 조건·120초 간격 조건은 2026-10-24 폐지
  interSkipAfterRewardMs: 0, // 보상형 직후 생략 없음 (2026-10-24 사용자 결정: 클리어 2번에 1번 정확히)
  bannerEnabled: false, // 배너는 기본 끔 (정책에 없음)
}
