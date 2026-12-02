import { HttpsError } from 'firebase-functions/v2/https'
import { callable, db, refs, writeResult } from './common.js'
import { ensureSave } from '../lib/save.js'
import { runClaimQuest, runClaimQuestBonus, runClaimAchievement, runClaimDexSet, runClaimCountry, runQuestState } from '../lib/quests.js'

// 보상 수령 공통 틀: 지갑·저장 읽기 → 순수 로직(lib/quests.js) → 쓰기. 응답은 README 의 '수령 응답'
function claimFn(run) {
  return callable(async ({ uid, data, now }) =>
    db.runTransaction(async (tx) => {
      const r = refs(uid)
      const [w, s] = await Promise.all([tx.get(r.wallet), tx.get(r.save)])
      if (!w.exists || !s.exists) throw new HttpsError('failed-precondition', 'no-account')
      const out = run({ wallet: w.data(), save: ensureSave(s.data()), data, now })
      writeResult(tx, uid, out)
      return out.response
    }),
  )
}

export const claimQuest = claimFn(runClaimQuest) // { id }
export const claimQuestBonus = claimFn(runClaimQuestBonus) // {}
export const claimAchievement = claimFn(runClaimAchievement) // { id, tier }
export const claimDexSet = claimFn(runClaimDexSet) // { cid }
export const claimCountry = claimFn(runClaimCountry) // { cid }
export const questState = claimFn(runQuestState) // {}
