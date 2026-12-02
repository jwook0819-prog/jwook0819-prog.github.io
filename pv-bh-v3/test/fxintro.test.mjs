// 나라 기믹 안내 틀(fxIntro.js) 시험 (node:test): 카드 1회성 · 특별 규칙 줄 · 저장 병합(fxIntroSeen) · 5개국 업적 단계 데이터
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { installViteEnv } from './_envhook.mjs'
installViteEnv()

const { GIMMICK, INTRO, NEXT_COUNTRIES, nextCountry, gimmickOf, ruleLine, shouldShowIntro, withSeen, introCard } = await import('../src/fxIntro.js')
const { ACHIEVEMENT_RAW, ACHIEVEMENT_NEW_COUNTRIES } = await import('../src/questdata.js')

const every = (lang) => (n) => (lang === 'ko' ? `${n}초마다` : `every ${n}s`)
const padStage = { countryId: 'australia', fx: { type: 'pad', period: 2.4, lift: 1.3, pads: [] } }
const calmStage = { countryId: 'australia' }
const brazilStage = { countryId: 'brazil', rhythm: { period: 1.8, strength: 0.4, dir: 'exit' } }

test('특별 규칙 줄: 호주는 기획서 문구 그대로, 주기는 stage.fx.period 에서 자동', () => {
  assert.equal(ruleLine(padStage, 'ko', every('ko')).text, '깡충 패드 · 2.4초마다')
  assert.equal(ruleLine(padStage, 'en', every('en')).text, 'Hop pads · every 2.4s')
  assert.equal(ruleLine({ ...padStage, fx: { ...padStage.fx, period: 3.0 } }, 'ko', every('ko')).text, '깡충 패드 · 3초마다') // 3.0 → 3
  assert.equal(ruleLine(calmStage, 'ko', every('ko')), null) // 쉼 스테이지는 줄 없음
})
test('브라질: rhythm 스테이지에만 줄(안 B), 물리 데이터는 읽기만', () => {
  const r = ruleLine(brazilStage, 'ko', every('ko'))
  assert.equal(r.text, '리듬 바닥 · 1.8초마다')
  assert.equal(r.country, 'brazil')
  assert.equal(brazilStage.rhythm.strength, 0.4)
  assert.equal(ruleLine({ countryId: 'brazil' }, 'ko', every('ko')), null)
})
test('기믹 판별: 알 수 없는 type 은 없음, period 없는 기믹은 이름만', () => {
  assert.equal(gimmickOf({ fx: { type: 'nope', period: 2 } }), null)
  GIMMICK.__t = { icon: '*', name: { ko: '상시', en: 'Always' } }
  assert.equal(ruleLine({ countryId: 'x', fx: { type: '__t' } }, 'ko', every('ko')).text, '상시')
  delete GIMMICK.__t
})
test('첫 등장 카드: 나라당 1회(본 나라는 다시 안 뜬다), 쉼 스테이지에서는 안 뜬다', () => {
  assert.equal(shouldShowIntro([], 'australia', padStage), true)
  assert.equal(shouldShowIntro(undefined, 'australia', padStage), true)
  assert.equal(shouldShowIntro(['australia'], 'australia', padStage), false)
  assert.equal(shouldShowIntro([], 'australia', calmStage), false)
  assert.equal(shouldShowIntro([], 'brazil', brazilStage), false) // 브라질은 자동 카드 없음(줄을 눌러서만)
  assert.equal(shouldShowIntro([], 'korea', padStage), false) // 카드 데이터 없는 나라
})
test('withSeen: 중복 없이 추가, 원본 불변', () => {
  const a = ['brazil']
  assert.deepEqual(withSeen(a, 'australia'), ['brazil', 'australia'])
  assert.deepEqual(withSeen(['australia'], 'australia'), ['australia'])
  assert.deepEqual(withSeen(undefined, 'australia'), ['australia'])
  assert.deepEqual(a, ['brazil'])
})
test('카드 문구: 호주 ko/en, 모든 카드에 한/영 모두 있음', () => {
  assert.equal(introCard('australia', 'ko').title, '깡충 패드!')
  assert.match(introCard('australia', 'en').body, /^Plushies on a pad hop toward the arrow/)
  assert.equal(introCard('nowhere', 'ko'), null)
  for (const [c, it] of Object.entries(INTRO)) {
    assert.ok(GIMMICK[it.gimmick], c)
    for (const k of ['title', 'body']) assert.ok(it[k].ko && it[k].en, `${c}.${k}`)
  }
  for (const g of Object.values(GIMMICK)) assert.ok(g.name.ko && g.name.en)
})
test('다음 나라 예고: 열린 나라는 건너뛰고 첫 미개방 나라', () => {
  assert.equal(nextCountry(['korea', 'australia']).id, 'newzealand')
  assert.equal(nextCountry(['newzealand']).id, 'canada')
  assert.equal(nextCountry(NEXT_COUNTRIES.map((c) => c.id)), null)
})

test('저장 병합: 옛 저장(fxIntroSeen 없음)은 []로 채워지고 버전 그대로, 쓰레기 값은 정리', async () => {
  const mem = new Map()
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) }
  const S = await import('../src/storage.js')
  const fresh = JSON.parse(JSON.stringify(S.get())) // 새 저장 (load 가 본 저장 칸에 써 둔다)
  assert.deepEqual(fresh.fxIntroSeen, [])
  const key = [...mem.keys()].find((k) => !k.endsWith('_bak') && JSON.parse(mem.get(k)).version === fresh.version)
  assert.ok(key)
  const load2 = async (obj, n) => {
    mem.set(key, JSON.stringify(obj))
    return (await import('../src/storage.js?case=' + n)).get() // 모듈을 새로 불러 저장을 다시 읽는다
  }
  const old = { ...fresh }
  delete old.fxIntroSeen
  const a = await load2(old, 1)
  assert.deepEqual(a.fxIntroSeen, [])
  assert.equal(a.version, fresh.version) // 저장 버전 변경 없음
  assert.equal(a.coins, fresh.coins) // 다른 값은 그대로
  const b = await load2({ ...fresh, fxIntroSeen: ['australia', 'australia', 7, null, 'brazil'] }, 2)
  assert.deepEqual(b.fxIntroSeen, ['australia', 'brazil'])
  const c = await load2({ ...fresh, fxIntroSeen: 'oops' }, 3) // 종류가 다르면 기본값 []
  assert.deepEqual(c.fxIntroSeen, [])
})
test('업적: 5개국분 단계가 뒤에 붙고(기존 단계 불변), 나라당 보상 합 300', () => {
  const get = (k) => ACHIEVEMENT_RAW.find((a) => a.key === k).tiers
  assert.equal(ACHIEVEMENT_NEW_COUNTRIES.length, 5)
  assert.deepEqual(get('stages').map((x) => x.target).slice(5), [100, 120, 140, 160, 180, 200])
  assert.deepEqual(get('stars').map((x) => x.target).slice(5), [300, 360, 420, 480, 540, 600])
  assert.deepEqual(get('dex').map((x) => x.target).slice(3), [30, 36, 42, 48, 54, 60])
  assert.deepEqual(get('countries').map((x) => x.target), [1, 3, 5, 6, 7, 8, 9, 10])
  assert.equal(get('drops').length, 5) // 나라와 무관한 분류는 그대로
  const per = (k) => get(k).slice(-5).map((x) => x.reward)
  for (let i = 0; i < 5; i++) assert.equal(per('stages')[i] + per('stars')[i] + per('dex')[i] + per('countries')[i], 300)
})
test('뉴질랜드 산들바람: 줄 문구·카드 문구·1회성 (fx.type wind)', () => {
  const windStage = { countryId: 'newzealand', fx: { type: 'wind', period: 6, gust: 1.2, dir: 135, strength: 0.35 } }
  assert.equal(gimmickOf(windStage).type, 'wind')
  assert.equal(ruleLine(windStage, 'ko', every('ko')).text, '산들바람 · 6초마다')
  assert.equal(ruleLine(windStage, 'en', every('en')).text, 'Breezy wind · every 6s')
  assert.equal(introCard('newzealand', 'ko').title, '산들바람!')
  assert.match(introCard('newzealand', 'en').body, /^When the windsock puffs up/)
  assert.equal(shouldShowIntro([], 'newzealand', windStage), true)
  assert.equal(shouldShowIntro(['newzealand'], 'newzealand', windStage), false)
  assert.equal(shouldShowIntro([], 'newzealand', { countryId: 'newzealand' }), false) // 쉼 스테이지(1·2·4·8번)는 기믹 없음
})
test('캐나다 얼음 바닥: 주기 없는 기믹 줄 문구·카드 문구·1회성 (fx.type ice)', () => {
  const iceStage = { countryId: 'canada', fx: { type: 'ice', zones: [{ x: -1, z: 0, w: 2, d: 2, friction: 0.12 }] } }
  assert.equal(gimmickOf(iceStage).type, 'ice')
  assert.equal(gimmickOf(iceStage).period, null)
  assert.equal(ruleLine(iceStage, 'ko', every('ko')).text, '얼음 바닥 · 미끄러워요')
  assert.equal(ruleLine(iceStage, 'en', every('en')).text, 'Ice floor · slippery')
  assert.equal(introCard('canada', 'ko').title, '꽁꽁 언 얼음!')
  assert.match(introCard('canada', 'en').body, /^Plushies slide a long way on the shiny ice/)
  assert.equal(shouldShowIntro([], 'canada', iceStage), true)
  assert.equal(shouldShowIntro(['canada'], 'canada', iceStage), false)
  assert.equal(shouldShowIntro([], 'canada', { countryId: 'canada' }), false) // 쉼 스테이지(1·2·4·8번)는 기믹 없음
  assert.equal(ruleLine({ countryId: 'newzealand', fx: { type: 'wind', period: 6, gust: 1, dir: 0, strength: 0.3 } }, 'ko', every('ko')).text, '산들바람 · 6초마다') // 기존 줄 그대로
})
// 2026-11-16 사용자 지시: "각 행성에서 어떤 기믹이 있는지 지구처럼 설명해서 보여줘" — 우주 4행성도 나라와 같은 틀(fxIntro.js)로
test('우주 4행성: 각자 전용 필드(floatFx 등)로 기믹 판별 + 나라와 같은 모양의 안내 카드·줄·1회성', () => {
  const planets = [
    ['space_moon', 'floatFx', 'float', 4.2],
    ['space_mars', 'buryFx', 'burial', 9],
    ['space_jupiter', 'stormFx', 'storm', 5],
    ['space_saturn', 'debrisFx', 'debris', 2.6],
  ]
  for (const [cid, field, type, period] of planets) {
    const stage = { countryId: cid, [field]: { period } }
    assert.equal(gimmickOf(stage).type, type, cid)
    assert.equal(gimmickOf(stage).period, period, cid)
    assert.equal(ruleLine(stage, 'ko', every('ko')).text, `${GIMMICK[type].name.ko} · ${period}초마다`, cid)
    assert.equal(ruleLine(stage, 'en', every('en')).text, `${GIMMICK[type].name.en} · every ${period}s`, cid)
    const card = introCard(cid, 'ko')
    assert.ok(card.title && card.body, cid)
    assert.equal(INTRO[cid].auto, true, cid) // 나라의 호주처럼 첫 입장에 자동으로 뜬다
    assert.equal(shouldShowIntro([], cid, stage), true, cid)
    assert.equal(shouldShowIntro([cid], cid, stage), false, cid) // 1회성
  }
  // gimmickOf 가 기존 fx/rhythm 보다 먼저 체크돼도 서로 안 겹친다(우주 스테이지엔 fx/rhythm 필드가 없음)
  assert.equal(gimmickOf({}), null)
})
