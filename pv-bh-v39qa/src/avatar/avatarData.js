// 캐릭터 꾸미기 데이터 (순수 데이터, import 없음). 기획서: docs/planning/PLAN_character_costume_2026-11.md §2·§3·§4·§6
//  - 아이템 id 는 한 번 정하면 바꾸거나 다시 쓰지 않는다(§6-3). 판매 중지는 retired: true.
//  - enabled: false = 3D 모델이 아직 없는 자리표시(구매 불가). 디자이너가 모델을 붙이면 true 로 바꾼다.
//  - 등급(grade)은 집게와 같은 이름(common 일반 · uncommon 고급 · rare 희귀 · epic 영웅 · legend 전설). 분류(cat)와는 별개이고 가격 순서에 맞춘 매핑은 GRADE_OF_CAT 한 곳.

export const SLOTS = ['hat', 'top', 'bottom', 'shoes', 'acc']
// 2026-12-03: 유저 캐릭터가 넥슨 공식 3D GLB 몸으로 바뀌어, 체형이 맞지 않는 의류(상의·하의·신발)는 캐릭터에 입히지 않는다.
//  모자·머리장식·안경·가방 같은 부착형 소품만 보여 준다(가진 아이템은 그대로 보관).
export const WEARABLE_SLOTS = ['hat', 'acc']
export const REQUIRED_SLOTS = [] // 빈칸이 될 수 없는 칸. 지금은 없음: 모든 칸이 비어 있어도 되고 자유롭게 벗고 입는다(처음엔 기본 속옷 차림 몸). 호환용으로 이름만 남김
export const GRADES = ['common', 'uncommon', 'rare', 'epic', 'legend']
export const GRADE_NAME = {
  common: { ko: '일반', en: 'Common' },
  uncommon: { ko: '고급', en: 'Uncommon' },
  rare: { ko: '희귀', en: 'Rare' },
  epic: { ko: '영웅', en: 'Epic' },
  legend: { ko: '전설', en: 'Legendary' },
}
export const CATS = ['free', 'event', 'fun', 'basic', 'doll', 'fancy', 'rare', 'bh', 'kr', 'jp', 'fr', 'us', 'br', 'au', 'nz', 'ca']
export const COUNTRY_CATS = ['kr', 'jp', 'fr', 'us', 'br', 'au', 'nz', 'ca']
// 분류 → 등급 (결정: 가격 순서대로 일반 < 고급(나라·인형) < 희귀(화려) < 영웅(최고급 '희귀' 분류). 바꾸려면 여기만)
export const GRADE_OF_CAT = { free: 'common', event: 'rare', fun: 'uncommon', basic: 'common', doll: 'uncommon', fancy: 'rare', rare: 'epic', bh: 'rare', kr: 'uncommon', jp: 'uncommon', fr: 'uncommon', us: 'uncommon', br: 'uncommon', au: 'uncommon', nz: 'uncommon', ca: 'uncommon' }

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
  // 2026-12 붐힐마을 캐릭터 후드 색
  { id: 'hc_blue', color: '#2F7BFF', name: { ko: '크아 블루', en: 'Crazy Blue' } },
  { id: 'hc_red', color: '#FF4D5E', name: { ko: '크아 레드', en: 'Crazy Red' } },
  { id: 'hc_mint', color: '#39E0C0', name: { ko: '민트', en: 'Mint' } },
  { id: 'hc_sky', color: '#8FD8FF', name: { ko: '하늘', en: 'Sky' } },
  { id: 'hc_yellow', color: '#FFD23F', name: { ko: '노랑', en: 'Yellow' } },
  { id: 'hc_purple', color: '#9B6BFF', name: { ko: '보라', en: 'Purple' } },
]

// ---------- 붐힐마을 캐릭터 (2026-12) ----------
// 넥슨 붐힐마을 캐릭터 스타일의 기본 모습: 색색 후드를 쓴 몸 + 같은 색 점프수트.
// look 이 있으면 머리 대신 후드를 쓰고, 몸 색(bodyColor)·후드 색(hairColor)·피부색(skin)을 따로 바꿀 수 있다.
export const BODY_COLORS = [
  { id: 'suit_blue', color: '#2F7BFF', name: { ko: '크아 블루', en: 'Crazy Blue' } },
  { id: 'suit_red', color: '#FF4D5E', name: { ko: '크아 레드', en: 'Crazy Red' } },
  { id: 'suit_yellow', color: '#FFC93C', name: { ko: '노랑', en: 'Yellow' } },
  { id: 'suit_pink', color: '#FF7EB6', name: { ko: '분홍', en: 'Pink' } },
  { id: 'suit_mint', color: '#3AD9B8', name: { ko: '민트', en: 'Mint' } },
  { id: 'suit_navy', color: '#2B3F8F', name: { ko: '네이비', en: 'Navy' } },
  { id: 'suit_purple', color: '#9B6BFF', name: { ko: '보라', en: 'Purple' } },
  { id: 'suit_white', color: '#F5F9FF', name: { ko: '하양', en: 'White' } },
]
export const BODY_COLOR_IDS = BODY_COLORS.map((c) => c.id)
export const BODY_COLOR_DEFAULT = 'suit_blue'

// price: 0 = 처음부터 무료(다오·배찌). 0보다 크면 코인으로 잠금 해제하는 캐릭터(상점·캐릭터 페이지·만들기 화면에서 연다).
// 캐릭터 id 는 저장(look)과 그림(avatarBody HOOD_BUILD)의 열쇠라 한 번 정하면 바꾸지 않는다.
export const BOOMHILL_CHARS = [
  { id: 'dao', name: { ko: '다오', en: 'Dao' }, hood: 'hc_blue', suit: 'suit_blue', skin: 1, price: 0, tag: { ko: '파란 헬멧의 리더', en: 'Blue helmet leader' } },
  { id: 'bazzi', name: { ko: '배찌', en: 'Bazzi' }, hood: 'hc_red', suit: 'suit_red', skin: 1, price: 0, tag: { ko: '빨간 후드의 장난꾸러기', en: 'Red hood trickster' } },
  { id: 'dizni', name: { ko: '디지니', en: 'Dizni' }, hood: 'hc_yellow', suit: 'suit_yellow', skin: 1, price: 1200, tag: { ko: '노란 꽃밭 친구', en: 'Yellow flower friend' } },
  { id: 'marid', name: { ko: '마리드', en: 'Marid' }, hood: 'hc_pink', suit: 'suit_pink', skin: 1, price: 1600, tag: { ko: '리본 가게 주인', en: 'Ribbon shop keeper' } },
  { id: 'kephi', name: { ko: '케피', en: 'Kephi' }, hood: 'hc_yellow', suit: 'suit_yellow', skin: 2, price: 2000, tag: { ko: '간식 창고 지킴이', en: 'Snack depot keeper' } },
  { id: 'uni', name: { ko: '우니', en: 'Uni' }, hood: 'hc_sky', suit: 'suit_mint', skin: 1, price: 2600, tag: { ko: '아기 장난감 친구', en: 'Baby toy friend' } },
]
export const FREE_CHAR_IDS = BOOMHILL_CHARS.filter((c) => c.price === 0).map((c) => c.id)
export const charPrice = (id) => (charOf(id) ? charOf(id).price : 0)
export const isFreeChar = (id) => charPrice(id) === 0
export const BOOMHILL_LOOK_IDS = BOOMHILL_CHARS.map((c) => c.id)
export const charOf = (id) => BOOMHILL_CHARS.find((c) => c.id === id) || null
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
  it('hat_basic_beanie', 'basic', 1000, '노란 털모자', 'Yellow Beanie', ['hairCrown', 'hairFringeTop']),
  it('hat_basic_straw', 'basic', 1250, '밀짚모자', 'Straw Hat', ['hairCrown']),
  it('top_basic_hoodie', 'basic', 1500, '줄무늬 후드티', 'Striped Hoodie', ['bottomTop']),
  it('top_basic_sweat', 'basic', 1250, '하트 맨투맨', 'Heart Sweatshirt'),
  it('bottom_basic_shorts', 'basic', 1000, '체크 반바지', 'Plaid Shorts'),
  it('bottom_basic_skirt', 'basic', 1250, '주름치마', 'Pleated Skirt'),
  it('shoes_basic_boots', 'basic', 1250, '빨간 장화', 'Red Rain Boots', ['legLow']),
  it('acc_basic_glasses', 'basic', 1000, '동그란 안경', 'Round Glasses', [], 'face'),
  // 붐힐마을 테마 7 (2026-12: 세계지도가 붐힐마을만 남아 나라 아이템 대신 넣는다)
  it('hat_bh_daohelmet', 'bh', 2800, '다오 헬멧', 'Dao Helmet', ['hairCrown'], '', true),
  it('hat_bh_bazzihood', 'bh', 2800, '배찌 후드', 'Bazzi Hood', ['hairCrown'], '', true),
  it('hat_bh_balloon', 'bh', 2400, '물풍선 머리핀', 'Water Balloon Clip', ['hairCrown'], '', true),
  it('top_bh_arcade', 'bh', 3200, '붐힐 아케이드 점퍼', 'Boomhill Arcade Jacket', ['bottomTop'], '', true),
  it('acc_bh_lucci', 'bh', 2600, '루찌 코인 목걸이', 'Lucci Coin Necklace', [], '', true),
  it('acc_bh_blockbag', 'bh', 3000, '크아 블록 가방', 'Crazy Block Backpack', [], 'back', true),
  it('acc_bh_balloonbunch', 'bh', 3400, '물풍선 다발', 'Balloon Bunch', [], 'back', true),
  // 다른 세계(나라) 테마 8 — 2026-12 세계지도가 붐힐마을로 바뀌어 판매를 접는다(가진 사람은 그대로 입을 수 있다)
  { ...it('top_kr_jeogori', 'kr', 2500, '색동 한복 저고리', 'Saekdong Hanbok Jeogori'), retired: true },
  { ...it('top_jp_yukata', 'jp', 2500, '유카타', 'Yukata', ['bottom']), retired: true },
  { ...it('hat_fr_beret', 'fr', 2500, '프랑스 베레모', 'French Beret', ['hairCrown']), retired: true },
  { ...it('hat_us_cowboy', 'us', 2500, '카우보이 모자', 'Cowboy Hat', ['hairCrown']), retired: true },
  { ...it('top_br_jersey', 'br', 2500, '노랑 축구 유니폼', 'Yellow Football Jersey'), retired: true },
  { ...it('hat_au_bush', 'au', 2500, '호주 부시 모자', 'Aussie Bush Hat', ['hairCrown']), retired: true },
  { ...it('hat_nz_wool', 'nz', 2500, '양털 비니', 'Wool Beanie', ['hairCrown', 'hairFringeTop']), retired: true },
  { ...it('top_ca_plaid', 'ca', 2500, '빨간 체크 셔츠', 'Red Plaid Shirt'), retired: true },
  // 인형 테마 2
  it('hat_doll_mongle', 'doll', 2500, '몽글곰 귀 모자', 'Mongle Bear Hat', ['hairCrown']),
  it('acc_doll_mongle_bag', 'doll', 2500, '몽글곰 인형 가방', 'Mongle Bear Bag', [], 'back'),
  // 화려 4
  it('hat_fancy_wizard', 'fancy', 5000, '무지개 마법사 모자', 'Rainbow Wizard Hat', ['hairCrown']),
  it('top_fancy_dino', 'fancy', 6000, '공룡 점퍼', 'Dino Jumper', ['bottomTop']),
  it('shoes_fancy_cat', 'fancy', 4000, '고양이 슬리퍼', 'Kitty Slippers'),
  it('acc_fancy_wings', 'fancy', 6000, '요정 날개', 'Fairy Wings', [], 'back'),
  // 희귀 3
  it('hat_rare_crown', 'rare', 15000, '반짝 별 왕관', 'Twinkle Star Crown'),
  it('top_rare_cape', 'rare', 20000, '별빛 망토 재킷', 'Starlight Cape Jacket'),
  it('shoes_rare_cloud', 'rare', 15000, '구름 운동화', 'Cloud Sneakers'),
  // 웃기고 귀여운 '웃음' 50 (모자·상의·하의·신발·악세서리 각 10). 기획서: docs/planning/PLAN_fun_costumes_2026-11.md
  it('hat_fun_onigiri', 'fun', 1500, '삼각김밥 모자', 'Rice Ball Hat', []),
  it('hat_fun_chicken', 'fun', 2500, '치킨 버킷 모자', 'Fried Chicken Bucket', []),
  it('hat_fun_watermelon', 'fun', 1500, '수박 모자', 'Watermelon Hat', []),
  it('hat_fun_egg', 'fun', 1500, '계란후라이 모자', 'Fried Egg Hat', []),
  it('hat_fun_pizza', 'fun', 2500, '피자 모자', 'Pizza Hat', []),
  it('hat_fun_propeller', 'fun', 4000, '프로펠러 모자', 'Propeller Cap', []),
  it('hat_fun_unicorn', 'fun', 4000, '유니콘 모자', 'Unicorn Hat', []),
  it('hat_fun_shark', 'fun', 2500, '상어 지느러미 모자', 'Shark Fin Hat', []),
  it('hat_fun_frog', 'fun', 2500, '개구리 눈 모자', 'Frog Eyes Hat', []),
  it('hat_fun_duck', 'fun', 4000, '오리 인형 모자', 'Rubber Duck Hat', []),
  it('top_fun_frog', 'fun', 2500, '개구리 후드', 'Frog Hoodie', ['bottomTop']),
  it('top_fun_penguin', 'fun', 2500, '펭귄 턱시도', 'Penguin Tuxedo'),
  it('top_fun_watermelon', 'fun', 1500, '수박 티셔츠', 'Watermelon Tee'),
  it('top_fun_burger', 'fun', 4000, '햄버거 의상', 'Burger Costume'),
  it('top_fun_bee', 'fun', 1500, '꿀벌 점퍼', 'Bumblebee Jumper'),
  it('top_fun_cow', 'fun', 1500, '젖소 무늬 티', 'Cow Print Tee'),
  it('top_fun_box', 'fun', 4000, '종이상자 로봇', 'Cardboard Robot'),
  it('top_fun_armor', 'fun', 4000, '장난감 기사 갑옷', 'Toy Knight Armor'),
  it('top_fun_rainbow', 'fun', 1500, '무지개 스웨터', 'Rainbow Sweater'),
  it('top_fun_duckcoat', 'fun', 2500, '노란 오리 우비', 'Yellow Duck Raincoat', ['bottomTop']),
  it('bottom_fun_tutu', 'fun', 2500, '발레 튜튜', 'Ballet Tutu'),
  it('bottom_fun_tube', 'fun', 2500, '오리 튜브 바지', 'Duck Float Ring'),
  it('bottom_fun_hero', 'fun', 1500, '슈퍼히어로 팬티', 'Superhero Trunks'),
  it('bottom_fun_aloha', 'fun', 1500, '하와이 꽃 반바지', 'Aloha Shorts'),
  it('bottom_fun_grass', 'fun', 2500, '풀잎 치마', 'Grass Skirt'),
  it('bottom_fun_tiger', 'fun', 1500, '호랑이 줄무늬 바지', 'Tiger Stripe Pants'),
  it('bottom_fun_clown', 'fun', 2500, '광대 풍선 바지', 'Clown Balloon Pants'),
  it('bottom_fun_disco', 'fun', 2500, '디스코 반짝 바지', 'Disco Sparkle Pants'),
  it('bottom_fun_pajama', 'fun', 1500, '사탕 줄무늬 잠옷 바지', 'Candy Stripe Pajamas'),
  it('bottom_fun_pirate', 'fun', 1500, '해적 바지', 'Pirate Pants'),
  it('shoes_fun_flippers', 'fun', 1500, '오리발', 'Flippers'),
  it('shoes_fun_bunny', 'fun', 2500, '토끼 슬리퍼', 'Bunny Slippers'),
  it('shoes_fun_bear', 'fun', 2500, '곰발 슬리퍼', 'Bear Paw Slippers'),
  it('shoes_fun_rocket', 'fun', 4000, '불꽃 로켓 부츠', 'Rocket Boots'),
  it('shoes_fun_roller', 'fun', 2500, '롤러스케이트', 'Roller Skates'),
  it('shoes_fun_wings', 'fun', 4000, '날개 신발', 'Winged Shoes'),
  it('shoes_fun_frog', 'fun', 2500, '개구리 장화', 'Frog Boots', ['legLow']),
  it('shoes_fun_clown', 'fun', 2500, '광대 왕신발', 'Giant Clown Shoes'),
  it('shoes_fun_chickfoot', 'fun', 2500, '병아리 얼굴 신발', 'Baby Chick Shoes'),
  it('shoes_fun_donut', 'fun', 1500, '도넛 슬리퍼', 'Donut Slippers'),
  it('acc_fun_mustache', 'fun', 1500, '콧수염 안경', 'Funny Mustache Glasses', [], 'face'),
  it('acc_fun_nose', 'fun', 1500, '광대 빨간 코', 'Clown Nose', [], 'face'),
  it('acc_fun_heartshade', 'fun', 1500, '하트 선글라스', 'Heart Sunglasses', [], 'face'),
  it('acc_fun_snorkel', 'fun', 2500, '스노클 마스크', 'Snorkel Mask', [], 'face'),
  it('acc_fun_shell', 'fun', 2500, '거북 등껍질', 'Turtle Shell', [], 'back'),
  it('acc_fun_dino', 'fun', 4000, '공룡 꼬리와 등지느러미', 'Dino Tail & Spikes', [], 'back'),
  it('acc_fun_tail', 'fun', 1500, '귀여운 악마 꼬리', 'Little Devil Tail', [], 'back'),
  it('acc_fun_balloons', 'fun', 4000, '풍선 다발', 'Balloon Bunch', [], 'back'),
  it('acc_fun_scallion', 'fun', 2500, '거대 대파', 'Giant Scallion', [], 'back'),
  it('acc_fun_chick', 'fun', 2500, '어깨 위 병아리', 'Shoulder Chick', [], 'back'),
  // 이벤트 선물(우편함으로만 받는다): 판매하지 않고(상점·시착 목록에 안 보임) 미보유면 hidden. 크리스마스 2026
  { ...it('hat_event_santa', 'event', 0, '산타 모자', 'Santa Hat', ['hairCrown'], '', true), event: true },
  { ...it('top_event_santa', 'event', 0, '산타 옷', 'Santa Coat', [], '', true), event: true },
  { ...it('bottom_event_santa', 'event', 0, '산타 바지', 'Santa Pants', [], '', true), event: true },
]

// v35: 구형 월드투어 인형 아이템은 상점에서 숨긴다(가지고 있으면 그대로 착용 가능)
for (const id of ['hat_doll_mongle', 'acc_doll_mongle_bag', 'hat_doll_rabbit', 'hat_doll_magpie']) {
  const o = CATALOG.find((x) => x.id === id)
  if (o) o.retired = true
}

export const CATALOG_BY_ID = Object.fromEntries(CATALOG.map((x) => [x.id, x]))
export const itemOf = (id) => (typeof id === 'string' && Object.prototype.hasOwnProperty.call(CATALOG_BY_ID, id) ? CATALOG_BY_ID[id] : null)
export const itemsOfSlot = (slot) => CATALOG.filter((x) => x.slot === slot)

// 기본 무료 세트 (슬롯 → id)
export const STARTER_SET = { hat: 'hat_free_cap', top: 'top_free_tee', bottom: 'bottom_free_jeans', shoes: 'shoes_free_sneakers', acc: 'acc_free_backpack' }
export const STARTER_IDS = SLOTS.map((sl) => STARTER_SET[sl])
