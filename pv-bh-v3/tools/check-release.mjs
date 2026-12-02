// 출시 전 자동 검사: 출시 빌드(dist)에 들어가면 안 되는 문자열이 없는지, 출시 설정이 남아 있지 않은지 본다.
//
// 사용법 (game 폴더에서, 출시용 빌드 `npm run build` 를 마친 뒤):
//   node tools/check-release.mjs                 -> dist 폴더 검사 (기본: 출시 게이트 항목은 '경고'만 출력)
//   node tools/check-release.mjs dist-foo        -> 다른 폴더 검사
//   node tools/check-release.mjs --release       -> 엄격 모드: 출시 게이트 항목도 '실패'로 처리 (환경변수 CHECK_RELEASE=1 도 같음)
//   npm run check-release / npm run check-release:strict  (package.json 스크립트)
// 종료 코드: 실패가 하나라도 있으면 1, 없으면 0 (경고는 종료 코드에 영향 없음). 폴더가 없으면 2.
// 주의: 테스트 빌드(dist-test)는 testBadge 등이 있는 게 정상이라 이 검사를 돌리면 안 된다.
//
// 검사 항목
//  [항상 실패 — 기존 검사]
//  1) 테스트 전용 코드: testBadge, omg_save_test, tunePanel
//  2) 비밀 키: RevenueCat 비밀 키 패턴(sk_ + 영숫자 20자 이상), 개인 키 헤더(-----BEGIN ... PRIVATE KEY-----)
//  3) 옛 결제 플러그인 잔재: CdvPurchase (cordova-plugin-purchase)
//  4) RevenueCat 공개 SDK 키가 들어갔는지(goog_...) — 실패는 아니고 정보로만 알려 준다
//  [출시 게이트 — 기본은 경고, --release 에서는 실패] (2026-10-20 추가)
//  5) src/adConfig.js 의 IS_TESTING = true
//  6) src/supportConfig.js 의 TERMS_URL / REFUND_URL / PRIVACY_URL 이 빈 값
//  7) src/supportConfig.js 에 허용 목록(ALLOWED_GMAIL: 대표가 확인한 사업용 주소 njstudio0603@gmail.com) 밖의 gmail.com 주소가 남아 있음 (SUPPORT_EMAIL · 회사 정보 email 포함, 옛 개인 주소 포함)
//  8) src/supportConfig.js 의 COMPANY_INFO(회사 정보) 7칸(상호·대표자·사업자등록번호·통신판매업 신고번호·주소·전화·이메일) 중 하나라도 비어 있음
//  9) 서버(Firebase) 모드 흔적: dist 에 Firebase API 키 패턴(AIza...), game/.env* 에 VITE_FB_API_KEY·VITE_FB_PROJECT_ID 의 값(비어 있지 않음)이 있음.
//     (dist 의 VITE_FB_ · identitytoolkit 문자열은 서버 코드가 번들에 들어 있기만 해도 나오므로 '경고'로만 알린다 — SERVER_ON 은 위 값들로 판정)
// 10) dist 에 소스맵(.map 파일 또는 sourceMappingURL)
// 11) 금지어: 당첨, 잭팟, 확률 UP, UFO
// 12) android/app/src/main/AndroidManifest.xml 에 allowBackup="true" · usesCleartextTraffic="true" · debuggable="true"
// 13) 오픈소스 라이선스 확인 미완료: src/licenses.js 에 verified:false 항목이 있음 (dist 글자가 아니라 소스를 읽어 검사. 전부 true 면 통과)
//  [언제나 경고만]
// 14) 구글 테스트 광고 ID(3940256099942544)가 AD_IDS 에 있으나 bannerEnabled 가 false → 경고만 (배너를 켜면 실패)
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const strict = args.includes('--release') || args.includes('--strict') || process.env.CHECK_RELEASE === '1'
const dir = resolve(root, args.find((a) => !a.startsWith('--')) || 'dist')
if (!existsSync(dir)) {
  console.error('폴더가 없어요: ' + dir + '\n먼저 npm run build 를 실행하세요.')
  process.exit(2)
}

const BAD = [
  { name: '테스트 배지 코드(testBadge)', re: /testBadge/ },
  { name: '테스트 저장 키(omg_save_test)', re: /omg_save_test/ },
  // app.css 에 패널을 숨기는 선택자(#tunePanel)가 있어 CSS 는 제외하고 코드(JS)만 본다
  { name: '흔들림 조절 패널(tunePanel)', re: /tunePanel/, skipCss: true },
  { name: 'RevenueCat 비밀 키 패턴(sk_...)', re: /\bsk_[A-Za-z0-9]{20,}/ },
  { name: '개인 키(PRIVATE KEY)', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: '옛 결제 플러그인 잔재(CdvPurchase)', re: /CdvPurchase/ },
]
const INFO = [{ name: 'RevenueCat 공개 SDK 키(goog_...)', re: /\bgoog_[A-Za-z0-9]{16,}/ }]
// 출시 게이트(dist 내용 기준): 엄격 모드에서만 실패
const GATE_DIST = [
  { name: 'Firebase API 키 패턴(AIza...) — 서버 모드로 빌드된 듯', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: '소스맵 연결(sourceMappingURL)', re: /sourceMappingURL=/ },
  { name: '금지어 "당첨"', re: /당첨/ },
  { name: '금지어 "잭팟"', re: /잭팟/ },
  { name: '금지어 "확률 UP"', re: /확률\s*UP/i },
  { name: '금지어 "UFO"', re: /\bUFO\b/ },
]
const TEXT = /\.(js|mjs|css|html|json|map|txt|svg|webmanifest)$/i

function* walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n)
    if (statSync(p).isDirectory()) yield* walk(p)
    else yield p
  }
}

const fails = [] // 항상 실패
const gates = [] // 출시 게이트: 엄격 모드면 실패, 아니면 경고
const warns = [] // 언제나 경고
const infos = new Set()

// ---------- A) 빌드 결과(dist) 검사 ----------
let files = 0
let sawIdentity = false
let sawVitePrefix = false
for (const f of walk(dir)) {
  const rel = f.slice(dir.length + 1)
  if (/\.map$/i.test(f)) gates.push(`소스맵 파일  ←  ${rel}`)
  if (!TEXT.test(f)) continue
  files++
  const s = readFileSync(f, 'utf8')
  for (const b of BAD) if (!(b.skipCss && /\.css$/i.test(f)) && b.re.test(s)) fails.push(`${b.name}  ←  ${rel}`)
  for (const i of INFO) if (i.re.test(s)) infos.add(i.name)
  if (/\.map$/i.test(f)) continue // 소스맵은 위에서 이미 걸렀고, 내용(원본 소스)은 문자열 검사 대상이 아니다
  for (const g of GATE_DIST) if (g.re.test(s)) gates.push(`${g.name}  ←  ${rel}`)
  if (/identitytoolkit/.test(s)) sawIdentity = true
  if (/VITE_FB_/.test(s)) sawVitePrefix = true
}
if (sawVitePrefix) warns.push('dist 에 VITE_FB_ 문자열이 있어요: src/server/config.js 가 속성 이름을 읽으면 번들에 남을 수 있어 정상일 수 있어요. 서버 모드 여부는 .env 값과 AIza 키 패턴으로 판정해요')
if (sawIdentity) warns.push('dist 에 identitytoolkit 문자열이 있어요: 서버(Firebase) 코드가 번들에 들어 있다는 뜻이에요. 서버 모드는 꺼져 있어야 정상이고(아래 .env 검사), 켜졌는지는 AIza 키 패턴으로 따로 봐요')

// ---------- B) 소스·설정 검사 (game 폴더 기준) ----------
const read = (rel) => {
  const p = resolve(root, rel)
  return existsSync(p) ? readFileSync(p, 'utf8') : null
}
// 주석 줄(// 로 시작)은 빼고 본다 (TODO 설명 속 예시 글자에 걸리지 않게)
const code = (s) => s.split(/\r?\n/).filter((l) => !/^\s*\/\//.test(l)).join('\n')

const ad = read('src/adConfig.js')
if (ad === null) gates.push('src/adConfig.js 를 찾지 못했어요')
else {
  const c = code(ad)
  if (/\bIS_TESTING\s*=\s*true\b/.test(c)) gates.push('src/adConfig.js: IS_TESTING = true (출시 전에 false 로)')
  // IOS_FORCE_TEST_ADS 는 진단용 임시 스위치(2026-11-12 추가) — 출시 빌드에서 true 면 iOS 수익이 0이 된다
  if (/\bIOS_FORCE_TEST_ADS\s*=\s*true\b/.test(c)) gates.push('src/adConfig.js: IOS_FORCE_TEST_ADS = true (출시 전에 false 로, 진단 끝나면 되돌릴 것)')
  if (/3940256099942544/.test(c)) {
    if (/\bbannerEnabled\s*:\s*true\b/.test(c)) gates.push('src/adConfig.js: 배너가 켜져 있는데 구글 테스트 광고 ID(3940256099942544)를 쓰고 있어요')
    else warns.push('src/adConfig.js: 구글 테스트 광고 ID(3940256099942544)가 있어요 (보상형·전면은 IS_TESTING=true 일 때만, 배너는 bannerEnabled=false 라 쓰이지 않음 — 배너를 켜기 전에 실제 ID 로 교체)')
    // 보상형·전면 테스트 ID 는 IS_TESTING(iOS 는 IOS_FORCE_TEST_ADS 도) 분기 안에서만 선택돼야 한다 (출시 빌드에서 테스트 ID 가 쓰이면 수익이 0)
    const usesTestInterRewarded = /3940256099942544\/(5224354917|1033173712|1712485313|4411468910)/.test(c)
    // 옛 구조(스프레드): AD_IDS = { ...(IS_TESTING ? TEST_IDS : REAL_IDS) }
    const guardedSpread = /AD_IDS\s*=\s*\{[\s\S]*?\.\.\.\(\s*IS_TESTING\s*\?\s*TEST_IDS\s*:\s*REAL_IDS\s*\)/.test(c)
    // 현재 구조(getter, 2026-11): 플랫폼별 getter 안에서 IS_TESTING(iOS 는 IOS_FORCE_TEST_ADS||IS_TESTING) 삼항으로 TEST_IDS.키 / REAL_IDS.키 선택
    const guardedAndroid = /\bIS_TESTING\s*\?\s*TEST_IDS\.rewarded\s*:\s*REAL_IDS\.rewarded\b/.test(c)
      && /\bIS_TESTING\s*\?\s*TEST_IDS\.interstitial\s*:\s*REAL_IDS\.interstitial\b/.test(c)
    const guardedIOS = /IOS_FORCE_TEST_ADS\s*\|\|\s*IS_TESTING\s*\)?\s*\?\s*TEST_IDS_IOS\.rewarded\s*:\s*REAL_IDS_IOS\.rewarded\b/.test(c)
      && /IOS_FORCE_TEST_ADS\s*\|\|\s*IS_TESTING\s*\)?\s*\?\s*TEST_IDS_IOS\.interstitial\s*:\s*REAL_IDS_IOS\.interstitial\b/.test(c)
    const guarded = guardedSpread || (guardedAndroid && guardedIOS)
    if (usesTestInterRewarded && !guarded) gates.push('src/adConfig.js: 보상형·전면 구글 테스트 ID 가 IS_TESTING(iOS는 IOS_FORCE_TEST_ADS 포함) 분기 없이 쓰이고 있어요')
    if (!/REAL_IDS\s*=\s*\{[\s\S]*?rewarded:\s*'ca-app-pub-2935589990735736\/\d+'[\s\S]*?interstitial:\s*'ca-app-pub-2935589990735736\/\d+'/.test(c)) gates.push('src/adConfig.js: REAL_IDS 에 실제 보상형·전면 광고 단위 ID 가 없어요')
    if (!/REAL_IDS_IOS\s*=\s*\{[\s\S]*?rewarded:\s*'ca-app-pub-2935589990735736\/\d+'[\s\S]*?interstitial:\s*'ca-app-pub-2935589990735736\/\d+'/.test(c)) gates.push('src/adConfig.js: REAL_IDS_IOS 에 실제 보상형·전면 광고 단위 ID 가 없어요')
  }
}

// 대표가 확인한 사업용 gmail 주소만 허용 (소문자로 비교)
const ALLOWED_GMAIL = ['njstudio0603@gmail.com']
const sc = read('src/supportConfig.js')
if (sc === null) gates.push('src/supportConfig.js 를 찾지 못했어요')
else {
  const c = code(sc)
  for (const name of ['TERMS_URL', 'REFUND_URL', 'PRIVACY_URL']) {
    const m = c.match(new RegExp(`export\\s+const\\s+${name}\\s*=\\s*(['"\`])(.*?)\\1`))
    if (!m || !m[2].trim()) gates.push(`src/supportConfig.js: ${name} 이 비어 있어요 (문서를 게시한 뒤 주소를 채우기)`)
  }
  const badGmail = [...new Set(c.match(/[A-Za-z0-9._%+-]+@gmail\.com/gi) || [])].filter((a) => !ALLOWED_GMAIL.includes(a.toLowerCase()))
  if (badGmail.length) gates.push('src/supportConfig.js: 허용 목록 밖의 gmail.com 주소가 남아 있어요 → ' + badGmail.join(', ') + ' (사업용 이메일로 교체)')
  const blk = c.match(/export\s+const\s+COMPANY_INFO\s*=\s*\{([\s\S]*?)\n\}/)
  if (!blk) gates.push('src/supportConfig.js: COMPANY_INFO(회사 정보)를 찾지 못했어요')
  else {
    const CO = [['name', '상호'], ['ceo', '대표자'], ['bizNo', '사업자등록번호'], ['mailOrderNo', '통신판매업 신고번호'], ['address', '주소'], ['phone', '전화'], ['email', '이메일']]
    const empty = CO.filter(([k]) => {
      const m = blk[1].match(new RegExp(`^\\s*${k}\\s*:\\s*(['"\`])(.*?)\\1`, 'm'))
      return !m || !m[2].trim()
    }).map(([, label]) => label)
    if (empty.length) gates.push(`src/supportConfig.js: COMPANY_INFO(회사 정보)에 빈 칸이 있어요 → ${empty.join(', ')}`)
  }
}

// 오픈소스 라이선스: verified:false 가 남아 있으면 확인이 안 끝난 것 (주석 줄은 제외하고 본다)
const lic = read('src/licenses.js')
if (lic === null) gates.push('src/licenses.js 를 찾지 못했어요')
else if (/\bverified\s*:\s*false\b/.test(code(lic))) gates.push('src/licenses.js: verified:false 항목이 있어요 (라이선스 확인 후 true 로)')

// 서버 모드 값: vite 가 읽는 .env 파일들에 Firebase 값(비어 있지 않음)이 있으면 SERVER_ON=true 로 빌드된다
for (const name of ['.env', '.env.local', '.env.production', '.env.production.local']) {
  const e = read(name)
  if (e === null) continue
  for (const line of e.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?(VITE_FB_API_KEY|VITE_FB_PROJECT_ID)\s*=(.*)$/)
    if (!m) continue
    const v = m[2].replace(/\s+#.*$/, '').trim().replace(/^(['"])(.*)\1$/, '$2').trim()
    if (v) gates.push(`${name}: ${m[1]} 값이 있어요 → 서버 모드(SERVER_ON=true)로 빌드돼요`)
  }
}

const mf = read('android/app/src/main/AndroidManifest.xml')
if (mf === null) gates.push('AndroidManifest.xml 을 찾지 못했어요')
else {
  for (const a of ['allowBackup', 'usesCleartextTraffic', 'debuggable']) {
    if (new RegExp(`android:${a}\\s*=\\s*"true"`).test(mf)) gates.push(`AndroidManifest.xml: android:${a}="true"`)
  }
  // 비공개 테스트 중에는 구글 샘플 AdMob 앱 ID 를 쓴다. 출시 전에는 반드시 실제 앱 ID 로 (안 바꾸면 광고 수익이 0)
  if (/ca-app-pub-3940256099942544~3347511713/.test(mf.replace(/<!--[\s\S]*?-->/g, ''))) gates.push('AndroidManifest.xml: AdMob 앱 ID 가 구글 샘플 ID 예요 (출시 전에 ca-app-pub-2935589990735736~6868672934 로)')
}

// ---------- 결과 ----------
console.log(`검사한 파일 ${files}개 (${dir})  ·  모드: ${strict ? '엄격(--release)' : '기본(출시 게이트는 경고만)'}`)
for (const i of infos) console.log('정보: ' + i + ' 포함됨 (공개 값이라 정상)')
if (infos.size === 0) console.log('정보: RevenueCat 공개 SDK 키가 빌드에 없음 → 앱 결제가 꺼진 빌드예요 (.env.production 의 VITE_RC_ANDROID_KEY 확인)')
for (const w of warns) console.warn('경고: ' + w)
if (!strict) for (const g of gates) console.warn('경고(출시 전 필수): ' + g)

const failList = strict ? [...fails, ...gates] : fails
if (failList.length) {
  console.error('\n실패 ' + failList.length + '건')
  for (const h of failList) console.error(' - ' + h)
  process.exit(1)
}
if (!strict && gates.length) console.log(`\n통과(기본 모드): 출시 게이트 ${gates.length}건은 경고예요. 출시 직전에는 npm run check-release:strict 로 다시 확인하세요`)
else console.log('통과: 금지 문자열 없음' + (strict ? ' · 출시 게이트 모두 통과' : ''))
