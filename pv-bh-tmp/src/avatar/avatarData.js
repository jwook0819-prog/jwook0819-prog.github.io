// 캐릭터 꾸미기 데이터 (순수 데이터, import 없음). 기획서: docs/planning/PLAN_character_costume_2026-11.md §2·§3·§4·§6
//  - 아이템 id 는 한 번 정하면 바꾸거나 다시 쓰지 않는다(§6-3). 판매 중지는 retired: true.
//  - enabled: false = 3D 모델이 아직 없는 자리표시(구매 불가). 디자이너가 모델을 붙이면 true 로 바꾼다.
//  - 등급(grade)은 집게와 같은 이름(common 일반 · uncommon 고급 · rare 희귀 · epic 영웅 · legend 전설). 분류(cat)와는 별개이고 가격 순서에 맞춘 매핑은 GRADE_OF_CAT 한 곳.

export const SLOTS = ['hat', 'top', 'bottom', 'shoes', 'acc']
export const REQUIRED_SLOTS = [] // 빈칸이 될 수 없는 칸. 지금은 없음: 모든 칸이 비어 있어도 되고 자유롭게 벗고 입는다(처음엔 기본 속옷 차림 몸). 호환용으로 이름만 남김
export const GRADES = ['common', 'uncommon', 'rare', 'epic', 'legend']
export const GRADE_NAME = {
  common: { ko: '일반', en: 'Common' },
  uncommon: { ko: '고급', en: 'Uncommon' },
  rare: { ko: '희귀', en: 'Rare' },
  epic: { ko: '영웅', en: 'Epic' },
  legend: { ko: '전설', en: 'Legendary' },
}
export const CATS = ['free', 'basic', 'doll', 'fancy', 'rare', 'kr', 'jp', 'fr', 'us', 'br', 'au', 'nz', 'ca']
export const COUNTRY_CATS = ['kr', 'jp', 'fr', 'us', 'br', 'au', 'nz', 'ca']
// 분류 → 등급 (결정: 가격 순서대로 일반 < 고급(나라·인형) < 희귀(화려) < 영웅(최고급 '희귀' 분류). 바꾸려면 여기만)
export const GRADE_OF_CAT = { free: 'common', basic: 'common', doll: 'uncommon', fancy: 'rare', rare: 'epic', kr: 'uncommon', jp: 'uncommon', fr: 'uncommon', us: 'uncommon', br: 'uncommon', au: 'uncommon', nz: 'uncommon', ca: 'uncommon' }

// ---- 외형 선택지 ----
export const SKIN_IDS = ['skin_1', 'skin_2', 'skin_3', 'skin_4', 'skin_5', 'skin_6'] // 저장값 skin 은 0~5 (화면 표시 1~6)
export const SKIN_DEFAULT = 2
export const SKIN_COLORS = ['#FBE5D6', '#F4D0B5', '#E6B48E', '#C98F66', '#A06C47', '#6F4732']
export const HAIR_IDS = {
  m: ['hair_m1', 'hair_m2', 'hair_m3', 'hair_m4'],
  f: ['hair_f1', 'hair_f2', 'hair_f3', 'hair_f4'],
}
export const HAIR_NAMES = {
  hair_m1: { ko: '짧은 머리', en: 'Short Crop' }, hair_m2: { ko: '앞머리 덮은 머리', en: 'Bowl Fringe' }, hair_m3: { ko: '곱슬 머리', en: 'Curly' }, hair_m4: { ko: '뾰족 머리', en: 'Spiky Top' },
  hair_f1: { ko: '단발', en: 'Bob' }, hair_f2: { ko: '양갈래', en: 'Twin Tails' }, hair_f3: { ko: '긴 생머리', en: 'Long Straight' }, hair_f4: { ko: '똥머리', en: 'Top Bun' },
}
// 머리색 5색(기본 진한 갈색 + 무료 4색, 기획서 v0.2 7번). 저장값 hairColor = 이 id
export const HAIR_COLORS = [
  { id: 'hc_brown', color: '#4A3226', name: { ko: '진한 갈색', en: 'Dark Brown' } },
  { id: 'hc_black', color: '#26222B', name: { ko: '검정', en: 'Black' } },
  { id: 'hc_chestnut', color: '#8A4E2B', name: { ko: '밤색', en: 'Chestnut' } },
  { id: 'hc_blonde', color: '#E3B85C', name: { ko: '금발', en: 'Blonde' } },
  { id: 'hc_pink', color: '#E87AA8', name: { ko: '분홍', en: 'Pink' } },
]
export const HAIR_COLOR_IDS = HAIR_COLORS.map((c) => c.id)
export const HAIR_COLOR_DEFAULT = 'hc_brown'
export const BODIES = ['m', 'f']
export const NAME_DEFAULT = { ko: '여행자', en: 'Traveler' }

// ---- 아이템 카탈로그 (1차 30개) ----
// covers = 가리는 것(§7-2), attach = 붙는 곳, since = 처음 나온 버전
const it = (id, cat, price, ko, en, covers = [], attach = '', enabled = true) => {
  const slot = id.slice(0, id.indexOf('_'))
  const o = { id, slot, cat, grade: GRADE_OF_CAT[cat], price, name: { ko, en }, covers, attach, free: price === 0, enabled, retired: false, since: 1 }
  if (COUNTRY_CATS.includes(cat)) o.country = cat
  return o
}

export const CATALOG = [
  // 기본 무료 세트 5 (§3-2). 선물·착용 기록은 3D 와 상관없이 돼야 하므로 enabled
  it('hat_free_cap', 'free', 0, '파란 야구모자', 'Blue Cap', ['hairCrown'], '', true),
  it('top_free_tee', 'free', 0, '하얀 별 티셔츠', 'Star Tee', [], '', true),
  it('bottom_free_jeans', 'free', 0, '청바지', 'Blue Jeans', [], '', true),
  it('shoes_free_sneakers', 'free', 0, '하얀 운동화', 'White Sneakers', [], '', true),
  it('acc_free_backpack', 'free', 0, '작은 노란 가방', 'Little Backpack', [], 'back', true),
  // 일반 8
  it('hat_basic_beanie', 'basic', 2000, '노란 털모자', 'Yellow Beanie', ['hairCrown', 'hairFringeTop']),
  it('hat_basic_straw', 'basic', 2500, '밀짚모자', 'Straw Hat', ['hairCrown']),
  it('top_basic_hoodie', 'basic', 3000, '줄무늬 후드티', 'Striped Hoodie', ['bottomTop']),
  it('top_basic_sweat', 'basic', 2500, '하트 맨투맨', 'Heart Sweatshirt'),
  it('bottom_basic_shorts', 'basic', 2000, '체크 반바지', 'Plaid Shorts'),
  it('bottom_basic_skirt', 'basic', 2500, '주름치마', 'Pleated Skirt'),
  it('shoes_basic_boots', 'basic', 2500, '빨간 장화', 'Red Rain Boots', ['legLow']),
  it('acc_basic_glasses', 'basic', 2000, '동그란 안경', 'Round Glasses', [], 'face'),
  // 나라 테마 8 (각 나라 1개, 5,000)
  it('top_kr_jeogori', 'kr', 5000, '색동 한복 저고리', 'Saekdong Hanbok Jeogori'),
  it('top_jp_yukata', 'jp', 5000, '유카타', 'Yukata', ['bottom']),
  it('hat_fr_beret', 'fr', 5000, '프랑스 베레모', 'French Beret', ['hairCrown']),
  it('hat_us_cowboy', 'us', 5000, '카우보이 모자', 'Cowboy Hat', ['hairCrown']),
  it('top_br_jersey', 'br', 5000, '노랑 축구 유니폼', 'Yellow Football Jersey'),
  it('hat_au_bush', 'au', 5000, '호주 부시 모자', 'Aussie Bush Hat', ['hairCrown']),
  it('hat_nz_wool', 'nz', 5000, '양털 비니', 'Wool Beanie', ['hairCrown', 'hairFringeTop']),
  it('top_ca_plaid', 'ca', 5000, '빨간 체크 셔츠', 'Red Plaid Shirt'),
  // 인형 테마 2
  it('hat_doll_mongle', 'doll', 5000, '몽글곰 귀 모자', 'Mongle Bear Hat', ['hairCrown']),
  it('acc_doll_mongle_bag', 'doll', 5000, '몽글곰 인형 가방', 'Mongle Bear Bag', [], 'back'),
  // 화려 4
  it('hat_fancy_wizard', 'fancy', 10000, '무지개 마법사 모자', 'Rainbow Wizard Hat', ['hairCrown']),
  it('top_fancy_dino', 'fancy', 12000, '공룡 점퍼', 'Dino Jumper', ['bottomTop']),
  it('shoes_fancy_cat', 'fancy', 8000, '고양이 슬리퍼', 'Kitty Slippers'),
  it('acc_fancy_wings', 'fancy', 12000, '요정 날개', 'Fairy Wings', [], 'back'),
  // 희귀 3
  it('hat_rare_crown', 'rare', 30000, '반짝 별 왕관', 'Twinkle Star Crown'),
  it('top_rare_cape', 'rare', 40000, '별빛 망토 재킷', 'Starlight Cape Jacket'),
  it('shoes_rare_cloud', 'rare', 30000, '구름 운동화', 'Cloud Sneakers'),
]

export const CATALOG_BY_ID = Object.fromEntries(CATALOG.map((x) => [x.id, x]))
export const itemOf = (id) => (typeof id === 'string' && Object.prototype.hasOwnProperty.call(CATALOG_BY_ID, id) ? CATALOG_BY_ID[id] : null)
export const itemsOfSlot = (slot) => CATALOG.filter((x) => x.slot === slot)

// 기본 무료 세트 (슬롯 → id)
export const STARTER_SET = { hat: 'hat_free_cap', top: 'top_free_tee', bottom: 'bottom_free_jeans', shoes: 'shoes_free_sneakers', acc: 'acc_free_backpack' }
export const STARTER_IDS = SLOTS.map((sl) => STARTER_SET[sl])
