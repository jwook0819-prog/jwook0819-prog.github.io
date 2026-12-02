// 자동 생성 파일 — game/tools/sync-server-shared.mjs 가 만든다. 직접 고치지 말 것.
export default {
  "COIN_START": 200,
  "AD": {
    "coinReward": 30,
    "coinDailyCap": 15,
    "totalDailyCap": 20
  },
  "IAP": [
    {
      "id": "coin_pack_s",
      "type": "consumable",
      "coins": 300
    },
    {
      "id": "coin_pack_m",
      "type": "consumable",
      "coins": 1700
    },
    {
      "id": "coin_pack_l",
      "type": "consumable",
      "coins": 3800
    },
    {
      "id": "coin_pack_xl",
      "type": "consumable",
      "coins": 9000
    },
    {
      "id": "coin_pack_xxl",
      "type": "consumable",
      "coins": 20000
    },
    {
      "id": "coin_pack_max",
      "type": "consumable",
      "coins": 50000
    },
    {
      "id": "remove_ads",
      "type": "non-consumable",
      "coins": 0
    }
  ],
  "REMOVE_ADS_ID": "remove_ads",
  "REFILL_PER_HOUR": 5,
  "REFILL_CAP": 40,
  "STAGES_PER_COUNTRY": 10,
  "PRICE_NORMAL": 10,
  "PRICE_BOSS": 20,
  "STAR_REWARD": 6,
  "COUNTRIES": [
    {
      "id": "korea",
      "available": true,
      "clearReward": 120,
      "setReward": 40,
      "stars": 30
    },
    {
      "id": "japan",
      "available": true,
      "clearReward": 160,
      "setReward": 60,
      "stars": 30
    },
    {
      "id": "france",
      "available": true,
      "clearReward": 200,
      "setReward": 80,
      "stars": 30
    },
    {
      "id": "usa",
      "available": true,
      "clearReward": 240,
      "setReward": 100,
      "stars": 30
    },
    {
      "id": "brazil",
      "available": true,
      "clearReward": 320,
      "setReward": 120,
      "stars": 30
    }
  ]
}
