// 자동 생성 파일 — game/tools/sync-server-shared.mjs 가 만든다. 직접 고치지 말 것.
export default {
  "DAILY_DEFS": {
    "d_drop5": {
      "kind": "drop",
      "target": 5,
      "reward": 10
    },
    "d_dolls5": {
      "kind": "dolls",
      "target": 5,
      "reward": 10
    },
    "d_dolls6": {
      "kind": "dolls",
      "target": 6,
      "reward": 10
    },
    "d_dolls8": {
      "kind": "dolls",
      "target": 8,
      "reward": 10
    },
    "d_grade1_3": {
      "kind": "grade1",
      "target": 3,
      "reward": 10
    },
    "d_grade2_1": {
      "kind": "grade2",
      "target": 1,
      "reward": 10
    },
    "d_grade3_1": {
      "kind": "grade3",
      "target": 1,
      "reward": 10
    },
    "d_kinds3": {
      "kind": "kinds",
      "target": 3,
      "reward": 10
    },
    "d_clear1": {
      "kind": "clear",
      "target": 1,
      "reward": 10
    },
    "d_clear2": {
      "kind": "clear",
      "target": 2,
      "reward": 10
    },
    "d_clear3": {
      "kind": "clear",
      "target": 3,
      "reward": 10
    },
    "d_clear_nc1": {
      "kind": "clearNoCont",
      "target": 1,
      "reward": 10
    },
    "d_grab2": {
      "kind": "grab2",
      "target": 2,
      "reward": 10
    }
  },
  "DAILY_BONUS": 10,
  "DAILY_BY_WEEKDAY": [
    [
      "d_drop5",
      "d_grade3_1",
      "d_clear3"
    ],
    [
      "d_drop5",
      "d_dolls5",
      "d_clear1"
    ],
    [
      "d_drop5",
      "d_grade1_3",
      "d_clear2"
    ],
    [
      "d_drop5",
      "d_grade2_1",
      "d_grab2"
    ],
    [
      "d_drop5",
      "d_dolls6",
      "d_clear1"
    ],
    [
      "d_drop5",
      "d_kinds3",
      "d_clear_nc1"
    ],
    [
      "d_drop5",
      "d_dolls8",
      "d_clear2"
    ]
  ],
  "ACHIEVEMENTS": [
    {
      "key": "dolls",
      "tiers": [
        {
          "target": 10,
          "reward": 10,
          "enabled": true
        },
        {
          "target": 50,
          "reward": 30,
          "enabled": true
        },
        {
          "target": 200,
          "reward": 80,
          "enabled": true
        },
        {
          "target": 500,
          "reward": 160,
          "enabled": true
        }
      ]
    },
    {
      "key": "stages",
      "tiers": [
        {
          "target": 1,
          "reward": 10,
          "enabled": true
        },
        {
          "target": 9,
          "reward": 30,
          "enabled": true
        },
        {
          "target": 25,
          "reward": 60,
          "enabled": true
        },
        {
          "target": 45,
          "reward": 120,
          "enabled": true
        }
      ]
    },
    {
      "key": "dex",
      "tiers": [
        {
          "target": 3,
          "reward": 10,
          "enabled": true
        },
        {
          "target": 6,
          "reward": 25,
          "enabled": true
        },
        {
          "target": 15,
          "reward": 50,
          "enabled": true
        },
        {
          "target": 30,
          "reward": 100,
          "enabled": true
        }
      ]
    },
    {
      "key": "stars",
      "tiers": [
        {
          "target": 10,
          "reward": 15,
          "enabled": true
        },
        {
          "target": 30,
          "reward": 40,
          "enabled": true
        },
        {
          "target": 81,
          "reward": 80,
          "enabled": true
        },
        {
          "target": 135,
          "reward": 120,
          "enabled": true
        }
      ]
    },
    {
      "key": "countries",
      "tiers": [
        {
          "target": 1,
          "reward": 40,
          "enabled": true
        },
        {
          "target": 3,
          "reward": 80,
          "enabled": true
        },
        {
          "target": 5,
          "reward": 120,
          "enabled": true
        }
      ]
    }
  ],
  "COUNTRY_ITEMS": {
    "korea": [
      "mongle",
      "songpyeon",
      "rabbit",
      "bokju",
      "magpie",
      "tiger"
    ],
    "japan": [
      "mochi",
      "daruma",
      "fox",
      "tanuki",
      "koi",
      "neko"
    ],
    "france": [
      "macaron",
      "croissant",
      "baguette",
      "bulldog",
      "rooster",
      "macatower"
    ],
    "usa": [
      "hotdog",
      "popcorn",
      "bison",
      "baseball",
      "astrobear",
      "eagle"
    ],
    "brazil": [
      "soccerball",
      "pineapple",
      "toucan",
      "sloth",
      "capybara",
      "parrot"
    ]
  },
  "PRODUCT_GRADE": {
    "mongle": 1,
    "songpyeon": 1,
    "rabbit": 2,
    "bokju": 2,
    "magpie": 3,
    "tiger": 4,
    "mochi": 1,
    "daruma": 1,
    "fox": 2,
    "tanuki": 2,
    "koi": 3,
    "neko": 4,
    "macaron": 1,
    "croissant": 1,
    "baguette": 2,
    "bulldog": 2,
    "rooster": 3,
    "macatower": 4,
    "hotdog": 1,
    "popcorn": 1,
    "bison": 2,
    "baseball": 2,
    "astrobear": 3,
    "eagle": 4,
    "soccerball": 1,
    "pineapple": 1,
    "toucan": 2,
    "sloth": 2,
    "capybara": 3,
    "parrot": 4
  },
  "SHARDS_BY_GRADE": {
    "1": 1,
    "2": 2,
    "3": 3,
    "4": 5
  }
}
