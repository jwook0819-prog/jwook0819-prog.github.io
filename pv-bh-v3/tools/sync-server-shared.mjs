// 클라이언트(src)의 규칙·스테이지 데이터를 서버(server/functions/shared)로 복사·생성한다.
// 서버는 배포 때 functions 폴더만 올라가므로 src 를 직접 import 할 수 없다. src 의 규칙을 바꾼 뒤에는 이 스크립트를 다시 실행한다.
//   실행: game 폴더에서  node tools/sync-server-shared.mjs
//   (선택) node tools/sync-server-shared.mjs <src 폴더> <shared 출력 폴더>  — 다른 위치의 복사본으로 돌릴 때
// 만드는 파일 (server/functions/shared/ — 직접 고치지 말 것):
//   rules.js      src/rules.js 그대로 (판 가격·별 계산·보상 수치)
//   constants.js  COIN_START(config.js)·REFILL_*(economy.js)·AD(adConfig.js 광고 보상·일일 상한)·IAP(iapConfig.js 상품)·나라 목록·나라 보상(world.js) — 소스 텍스트에서 읽는다(화면 코드를 import 하지 않기 위해)
//   stages.js     5개 나라 × 10스테이지의 서버용 데이터: 퀘스트·par·가격·clearReward·배치 상품 개수(counts)
// 스테이지 파일(src/stages/*.js)은 rules.js·layout.js 만 import 하는 순수 파일이라 그대로 불러와 데이터만 뽑는다.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = process.argv[2] ? resolve(process.argv[2]) : join(root, 'src')
const out = process.argv[3] ? resolve(process.argv[3]) : join(root, 'server', 'functions', 'shared')
mkdirSync(out, { recursive: true })

const HEADER = '// 자동 생성 파일 — game/tools/sync-server-shared.mjs 가 만든다. 직접 고치지 말 것.\n'
const read = (p) => readFileSync(join(src, p), 'utf8')
const fail = (m) => {
  throw new Error('sync-server-shared: ' + m)
}
const num = (text, name) => {
  const m = text.match(new RegExp(`export const ${name}\\s*=\\s*(-?\\d+(?:\\.\\d+)?)`))
  if (!m) fail(`${name} 를 찾지 못함`)
  return Number(m[1])
}

// 1) rules.js 그대로 복사 (아무것도 import 하지 않는 순수 파일이어야 한다)
const rulesText = read('rules.js')
if (/^\s*import\s/m.test(rulesText)) fail('rules.js 가 import 를 쓴다 — 서버 복사 불가')
writeFileSync(join(out, 'rules.js'), HEADER + rulesText)
const rules = await import(pathToFileURL(join(out, 'rules.js')).href)

// 2) 상수 (소스 텍스트에서 읽기)
const COIN_START = num(read('config.js'), 'COIN_START')
const eco = read('economy.js')
const REFILL_PER_HOUR = num(eco, 'REFILL_PER_HOUR')
const REFILL_CAP = num(eco, 'REFILL_CAP')

const worldText = read('world.js')
const countries = []
for (const line of worldText.split('\n')) {
  const m = line.match(/\{\s*id:\s*'(\w+)'.*available:\s*(true|false).*clearReward:\s*rw\((\d+)\),\s*setReward:\s*rw\((\d+)\)/)
  const sm = line.match(/\bstars:\s*(\d+)/)
  if (m) countries.push({ id: m[1], available: m[2] === 'true', clearReward: rules.rw(Number(m[3])), setReward: rules.rw(Number(m[4])), stars: sm ? Number(sm[1]) : 0 })
}
if (countries.length < 5) fail(`world.js 에서 나라 ${countries.length}개만 읽음`)
const storageIds = read('storage.js').match(/COUNTRY_IDS = \[([^\]]*)\]/)
if (!storageIds || storageIds[1].replace(/['\s]/g, '') !== countries.map((c) => c.id).join(',')) fail('storage.js COUNTRY_IDS 와 world.js 나라 순서가 다름')

// 광고 보상·상한(adConfig.js)과 결제 상품(iapConfig.js): 둘 다 아무것도 import 하지 않는 순수 파일이라 그대로 불러온다
const adMod = await import(pathToFileURL(join(src, 'adConfig.js')).href)
const iapMod = await import(pathToFileURL(join(src, 'iapConfig.js')).href)
const AP = adMod.AD_POLICY
for (const k of ['coinReward', 'coinDailyCap', 'totalDailyCap']) if (!Number.isInteger(AP[k]) || AP[k] <= 0) fail(`AD_POLICY.${k} 가 양의 정수가 아님`)
const IAP = iapMod.IAP_PRODUCTS.map((p) => {
  if (!['consumable', 'non-consumable'].includes(p.type)) fail(`IAP ${p.id} 종류 ${p.type} 미지원`)
  if (p.type === 'consumable' && !(Number.isInteger(p.coins) && p.coins > 0)) fail(`IAP ${p.id} coins 이상`)
  return { id: p.id, type: p.type, coins: p.type === 'consumable' ? p.coins : 0 }
})

const constants = {
  COIN_START,
  AD: { coinReward: AP.coinReward, coinDailyCap: AP.coinDailyCap, totalDailyCap: AP.totalDailyCap },
  IAP,
  REMOVE_ADS_ID: iapMod.REMOVE_ADS_ID,
  REFILL_PER_HOUR,
  REFILL_CAP,
  STAGES_PER_COUNTRY: rules.MAX_STAGES, // 저장 칸 수 상한. 실제 스테이지 수는 나라별 데이터 길이
  PRICE_NORMAL: rules.PRICE_NORMAL,
  PRICE_BOSS: rules.PRICE_BOSS,
  STAR_REWARD: rules.STAR_REWARD,
  COUNTRIES: countries,
}
// (constants.js 는 스테이지 데이터를 읽은 뒤 3) 끝에서 쓴다: 나라별 별 최대치가 스테이지 수에서 나온다)

// 3) 스테이지 데이터
// 나라 id → 스테이지 파일·내보내기 이름은 규칙으로 정한다 (새 나라를 더해도 이 줄을 고칠 필요 없음): stages/<id>.js 의 STAGES_<ID>
const FILES = Object.fromEntries(countries.map((c) => [c.id, [`stages/${c.id}.js`, `STAGES_${c.id.toUpperCase()}`]]))
const stages = {}
for (const c of countries) {
  const [file, exp] = FILES[c.id] || fail(`${c.id} 스테이지 파일 정의 없음`)
  const mod = await import(pathToFileURL(join(src, file)).href)
  const list = mod[exp]
  if (!Array.isArray(list) || list.length < 1 || list.length > constants.STAGES_PER_COUNTRY) fail(`${c.id} 스테이지 수가 이상함 (1~${constants.STAGES_PER_COUNTRY})`)
  stages[c.id] = list.map((s, k) => {
    if (s.no !== k + 1) fail(`${c.id} ${k + 1}번 no 불일치`)
    if (s.goals || !s.quest || !['collect', 'count'].includes(s.quest.type)) fail(`${s.id} 퀘스트 종류 ${s.quest.type} 는 서버 미지원 (collect/count 만)`)
    const counts = {}
    for (const L of s.layout) counts[L.id] = (counts[L.id] || 0) + 1
    if (s.quest.type === 'collect' && !(counts[s.quest.product] >= s.quest.count)) fail(`${s.id} 목표 상품이 배치에 모자람`)
    return {
      no: s.no,
      id: s.id,
      boss: !!s.boss,
      special: !!s.special,
      price: rules.stagePrice(s),
      par: rules.stagePar(s),
      clearReward: s.clearReward,
      quest: { ...s.quest },
      counts, // 배치된 상품 { id: 개수 } — 획득 상한 검증용
    }
  })
}
for (const c of countries) c.stars = stages[c.id].length * 3 // 별 최대치 = 스테이지 수 × 3 (world.js 와 같은 규칙)
writeFileSync(join(out, 'constants.js'), HEADER + 'export default ' + JSON.stringify(constants, null, 2) + '\n')
writeFileSync(join(out, 'stages.js'), HEADER + 'export default ' + JSON.stringify(stages, null, 2) + '\n')

// 4) 퀘스트·업적·도감 규칙 (quests.js): 정의 값은 src/questdata.js(순수 파일)를 그대로 불러오고, 나라별 상품·등급·조각은 소스 텍스트에서 읽는다
const qd = await import(pathToFileURL(join(src, 'questdata.js')).href)
const collText = read('collection.js')
const itemsBlock = collText.match(/COUNTRY_ITEMS\s*=\s*\{([\s\S]*?)\n\}/)
if (!itemsBlock) fail('collection.js COUNTRY_ITEMS 를 찾지 못함')
const COUNTRY_ITEMS = {}
for (const c of countries) {
  const m = itemsBlock[1].match(new RegExp(`\\b${c.id}:\\s*(\\[[^\\]]*\\]|[A-Z_]+)`))
  if (!m) fail(`COUNTRY_ITEMS.${c.id} 를 찾지 못함`)
  if (m[1].startsWith('[')) COUNTRY_ITEMS[c.id] = [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1])
  else {
    const jp = read('products_japan.js').match(new RegExp(`export const ${m[1]}\\s*=\\s*\\[([^\\]]*)\\]`))
    if (!jp) fail(`${m[1]} 를 products_japan.js 에서 찾지 못함`)
    COUNTRY_ITEMS[c.id] = [...jp[1].matchAll(/'(\w+)'/g)].map((x) => x[1])
  }
  if (COUNTRY_ITEMS[c.id].length !== 6) fail(`${c.id} 도감 상품이 6종이 아님`)
}
const productTexts = readdirSync(src).filter((f) => /^products(_\w+)?\.js$/.test(f)).sort().map(read).join('\n') // src 의 products*.js 전부 (새 나라 상품 파일 자동 포함)
const PRODUCT_GRADE = {}
for (const id of Object.values(COUNTRY_ITEMS).flat()) {
  const m = productTexts.match(new RegExp(`\\bid:\\s*'${id}'[\\s\\S]{0,400}?\\bgrade:\\s*(\\d)`))
  if (!m) fail(`상품 ${id} 의 등급을 찾지 못함`)
  PRODUCT_GRADE[id] = Number(m[1])
}
const shardsM = collText.match(/SHARDS_BY_GRADE\s*=\s*\{([^}]*)\}/)
if (!shardsM) fail('SHARDS_BY_GRADE 를 찾지 못함')
const SHARDS_BY_GRADE = Object.fromEntries([...shardsM[1].matchAll(/(\d+)\s*:\s*(\d+)/g)].map((x) => [x[1], Number(x[2])]))
// 업적 단계가 달성 가능한가 (열린 나라 기준, quests.js reachable 과 같은 규칙)
const OPEN = countries.filter((c) => c.available)
const reachable = (key, target) => {
  if (key === 'dolls') return true
  if (key === 'stages') return target <= OPEN.reduce((a, c) => a + stages[c.id].length, 0)
  if (key === 'dex') return target <= OPEN.reduce((a, c) => a + COUNTRY_ITEMS[c.id].length, 0)
  if (key === 'stars') return target <= OPEN.reduce((a, c) => a + c.stars, 0)
  if (key === 'countries') return target <= OPEN.length
  return false
}
const ACHIEVEMENTS = qd.ACHIEVEMENT_RAW.map((a) => ({ key: a.key, tiers: a.tiers.map((x) => ({ ...x, enabled: reachable(a.key, x.target) })) }))
for (const d of Object.values(qd.DAILY_DEFS)) if (!['drop', 'dolls', 'grade1', 'grade2', 'grade3', 'kinds', 'grab2', 'clear', 'clearNoCont'].includes(d.kind)) fail(`일일 퀘스트 종류 ${d.kind} 는 서버 미지원`)
const questsOut = { DAILY_DEFS: qd.DAILY_DEFS, DAILY_BONUS: qd.DAILY_BONUS, DAILY_BY_WEEKDAY: qd.DAILY_BY_WEEKDAY, ACHIEVEMENTS, COUNTRY_ITEMS, PRODUCT_GRADE, SHARDS_BY_GRADE }
writeFileSync(join(out, 'quests.js'), HEADER + 'export default ' + JSON.stringify(questsOut, null, 2) + '\n')

const total = Object.values(stages).reduce((a, l) => a + l.length, 0)
console.log(`OK: rules.js + constants.js + stages.js (${countries.length}개 나라, ${total}개 스테이지) → ${out}`)
