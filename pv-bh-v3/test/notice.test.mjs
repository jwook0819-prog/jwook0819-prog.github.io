import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseNotices, pickNotice, kstToday, validDate } from '../src/notice.js'

const mk = (o) => ({ id: 'a', title: { ko: '제목', en: 'T' }, body: { ko: '본문', en: 'B' }, ...o })
const wrap = (...n) => ({ version: 1, notices: n })

test('정상 항목 정규화, 모르는 키 무시', () => {
  const r = parseNotices(wrap(mk({ from: '2026-11-01', until: '2026-12-01', zzz: 1 })))
  assert.equal(r.length, 1)
  assert.deepEqual(Object.keys(r[0]).sort(), ['body', 'from', 'id', 'title', 'until'])
})
test('잘못된 JSON·빈 목록·엉뚱한 형태', () => {
  assert.deepEqual(parseNotices('{oops'), [])
  assert.deepEqual(parseNotices(null), [])
  assert.deepEqual(parseNotices([]), [])
  assert.deepEqual(parseNotices({ notices: 'x' }), [])
  assert.deepEqual(parseNotices(wrap()), [])
  assert.equal(parseNotices(JSON.stringify(wrap(mk({})))).length, 1)
})
test('틀린 항목만 버린다', () => {
  const r = parseNotices(wrap(mk({ id: 'ok' }), mk({ id: 5 }), mk({ id: '' }), mk({ id: 'x'.repeat(41) }), mk({ id: 'notitle', title: {} }), null, 'str', mk({ id: 'ok2' })))
  assert.deepEqual(r.map((n) => n.id), ['ok', 'ok2'])
})
test('id 중복은 첫 항목만', () => {
  const r = parseNotices(wrap(mk({ id: 'd', title: { ko: '첫' } }), mk({ id: 'd', title: { ko: '둘' } })))
  assert.equal(r.length, 1)
  assert.equal(r[0].title.ko, '첫')
})
test('날짜 형식 오류 항목은 버림, 옵션이라 없으면 통과', () => {
  assert.ok(validDate('2026-02-28'))
  assert.ok(!validDate('2026-02-30'))
  assert.ok(!validDate('2026-2-3'))
  assert.ok(!validDate(20261101))
  const r = parseNotices(wrap(mk({ id: 'a', from: '2026/11/01' }), mk({ id: 'b', until: '2026-13-01' }), mk({ id: 'c' }), mk({ id: 'd', from: 5 })))
  assert.deepEqual(r.map((n) => n.id), ['c'])
})
test('길이 제한: 제목 40자, 본문 300자로 자름', () => {
  const r = parseNotices(wrap(mk({ title: { ko: '가'.repeat(60) }, body: { ko: '나'.repeat(400), en: 'e'.repeat(301) } })))
  assert.equal(Array.from(r[0].title.ko).length, 40)
  assert.equal(Array.from(r[0].body.ko).length, 300)
  assert.equal(r[0].body.en.length, 300)
  const emoji = parseNotices(wrap(mk({ body: { ko: '😀'.repeat(301) } })))
  assert.equal(Array.from(emoji[0].body.ko).length, 300)
})
test('목록은 최대 20건', () => {
  const many = Array.from({ length: 30 }, (_, i) => mk({ id: 'n' + i }))
  assert.equal(parseNotices(wrap(...many)).length, 20)
})

test('기간 경계: from·until 당일 포함', () => {
  const l = parseNotices(wrap(mk({ from: '2026-11-01', until: '2026-12-01' })))
  assert.equal(pickNotice(l, [], '2026-10-31', 'ko'), null)
  assert.equal(pickNotice(l, [], '2026-11-01', 'ko').id, 'a')
  assert.equal(pickNotice(l, [], '2026-12-01', 'ko').id, 'a')
  assert.equal(pickNotice(l, [], '2026-12-02', 'ko'), null)
})
test('기간 없는 공지는 항상 해당', () => {
  assert.equal(pickNotice(parseNotices(wrap(mk({}))), [], '2030-01-01', 'ko').id, 'a')
})
test('이미 본 공지는 제외하고 남은 것 중 가장 최근', () => {
  const l = parseNotices(wrap(mk({ id: 'old', from: '2026-10-01' }), mk({ id: 'new', from: '2026-11-01' }), mk({ id: 'mid', from: '2026-10-15' })))
  assert.equal(pickNotice(l, [], '2026-11-02', 'ko').id, 'new')
  assert.equal(pickNotice(l, ['new'], '2026-11-02', 'ko').id, 'mid')
  assert.equal(pickNotice(l, ['new', 'mid', 'old'], '2026-11-02', 'ko'), null)
})
test('from 이 같으면 목록 뒤쪽이 최근', () => {
  const l = parseNotices(wrap(mk({ id: 'p', from: '2026-11-01' }), mk({ id: 'q', from: '2026-11-01' })))
  assert.equal(pickNotice(l, [], '2026-11-01', 'ko').id, 'q')
})
test('언어: en 은 영어, 없는 언어는 ko 로 폴백', () => {
  const l = parseNotices(wrap(mk({ id: 'x' }), mk({ id: 'y', from: '2026-01-02', title: { ko: '한글만' }, body: { ko: '본문만' } })))
  assert.equal(pickNotice(l, [], '2026-05-01', 'en').title, '한글만')
  assert.equal(pickNotice(l, ['y'], '2026-05-01', 'en').title, 'T')
  assert.equal(pickNotice(l, ['y'], '2026-05-01', 'ko').title, '제목')
  assert.equal(pickNotice(l, ['y'], '2026-05-01', 'ja').body, '본문')
  const enOnly = parseNotices(wrap(mk({ title: { en: 'only' }, body: { en: 'b' } })))
  assert.equal(pickNotice(enOnly, [], '2026-05-01', 'ko').title, 'only')
})
test('잘못된 입력은 null', () => {
  assert.equal(pickNotice(null, [], '2026-05-01', 'ko'), null)
  assert.equal(pickNotice([], [], '2026-05-01', 'ko'), null)
  assert.equal(pickNotice(parseNotices(wrap(mk({}))), null, 'bad', 'ko'), null)
})
test('kstToday: UTC 15:00 이후는 한국 날짜가 다음 날', () => {
  assert.equal(kstToday(Date.UTC(2026, 10, 1, 14, 59)), '2026-11-01')
  assert.equal(kstToday(Date.UTC(2026, 10, 1, 15, 0)), '2026-11-02')
})
