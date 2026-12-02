# 서버 (Firebase Cloud Functions) — 서버 권위 코인

설계 근거: `docs/PRELAUNCH_REVIEW.md` 3절(저장·동기화), 4-3절(서버 권위 재화), 4-6절(테스트 빌드 분리).
이 폴더가 Firebase 프로젝트 루트다(`firebase.json` 위치). **명령은 `game/server` 에서 실행한다.**

## 구조

```
server/
  firebase.json            functions 소스=functions, firestore 규칙/인덱스, 에뮬레이터 포트
  .firebaserc              프로젝트 별칭 (아래 "프로젝트 ID" 참고)
  firestore.rules          본인 wallets/saves 읽기만 허용, 모든 쓰기 거부
  firestore.indexes.json   (비어 있음)
  functions/
    index.js               진입점 — 함수 내보내기
    handlers/              얇은 Firebase 래퍼: 인증 → 트랜잭션 읽기 → lib 순수 함수 → 쓰기
    lib/                   비즈니스 규칙 (Firebase 의존 없음, plain node 로 시험)
      base.js              GameError, 서버 전용 상수, KST 날짜, 버전 비교, TEST_UNLIMITED 판정
      gamedata.js          스테이지 조회, 퀘스트 판정, 별 계산
      wallet.js            코인 credit()/debit() (ledger 항목 동시 생성), 시간 충전, 일일 리셋
      save.js              진행 문서 모양, 해금 규칙
      bootstrap.js · session.js(startSession, drop) · settle.js
    shared/                (자동 생성) 클라이언트 규칙 복사본 — 직접 고치지 말 것
      purchase.js · play.js · ssv.js · adreward.js   결제 검증·환불·구글 API 어댑터·SSV·광고 보상 (아래 "결제 검증 · 광고 보상")
    test/logic.test.mjs · claims.test.mjs · monetize.test.mjs   순수 로직 시험 (node:test, 64개)
      lib/quests.js        퀘스트·업적·도감 진행 집계 + claim* 로직
      handlers/claims.js   claim* 함수 래퍼
    .env.omg-dev           TEST_UNLIMITED=true (dev 프로젝트 전용)
game/tools/sync-server-shared.mjs   src 의 규칙을 shared/ 로 생성
```

### 클라이언트 규칙 동기화
`src/rules.js`, `questdata.js`(일일·업적 정의), `collection.js`(나라별 상품·조각), 상품 등급(`products*.js`), `config.js`(COIN_START), `economy.js`(REFILL_*), `world.js`(나라 보상), `stages/*.js` 를 바꾼 뒤에는
`game` 폴더에서 `node tools/sync-server-shared.mjs` 를 다시 실행하고 `functions/shared/` 를 함께 커밋/배포한다.
(퀘스트 종류가 collect/count 가 아니면 스크립트가 실패한다 — 서버에 판정을 추가해야 함.)

### Firestore 문서
| 경로 | 내용 | 쓰기 |
|---|---|---|
| `wallets/{uid}` | coins, startGranted, lastRefill, dailyDate, daily{}, activeSid, rev | 함수만 (클라이언트는 읽기) |
| `wallets/{uid}/ledger/{id}` | 코인 증감 원장 `{type, delta, balance, at, ref}` (추가 전용, id 는 이벤트별 결정적) | 함수만, 클라이언트 접근 불가 |
| `saves/{uid}` | stars, countries, stageKept, stagePlays, stats, dex{id:{count,shards}}, dexClaimed{cid}, quests{date,daily,progress,claimed,kinds,achievements}, rev | 함수만 (클라이언트는 읽기) |
| `sessions/{sid}` | 입장 1회: uid, cid, no, status, kept, basePlays, plays, lastSeq, lastDrop, result | 함수만 |
| `config/app` | `{minClientVersion:'0.0.0', maintenance:false, notice:null}` (콘솔에서 직접 편집, 없으면 기본값) | 관리자 |

원장 type: `start_grant`, `drop`, `clear_reward`, `star_reward`, `quest_reward`, `quest_bonus`, `achievement`, `dex_set`, `country_clear` (다음 작업: 결제/광고/관리자 조정은 `wallet.credit()`·`debit()` 으로 추가).

## 함수 API (모두 onCall, 리전 asia-northeast3, 인증 필수 — 익명 로그인 OK)

오류는 Firebase `HttpsError` 로 온다: `error.code`(예: `failed-precondition`), `error.message`(아래 "오류 이름"), `error.details`(부가 값).

### `bootstrap({ clientVersion })`
앱 시작 시 1번. 계정 없으면 생성 + 시작 코인 300(1회), 서버 시각 충전, KST 일일 리셋, 남은 활성 세션 정리.
응답:
```
{ blocked: null | 'maintenance' | 'upgrade',   // 점검/강제 업데이트면 계정을 만들지 않고 이 값만 보고 막는다
  serverTime, rev, created: bool, startGrant: 0|300, dailyReset: bool, gained: 충전된 코인 수,
  wallet: { coins, lastRefill, nextRefillSec|null, refillCap:40, refillPerHour:5, dailyDate, daily },
  save:   { stars:{cid:[10]}, countries:{cid:{cleared,rewarded,stamp,clearedAt}}, stageKept, stagePlays, stats },
  config: { minClientVersion, maintenance, notice, upgradeRequired },
  testUnlimited: bool }                          // dev 서버의 무제한 모드 (UI 표시용)
```

### `startSession({ cid, no })`
입장. 해금(저장된 별/나라 클리어 기준) 확인, 활성 세션은 계정당 1개(이전 세션은 자동 종료), 유지 개수 포함.
응답: `{ sid, cid, no, price, kept:{id:n}, basePlays, rev, coins, serverTime }` — `basePlays` = 이어 센 판 수.

### `drop({ sid, seq })`
[내리기]마다 1번. `seq` 는 1부터 1씩 증가. 잔액 ≥ 판 가격(일반 10·보스 20)이면 차감.
**같은 seq 재요청 = 같은 결과(재결제 없음, `replay:true`)**. 직전 drop 과 2.5초 미만이면 거부.
응답: `{ seq, plays, totalPlays, charged, coins, rev, serverTime, replay? }`
이 호출이 실패하면 클라이언트는 그 판을 시작하지 않는다.

### `settle({ sid, acquired: ['mongle', ...], exit: boolean })`
클리어/나가기 정산 (세션 ID 로 멱등: 같은 sid 재요청은 저장된 결과를 `replay:true` 로 돌려줌).
- `acquired` = 이번 입장에서 뽑은 상품 id 목록(유지 개수 제외). 배치에 있는 상품만, 종류별 ≤ 배치 수, 총 ≤ 낸 판 수 × 8.
- 클리어는 서버가 (유지 + 이번) 으로 재계산. `exit:false` 인데 서버 계산이 미달이면 `not-cleared` 오류(세션 유지, 계속 플레이 가능).
- 클리어 코인은 첫 클리어(별 0)에만, 별 보상은 새로 받는 별만(1개 8코인). 반복 클리어 보상 없음.
응답:
```
{ sid, cid, no, cleared, stars, prevStars, plays(이어 센 판 포함), sessionPlays,
  clearReward, starReward, unlockedNext, countryCleared (보스 첫 클리어, 나라 코인은 다음 작업의 claim),
  kept (미클리어 나가기 후 남은 유지 개수), coins, rev, serverTime, replay }
```

`settle` 요청에 선택 필드 `grab`(정수): 집게 한 번에 출구에 넣은 최대 수. 일일 퀘스트 `d_grab2` 용이며 서버는 `min(grab, 획득 수, 8)` 만 인정한다.
`settle` 응답 추가 필드: `runStars`(이번 판 결과 별, 클리어 못 했으면 0 — 결과 팝업용. `stars` 는 계속 최고 기록), `lastRefill`, `quests`(일일·업적 상태), `dex`(도감 개수·조각).
`startSession`·`drop` 응답에도 `lastRefill` 추가 (`startSession` 은 이제 시간 충전을 먼저 반영한 잔액을 준다).

### 보상 수령 (모두 서버가 저장된 값으로 조건을 다시 계산 → 1회 지급 → ledger 기록)
공통 응답: `{ ok:true, already:bool, reward:지급 코인, coins, rev, lastRefill, serverTime, save:{stars,countries,stageKept,stagePlays,stats,dex,dexClaimed,quests} }`.
**이미 받은 것은 오류 없이 `already:true, reward:0`** (재전송·이중 탭 안전, 코인·원장 변화 없음). 호출할 때마다 시간 충전과 KST 새 날 처리도 함께 반영한다.
조건 미달은 `failed-precondition` / `not-ready`(details 에 현재 값).

| 함수 | 요청 | 조건 (서버 save 기준) | 원장 type · id |
|---|---|---|---|
| `claimQuest` | `{ id:'d_dolls5' }` | 오늘(KST) 일일 목록에 있고 진행 ≥ 목표 | `quest_reward` · `quest:{날짜}:{슬롯}` |
| `claimQuestBonus` | `{}` | 오늘 일일 3개를 모두 받음 | `quest_bonus` · `quest:{날짜}:bonus` |
| `claimAchievement` | `{ id:'dolls', tier:0 }` | tier = 받으려는 단계(0부터). 현재 단계와 같고 값 ≥ 목표 (이미 받은 단계 → already, 건너뛰기 → `tier-order`, 범위 밖 → `bad-tier`) | `achievement` · `ach:{id}:{tier}` |
| `claimDexSet` | `{ cid }` | 그 나라 도감 6종 모두 획득(서버 dex) | `dex_set` · `dexset:{cid}` |
| `claimCountry` | `{ cid }` | 그 나라 보스(10번) 첫 클리어(`countries[cid].cleared`) → 아니면 `not-cleared` | `country_clear` · `country:{cid}` |
| `questState` | `{}` | 없음 (코인 지급 없음) — 자정 이후 목록 갱신, 캐시 맞춤용 | — |

- 일일 목록: KST 날짜의 요일 고정 표(`src/questdata.js` → `shared/quests.js`), 무작위 없음. 새 날이 되면 `bootstrap`·`settle`·수령·`questState` 어느 호출에서든 자동으로 새 목록(진행 0, 수령 초기화). 업적 단계는 유지.
- 진행은 `settle` 이 갱신: 판 수(`d_drop5`) = 서버가 결제 처리한 판, 인형 수·등급·서로 다른 종류 = 검증된 획득 목록, 클리어 = 서버 재계산(`clear`·`clearNoCont` 둘 다. 이어하기가 없으므로), 도감 개수·조각(`SHARDS_BY_GRADE`).
- 반복 클리어 보상 없음(첫 클리어만)은 `settle` 그대로.
- 알려진 한계: 정산(`settle`)이 한 번도 오지 않고 버려진 세션(bootstrap 이 정리)의 판 수·획득은 집계되지 않는다. `d_grab2` 만 기기 보고값(상한 있음)이다.

### 오류 이름 (`error.message`)
`login-required`(unauthenticated) · `no-account`(bootstrap 먼저) · `stage-locked` · `unknown-country` · `unknown-stage` ·
`session-not-found` · `not-your-session` · `session-closed` · `session-replaced` · `session-expired`(24시간) ·
`bad-seq`(details.expected) · `drop-too-fast`(details.retryAfterMs) · `insufficient-coins`(details.price/coins/nextRefillSec) ·
`bad-acquired` · `unknown-product` · `over-layout` · `over-plays` · `not-cleared` ·
`not-ready`(수령 조건 미달) · `quest-not-today` · `unknown-achievement` · `bad-tier` · `tier-order`

## 결제 검증 · 광고 보상 (설계 4-4·4-5절)
코드: `lib/purchase.js`(결제 판정·환불, 순수) · `lib/play.js`(구글 플레이 API 어댑터) · `lib/ssv.js`(SSV 서명) · `lib/adreward.js`(광고 보상·일일 상한) · `handlers/purchase.js` · `handlers/ads.js`. 시험: `test/monetize.test.mjs`(24개).
패키지 이름은 `lib/purchase.js` 의 `PLAY_PACKAGE`(= android `applicationId` com.onemoregrab.clawgame). 상품·지급량·광고 수치(보상 30, coin 하루 15회, 합계 20회)는 클라이언트 `iapConfig.js`·`adConfig.js` 에서 `sync-server-shared.mjs` 로 `shared/constants.js` 의 `IAP`·`AD` 로 온다 → **그 파일을 바꾸면 sync 를 다시 실행**.

### 새 Firestore 문서·필드
| 경로 | 내용 | 쓰기 |
|---|---|---|
| `purchases/{문서ID}` | 문서 ID = 구매 토큰(영숫자 `._-` 면 그대로, 아니면 `h_`+sha256). `{uid, owners[], productId, kind, coins, orderId(GPA.…), clientOrderId, purchaseTimeMillis, purchaseType, status:'granted'\|'voided', finalized, createdAt, voidedAt?}`. **주문번호 → uid 찾기(CS 복구)는 이 컬렉션의 `orderId` 로 조회** | 함수만 |
| `adRewards/{transaction_id}` | SSV 한 건 `{uid, placement, status:'credited'\|'capped'\|'no-account'\|'bad-placement', amount, reason?, source:'ssv'\|'dev', date, at}` — 같은 id 는 한 번만 처리 | 함수만 |
| `config/voidedCursor` | 환불 조회 커서 `{nextStartMs, at}` | 함수만 |
| `wallets/{uid}` 추가 필드 | `removeAds`(광고 제거 소유), `adSeq`(광고 지급 누계), `daily.adCoin`·`daily.adTotal`(KST 일일 카운터, 날짜가 바뀌면 리셋), `locked`(환불 회수로 마이너스) | 함수만 |

원장 type 추가: `purchase`(id `iap:{문서ID}`) · `refund`(id `refund:{문서ID}`, 마이너스 허용) · `ad_reward`(id `ad:{transaction_id}`).
`bootstrap` 의 `wallet` 응답에 `removeAds`, `adSeq`, `ads:{date, coinLeft, totalLeft}` 가 추가됐다(광고 제거 소유와 오늘 남은 횟수 캐시용).

### `verifyPurchase({ productId, purchaseToken, orderId })`
구글 플레이 `purchases.products.get` 으로 **서버가 직접** 확인 → `purchaseState` 0(구매 완료)만 인정. `purchases/{토큰}` 을 트랜잭션으로 1회만 기록·지급.
- 소모성(coin_pack_s/m/l): 코인 지급 + ledger. 지급이 커밋된 뒤 서버가 `consume`. 이미 소비된 토큰(`consumptionState` 1)인데 우리 기록이 없으면 `purchase-consumed`(옛 로컬 모드 구매 등 — 서버는 지급 못 함).
- 비소모성(remove_ads): `wallets.removeAds=true` 후 서버가 `acknowledge`.
- 같은 토큰을 같은 계정이 다시 보내면 지급 없이 `already:true`(멱등; 미완료 consume/ack 는 이때 재시도). 소모성 토큰을 **다른 uid** 가 보내면 `permission-denied purchase-token-used`.
- **remove_ads 를 다른 uid 가 같은 토큰으로 보내면 '구매 복원'으로 소유 인정**(같은 구글 계정으로 재설치해 새 게스트 uid 가 생긴 경우). 단 구글에 아직 구매 상태여야 하고 소유 uid 는 토큰당 최대 3개(`MAX_OWNERS`). 코인 팩은 복원 개념이 없어 거절.
- 응답 `{ ok, already, restored?, productId, granted, coins, removeAds, rev, lastRefill, orderId, finalized, serverTime }`. `finalized:true` 면 서버가 consume/ack 까지 마친 것 → 클라이언트는 플러그인 `finish()` 를 부르지 않는다(`canSkipFinish`). `false` 면 클라이언트가 `finish()`.
- 오류: `bad-purchase-input` · `unknown-product` · `purchase-pending`(PENDING) · `purchase-canceled` · `purchase-invalid` · `purchase-consumed` · `purchase-voided` · `purchase-token-used` · `play-token-invalid`(구글이 모르는 토큰) · `play-unavailable`(일시 장애, 재시도) · `play-auth`(서비스 계정 권한 문제) · `no-account`.
- 실패·오프라인이면 클라이언트는 `finish()` 하지 않는다 → 플러그인이 다음 실행 때 미완료 구매를 다시 `approved` 로 알려 주고 그때 재검증한다.

### `restorePurchases({ tokens:[{productId, purchaseToken, orderId}] })`
광고 제거 복원용(소모성은 `not-restorable` 로 무시, 최대 5개). 각 토큰을 위와 같은 규칙으로 처리하고 `{ ok, removeAds, coins, rev, lastRefill, serverTime, results[] }`. 토큰이 없어도 호출하면 서버의 `removeAds` 값을 돌려준다.

### 환불 회수 `refundSweep` (스케줄, 매일 04:00 KST)
구글 Voided Purchases API(`type=0`, 최대 29일 전부터, 커서 `config/voidedCursor`)로 환불·취소된 구매를 조회 → 우리가 지급한 건만: 소모성은 결제한 uid 의 코인을 `refund` 로 차감(**잔액이 모자라면 마이너스 허용, `locked:true`, 시간 충전은 0 이상이 될 때까지 멈춤, 코인이 0 이상으로 돌아오면 잠금 해제**), 비소모성은 소유자 지갑의 `removeAds=false`. `purchases` 문서는 `status:'voided'`. 실패가 있으면 커서를 올리지 않아 다음 날 재시도(멱등). **골격 수준: 실제 voided 응답 필드는 구글 문서 기준이며 실계정으로 확인 전.**

### `admobSsv` (HTTP GET) — AdMob 보상형 SSV 콜백
- 쿼리 원문에서 `&signature=` 앞부분을 메시지로, `signature`(웹 안전 base64 DER)·`key_id` 를 맨 끝 두 개로 파싱(그 뒤에 값이 더 붙으면 400). `https://www.gstatic.com/admob/reward/verifier-keys.json` 의 공개키(ECDSA P-256 + SHA-256)를 24시간 캐시, 모르는 `key_id` 는 10분 간격으로만 강제 재조회. Node 내장 `crypto.verify` 만 사용.
- 검증 통과 시 `user_id`=uid, `transaction_id`=문서 ID(`adRewards/{id}`, 1회), `custom_data`=placement(없으면 `coin`). 보상 수치는 **서버 상수**(`reward_amount` 파라미터는 무시). 서버 KST 일일 상한(coin 15·합계 20)을 넘으면 지급 없이 `capped` 로 기록.
- 응답: 200(지급·상한·중복·계정 없음 포함 → AdMob 재시도 방지, 본문에 상태) / 400(모양 이상) / 403(서명 불일치) / 503(키 조회 실패 → AdMob 재시도). `user_id` 가 없는 서명된 호출(콘솔 URL 확인)은 200.
- 불확실: ① `signature`·`key_id` 가 항상 맨 끝 두 개이고 이 순서라는 가정(구글 문서의 서명 대상 설명 기준) ② 구글 **테스트 광고**가 실제 SSV 콜백을 보내는지 불명 → 클라이언트가 폴링 실패 시 dev 함수로 대체 ③ `ad_unit` 일치 검사는 하지 않음.

### 광고 callable
- `adRewardStatus({})` → `{ ok, coins, rev, lastRefill, adSeq, removeAds, ads:{date,coinLeft,totalLeft}, serverTime }` — 클라이언트가 시청 후 짧게 폴링해 `adSeq` 증가로 지급 확인.
- `claimAdFreeReward({ placement:'coin' })` — 서버의 `removeAds` 소유가 있어야 함(`not-ad-free`), 같은 일일 상한 안에서만(`ad-cap`). 응답은 `adRewardStatus` + `reward`.
- 클라이언트 보상형 광고 요청에 `ssv:{ userId: uid, customData: 'coin' }` 를 실어야 콜백에 `user_id`·`custom_data` 가 온다(`ads.js` 에 반영).

### dev 전용 함수 (prod 에서는 항상 `permission-denied dev-only`)
`TEST_UNLIMITED` 와 같은 가드(`isTestUnlimited`: 환경변수 `TEST_UNLIMITED=true` **이고** 프로젝트가 `omg-dev`·`demo-*`). 
- `devMockPurchase({ productId, nonce })` — 웹 가짜 결제의 서버 지급. 구글 호출 없이 같은 지급 로직을 통과(토큰 `devmock-{uid}-{nonce}`).
- `devAdReward({ placement })` — 웹 가짜 광고·SSV 가 안 오는 테스트 광고용 지급(같은 일일 상한 적용).

### 사용자가 직접 해야 할 설정 (코드로 대신할 수 없음)
1. **Play Console 서비스 계정 권한**: 배포한 Functions 의 실행 서비스 계정(기본: `<프로젝트번호>-compute@developer.gserviceaccount.com`, 2세대 함수 기본값; 또는 전용 서비스 계정을 만들어 함수에 지정)을 확인한다(Cloud Console → Cloud Run → 함수 → 보안). Play Console → **사용자 및 권한 → 새 사용자 초대**에 그 이메일을 넣고, 앱 권한에서 이 앱에 **'재무 데이터 보기'(주문·구독 관리 포함)** 와 **'주문 및 구독 관리'** 를 준다. 반영에 수 시간 걸릴 수 있다. Google Cloud 프로젝트에서 **Google Play Android Developer API** 를 사용 설정한다(Play Console → API 액세스에서 프로젝트를 연결해야 할 수도 있음). 키 파일은 만들지 않는다.
2. **AdMob SSV 콜백 URL 등록**: AdMob 콘솔 → 앱 → **광고 단위(보상형) → 서버 측 확인(SSV) 콜백 사용 설정** 에 `https://asia-northeast3-<프로젝트ID>.cloudfunctions.net/admobSsv` 를 넣는다(dev·prod 광고 단위/앱이 따로면 각각). 저장할 때 AdMob 이 확인 호출을 보내므로 함수가 먼저 배포돼 있어야 한다. 실제 광고 단위에서만 SSV 가 동작하는지는 첫 배포 후 확인.
3. Play Console 에 상품 4개를 같은 ID 로 만든 뒤 라이선스 테스터로 시험 구매. **신규 'one-time products' 모델에서 `purchases.products` 가 그대로 동작하는지 확인 필요**(안 되면 `purchases.productsv2` 로 `lib/play.js` 만 바꾸면 된다).
4. `functions` 폴더에서 `npm install`(`google-auth-library` 추가됨) 후 재배포.

## 프로젝트 ID
`.firebaserc` 의 `omg-dev` / `omg-prod` 는 **자리표시**다(JSON 이라 주석을 못 쓴다). 사용자가 만든 실제 프로젝트 ID 로 바꾼다:
`firebase use --add` 또는 `.firebaserc` 직접 수정. **dev ID 를 바꾸면 `functions/lib/base.js` 의 `DEV_PROJECT_IDS` 와
`functions/.env.<dev프로젝트ID>` 파일명도 같이 바꾼다.**

## 배포 (Firebase 프로젝트를 만든 뒤)
1. Node 22 설치, `npm i -g firebase-tools`, `firebase login`
2. 콘솔에서 프로젝트 2개 생성(Blaze 요금제 + 예산 알림), Authentication → 익명 로그인 사용, Firestore 데이터베이스 생성(리전 `asia-northeast3`)
3. `game/server/functions` 에서 `npm install`
4. `game/server` 에서:
   - dev: `firebase use dev` → `firebase deploy --only functions,firestore`
   - prod: `firebase use prod` → `firebase deploy --only functions,firestore`
5. (선택) 콘솔에서 `config/app` 문서 생성: `minClientVersion`(예 "0.2.0"), `maintenance`(false), `notice`
6. 로컬 시험: `firebase emulators:start --only functions,firestore,auth` (에뮬레이터 프로젝트 ID 는 `demo-` 로 시작하면 TEST_UNLIMITED 허용)
7. 순수 로직 시험(설치 불필요): `game/server/functions` 에서 `npm test` 또는 `node --test test/*.test.mjs`

## TEST_UNLIMITED (코인 무제한 + 모든 스테이지 열림)
- 환경 변수 `TEST_UNLIMITED=true` 이고 **프로젝트 ID 가 허용 목록(`DEV_PROJECT_IDS`=omg-dev, 또는 `demo-` 로 시작)일 때만** 켜진다. 그 밖(prod 포함)에서는 값이 true 여도 무시된다.
- 설정: `functions/.env.omg-dev` 에 `TEST_UNLIMITED=true` (배포 시 해당 프로젝트에만 적용). 끄려면 값을 false 로 하거나 파일을 지우고 재배포. **`.env.omg-prod` 에는 만들지 않는다.**
- 켜지면: `drop` 이 잔액을 줄이지 않고(원장 기록 없음) 모든 스테이지가 열린다. 보상(클리어·별)은 정상 지급. `bootstrap` 응답의 `testUnlimited:true` 로 클라이언트가 알 수 있다.

## 아직 안 된 것 (다음 작업)
계정 연결/삭제(결제 검증·광고 SSV 는 위 절에서 완료), App Check 강제(`handlers/common.js` 의 `enforceAppCheck` 주석 위치), 90일 미접속 계정 정리 스케줄러, 클라이언트 연결층.
