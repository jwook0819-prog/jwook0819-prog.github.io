// settle: 판 정산. 클라이언트가 보고한 획득 목록을 서버 규칙으로 검증하고, 클리어·별·보상을 서버가 다시 계산한다. 순수 함수.
//
// 서버가 직접 볼 수 없는 것(기기 물리 결과)은 "결제된 판 수 안에서만" 인정한다:
//  - 획득 상품은 그 스테이지 배치에 있어야 하고, 종류별 개수 ≤ 배치 수
//  - 획득 총수 ≤ (이번 입장에서 서버가 결제 처리한 판 수) × MAX_ACQUIRE_PER_DROP
//  - 클리어 = 서버가 (유지 개수 + 이번 획득) 로 퀘스트를 재계산. 별 = 서버가 센 총 판 수(이어 센 판 수 포함)
//  - 클리어 코인 보상은 첫 클리어(별 기록 0)에만, 별 보상은 처음 받는 별에만 (반복 클리어 보상 없음)
import { SHARED, GameError, MAX_ACQUIRE_PER_DROP, MAX_ACQUIRED_LIST } from './base.js'
import { getStageDef, isQuestDone, starsFor } from './gamedata.js'
import { applyRefill, credit } from './wallet.js'
import { assertActive } from './session.js'
import { recordProgress } from './quests.js'

function countAcquired(list, def, session) {
  if (!Array.isArray(list)) throw new GameError('invalid-argument', 'bad-acquired')
  if (list.length > MAX_ACQUIRED_LIST) throw new GameError('invalid-argument', 'acquired-too-long')
  const cnt = {}
  for (const id of list) {
    if (typeof id !== 'string' || !Object.hasOwn(def.counts, id)) throw new GameError('invalid-argument', 'unknown-product', { id: String(id).slice(0, 40) })
    cnt[id] = (cnt[id] || 0) + 1
  }
  for (const [id, n] of Object.entries(cnt)) {
    if (n > def.counts[id]) throw new GameError('invalid-argument', 'over-layout', { id, n, max: def.counts[id] })
  }
  const total = list.length
  if (total > session.plays * MAX_ACQUIRE_PER_DROP) throw new GameError('invalid-argument', 'over-plays', { total, plays: session.plays, max: session.plays * MAX_ACQUIRE_PER_DROP })
  return cnt
}

// grab: (선택) 클라이언트가 보고한 '집게 한 번에 출구에 넣은 최대 수' — 일일 퀘스트 grab2 용, 획득 수 이내로만 인정
export function runSettle({ wallet: walletIn, save: saveIn, session: sessionIn, acquired, exit, grab, now }) {
  if (!sessionIn) throw new GameError('not-found', 'session-not-found')
  // 멱등: 이미 정산된 세션은 저장된 결과를 그대로 돌려준다 (아무것도 바꾸지 않음)
  if (sessionIn.status === 'settled' && sessionIn.result) {
    return { replay: true, wallet: walletIn, save: saveIn, session: sessionIn, entries: [], response: { ...sessionIn.result, replay: true, serverTime: now } }
  }
  assertActive(sessionIn, walletIn, now)
  const { cid, no } = sessionIn
  const def = getStageDef(cid, no)
  const got = countAcquired(acquired, def, sessionIn)

  const merged = { ...sessionIn.kept }
  for (const [id, n] of Object.entries(got)) merged[id] = (merged[id] || 0) + n
  const cleared = isQuestDone(def.quest, merged)
  if (!cleared && exit !== true) throw new GameError('failed-precondition', 'not-cleared') // 클리어 요청인데 서버 계산으로는 미달 → 세션은 그대로 둔다

  const wallet = structuredClone(walletIn)
  const save = structuredClone(saveIn)
  const session = structuredClone(sessionIn)
  const entries = []
  applyRefill(wallet, now)

  const totalPlays = session.basePlays + session.plays
  const dolls = acquired.length
  save.stats.plays += session.plays
  save.stats.dolls += dolls
  recordProgress(save, { drops: session.plays, acquired, cleared, grab }, now) // 도감·일일 퀘스트·업적 값 (서버가 센다)

  const res = {
    sid: session.sid,
    cid,
    no,
    cleared,
    stars: 0, // 이 스테이지의 최고 별 (기록)
    runStars: 0, // 이번 판 결과 별 (결과 팝업에 보여 줄 값. 클리어 못 했으면 0)
    prevStars: save.stars[cid][no - 1],
    plays: totalPlays, // 이어 센 판 수 포함
    sessionPlays: session.plays,
    clearReward: 0,
    starReward: 0,
    unlockedNext: false,
    countryCleared: false,
    kept: {},
    coins: 0,
    rev: 0,
    serverTime: now,
    replay: false,
  }

  if (cleared) {
    const prev = res.prevStars
    const stars = starsFor(def, totalPlays)
    res.stars = Math.max(stars, prev)
    res.runStars = stars
    res.clearReward = prev === 0 ? def.clearReward : 0 // 첫 클리어(별 기록 0)에만
    res.starReward = Math.max(0, stars - prev) * SHARED.STAR_REWARD // 처음 받는 별에만
    res.unlockedNext = prev === 0 && no < SHARED.STAGES_PER_COUNTRY
    if (stars > prev) save.stars[cid][no - 1] = stars
    const ref = { sid: session.sid, cid, no }
    credit(wallet, entries, { id: `${session.sid}:clear`, type: 'clear_reward', amount: res.clearReward, now, ref })
    credit(wallet, entries, { id: `${session.sid}:star`, type: 'star_reward', amount: res.starReward, now, ref: { ...ref, stars, prev } })
    if (no === SHARED.STAGES_PER_COUNTRY && !save.countries[cid].cleared) {
      save.countries[cid].cleared = true
      save.countries[cid].clearedAt = now
      res.countryCleared = true // 나라 클리어 코인은 claimCountry 로 (rewarded 플래그)
    }
    delete save.stageKept[cid][no]
    delete save.stagePlays[cid][no]
  } else {
    // 나가기: 뽑은 개수와 판 수만 저장해 둔다 (다음 입장 때 이어 센다)
    if (Object.keys(merged).length) {
      save.stageKept[cid][no] = merged
      save.stagePlays[cid][no] = totalPlays
      res.kept = merged
    } else {
      delete save.stageKept[cid][no]
      delete save.stagePlays[cid][no]
    }
  }

  wallet.activeSid = null
  wallet.rev += 1
  wallet.updatedAt = now
  save.rev = wallet.rev
  save.updatedAt = now
  res.coins = wallet.coins
  res.rev = wallet.rev
  res.lastRefill = wallet.lastRefill
  res.quests = save.quests // 진행·수령 상태와 도감 (클라이언트 캐시 갱신용)
  res.dex = save.dex
  session.status = 'settled'
  session.settledAt = now
  session.result = { ...res, replay: undefined }
  delete session.result.replay
  return { replay: false, wallet, save, session, entries, response: res }
}
