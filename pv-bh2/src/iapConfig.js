// 인앱결제 상품 설정. 상품 ID·지급량·기본 표시 가격은 이 파일 한 곳에서만 정한다.
// Play 콘솔의 상품 ID 와 같아야 한다. 표시 가격은 스토어에서 받은 값이 있으면 그 값이 우선(iap.js getProducts).
// entitles = 구매하면 켜지는 권한(RevenueCat entitlement 이름과 같아야 함). requires = 이 권한을 이미 가진 사람만 살 수 있는 상품.
// 가격 근거(docs/COIN_POLICY.md 6장, 2026-10-19 개정): 광고 제거 ₩9,900(광고정책서 v1) + 출석 플러스 몫 ₩3,000 = 프리미엄 패스 ₩12,900.
//   광고 제거 구매자 업그레이드가 ₩3,000 이면 (9,900 + 3,000 = 12,900) 패스를 처음부터 산 사람과 총액이 같다.
//   표시 가격은 Play 콘솔 가격이 우선이므로 콘솔의 상품 가격도 같은 값으로 설정해야 한다.
// 국가 해금권 가격(2026-10-21 개정): 나라당 ₩2,900 균일(4개국 합 ₩11,600) 이었고, 2026-10-30 부터는 일본·프랑스·미국 ₩2,900 / 브라질·호주·뉴질랜드·캐나다 ₩3,900(아래 UNLOCK_PRICE). 묶음은 팔지 않는다 — 고정가 묶음은 일부 보유·진행으로 열린 사람에게 단품 합보다 비싸지는 역전이 생겨서다.
//   상세 근거 상점가격정책_검토_2026-10-21.md. 콘솔의 단품 7개도 아래 UNLOCK_PRICE 값으로 맞출 것.
export const ENT_REMOVE_ADS = 'remove_ads'
export const ENT_ATTEND_PLUS = 'attendance_plus'
// 국가 해금권 entitlement(나라별 1개, RevenueCat 이름 = 상품 id 와 같은 규칙). 한국은 처음부터 열려 있어 상품 없음.
// ★ 나라를 추가할 때는 아래 UNLOCK_COUNTRIES 와 ENT_UNLOCK 두 곳을 같이 고친다(한쪽만 고치면 그 나라 해금 상품은 만들어지지 않고 상점에서 건너뛴다).
//   새 나라는 나라별 단품으로만 판다. 옛 묶음(unlock_all)에 새 나라 권한을 붙이지 않는다(LEGACY_UNLOCK_ALL_ENTS 는 고정 목록).
export const UNLOCK_COUNTRIES = ['japan', 'france', 'usa', 'brazil', 'australia', 'newzealand', 'canada']
export const ENT_UNLOCK = { japan: 'unlock_japan', france: 'unlock_france', usa: 'unlock_usa', brazil: 'unlock_brazil', australia: 'unlock_australia', newzealand: 'unlock_newzealand', canada: 'unlock_canada' }
const SELLABLE_UNLOCK_COUNTRIES = UNLOCK_COUNTRIES.filter((c) => !!ENT_UNLOCK[c]) // 권한 이름이 빠진 나라는 상품을 만들지 않는다
export const UNLOCK_ENT_LIST = SELLABLE_UNLOCK_COUNTRIES.map((c) => ENT_UNLOCK[c])
// 판매 중지(2026-10-21 결정): 전체 해금권. 기존 구매자의 복원·구매 내역 이름용으로 상수·상품 정의를 보존한다(sellable:false → 상점에 안 보이고 buy() 거부).
// 권한 목록은 판매 당시 4개국으로 고정. RevenueCat 의 unlock_all 상품 → unlock_* 4개 권한 연결은 지우지 말 것(지우면 기존 구매자 권한이 회수된다).
export const UNLOCK_ALL_ID = 'unlock_all'
export const LEGACY_UNLOCK_ALL_ENTS = ['unlock_japan', 'unlock_france', 'unlock_usa', 'unlock_brazil']
// 스토어 제품 ID 가 앱 ID 와 다를 때만 여기에 적는다. Play 콘솔 제품 ID 는 소문자·숫자·밑줄·마침표만 가능(하이픈은 '구매 옵션 ID' 칸용)이라 현재는 비어 있음(2026-10-30 확인).
export const STORE_ID = {}
export const storeIdOf = (id) => STORE_ID[id] || id
export const UNLOCK_PRICE_EACH = 2900
// 2026-10-30 대표 결정: 브라질부터 +₩1,000 (브라질·호주·뉴질랜드·캐나다 ₩3,900). 일본·프랑스·미국은 ₩2,900 유지. 콘솔 가격도 같게 설정할 것.
export const UNLOCK_PRICE_HIGH = 3900
export const UNLOCK_PRICE = { japan: UNLOCK_PRICE_EACH, france: UNLOCK_PRICE_EACH, usa: UNLOCK_PRICE_EACH, brazil: UNLOCK_PRICE_HIGH, australia: UNLOCK_PRICE_HIGH, newzealand: UNLOCK_PRICE_HIGH, canada: UNLOCK_PRICE_HIGH }

export const IAP_PRODUCTS = [
  { id: 'coin_pack_s', type: 'consumable', coins: 300, price: 1200 },
  { id: 'coin_pack_m', type: 'consumable', coins: 1700, price: 5900 },
  { id: 'coin_pack_l', type: 'consumable', coins: 3800, price: 12000 },
  // 큰 팩(2026-11-06): 전설 집게 합계 131,000코인(docs/COIN_POLICY.md) 때문에 추가. 코인당 4.0→3.5→3.2→3.0→2.95→2.8원. 콘솔 가격도 같게. 상세 store/COIN_PACKS_콘솔등록목록.md
  { id: 'coin_pack_xl', type: 'consumable', coins: 9000, price: 27000 },
  { id: 'coin_pack_xxl', type: 'consumable', coins: 20000, price: 59000 },
  { id: 'coin_pack_max', type: 'consumable', coins: 50000, price: 140000 },
  { id: 'remove_ads', type: 'non-consumable', price: 9900, entitles: [ENT_REMOVE_ADS] },
  { id: 'premium_pass', type: 'non-consumable', price: 12900, entitles: [ENT_REMOVE_ADS, ENT_ATTEND_PLUS] },
  ...SELLABLE_UNLOCK_COUNTRIES.map((c) => ({ id: ENT_UNLOCK[c], type: 'non-consumable', price: UNLOCK_PRICE[c] ?? UNLOCK_PRICE_EACH, entitles: [ENT_UNLOCK[c]] })),
  { id: UNLOCK_ALL_ID, type: 'non-consumable', price: 11900, entitles: LEGACY_UNLOCK_ALL_ENTS, sellable: false }, // 판매 중지·기존 구매자 복원용
  { id: 'attendance_plus_owner', type: 'non-consumable', price: 3000, entitles: [ENT_ATTEND_PLUS], requires: ENT_REMOVE_ADS },
]

// 개발자 후원: 게임 안 혜택 없는 소모성 상품(여러 번 가능). 스토어 제품 ID 는 support_1000 형태
export const SUPPORT_AMOUNTS = [1000, 5000, 10000, 100000]
// 트로피: 구매·후원 합산 금액(원)이 이 값에 도달하면 하나씩 받는다(후원자의 섬)
export const TROPHY_TIERS = [1000, 5000, 10000, 100000]
export const SUPPORT_PRODUCTS = SUPPORT_AMOUNTS.map((n) => ({ id: 'support_' + n, type: 'support', price: n }))
IAP_PRODUCTS.push(...SUPPORT_PRODUCTS)

// 한 번에 이 금액 이상 결제하는 코인 팩은 구매 확인 팝업에 한 번 더 주의 문구(shopBigBuyNote)를 붙인다(shop.js ask 에서 사용)
export const BIG_PACK_PRICE = 50000
export const NOCOIN_PACK_IDS = ['coin_pack_s', 'coin_pack_m', 'coin_pack_l'] // 코인 부족 팝업에는 작은 3종만 보여 준다(큰 팩은 상점에서)

export const REMOVE_ADS_ID = 'remove_ads'
export const PREMIUM_PASS_ID = 'premium_pass'
export const ATTEND_PLUS_OWNER_ID = 'attendance_plus_owner'