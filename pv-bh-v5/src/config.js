// =====================================================================
// 조정 상수 모음 — 게임 밸런스·느낌을 바꾸려면 이 파일의 숫자만 고치면 된다.
// (길이 단위: 상자 한 변 = BIN * 2 = 5.8)
// =====================================================================

// 표시 언어: 'ko' 또는 'en' (상품 이름·퀘스트 문구에 쓰인다. 1단계 UI 문구는 한국어 고정)
export const LANG = 'ko'

// 캐릭터 만들기·꾸미기 기능 (대규모 업데이트). false 면 화면에 나타나지 않는다. 개발 주소 ?avatar=1 로 켠다(app.js)
export let AVATAR_ON = true
export const setAvatarOn = (v) => { AVATAR_ON = !!v }
export let AVATAR_ALL = false // 개발 전용(?avatarall=1): 3D 미완성 아이템도 입어 보기·구매 가능으로 연다(캡처용)
export const setAvatarAll = (v) => { AVATAR_ALL = !!v }

// 물리 계산 간격 (1/60초 고정)
export const STEP = 1 / 60
export const SOLVER_ITERATIONS = 8 // 물리 계산 반복 횟수 (클수록 집게·관절이 단단하고 안정적)
// 기본 중력(y, 지구). 스테이지 데이터에 gravity(y 값, 음수)가 있으면 그 스테이지에서만 그 값을 쓴다
// (우주 히든 스테이지용, docs/planning/SPACE_STAGE_PLAN.md D1). claw.js 그립 보조·fx.js 튀는 높이도
// world.gravity 를 그대로 읽어 같이 맞춰진다 — 이 상수만 바꾸지 말고 스테이지 데이터의 gravity 로 다룬다
export const GRAVITY_Y = -9.81
export const PGS_ITERATIONS = 1 // 접촉마다 안쪽 반복 (기본 1). 집게가 인형 더미를 누를 때 서로 파고드는 깊이를 줄인다 (tools/fuzz_claw.mjs 로 측정)
export const CONTACT_FREQ = 30 // 접촉 단단함 (rapier 기본 30). 클수록 파고들어도 빨리 밀려 나온다

// ---------- 기계(상자) ----------
export const BIN = 2.9 // 상자 반지름 (실제 한 변은 BIN * 2). v4: 2 → 2.9 (약 1.45배)
export const CEILING_Y = 6.4 // 뚜껑(천장) 높이. 투명 벽도 이 높이까지 올라간다 (집게 대기 높이보다 위)
export const WALL_THICK = 1.0 // 벽·천장 충돌체 두께 (상자 바깥쪽으로. 두꺼울수록 강하게 부딪혀도 뚫리지 않음. 그림은 얇은 유리)
export const WALL_OPACITY = 0.07 // 유리판의 기본 불투명도 (0 = 안 보임, 1 = 불투명. 그림만, 반사 줄무늬는 visual/textures.js)

// ---------- 출구(배출구) ----------
// 상자 오른쪽 앞 모서리에 EXIT_SIZE x EXIT_SIZE 크기의 구멍이 뚫려 있고, 칸막이로 둘러싸여 있다.
export const EXIT_SIZE = 2.0 // 출구 구멍 한 변 길이 (클수록 쉬움). v5: 1.56 → 1.87, v6: 1.87 → 2.0 (보스 최대폭의 1.25배 이상: 보스 배율 1.7 에서 가장 넓은 일본 보스 1.49 기준 1.34배)
export const PARTITION_HEIGHT = 1.1 // 출구 칸막이 높이 (낮을수록 상품이 밀려 들어가기 쉬움)
export const GONE_Y = -1.5 // 상품이 이 높이보다 아래로 떨어지면 씬에서 제거
// 획득 즉시 확정: 상품 중심이 이 높이보다 아래 + 출구 범위 안이면 바로 "획득" (출구 통로는 막혀 있어 되돌아 나올 수 없다)
export const ACQUIRE_Y = -0.15
export const EXIT_HOME_SHIFT = 0.2 // 출구 위 대기·놓는 위치를 출구 정중앙에서 안쪽으로 이만큼 당긴다 (2026-11-06: 몸통을 돌려 발이 모서리 유리를 향하면 발이 덜 벌어졌다. 구멍은 그대로 2.0, 이 높이에서 칸막이는 발 아래라 안 닿는다)
export const HOME_WALL_MARGIN = 0.22 // 출구 위 대기·시작 위치: 출구 위에서 크게 벌린(CLAW_RELEASE_ANGLE) 발 끝이 유리벽에서 최소 이만큼 떨어지게 위치를 안쪽으로 당긴다
export const OUT_MARGIN = 0.25 // 상품이 상자 경계에서 이만큼 벗어나면 원래 자리로 되돌린다 (안전장치)

// ---------- 집게 (허브 + 곡선 발 3개) ----------
// v4: 실물 표준형 소 집게(높이 16.5cm : 벌렸을 때 폭 12cm, 3발) 비율. 목 끝~발 끝 높이 ≈ 1.9, 기본 벌림에서 발끝 사이 ≈ 1.4 (≈ 16.5 : 12)
export const HUB_TOP = 4.8 // 집게가 대기하는 높이
export const HUB_BOTTOM = 0.6 // 집게 하강 안전 하한 (허브 중심 높이). 2026-11-06 1.65 → 0.6: 하강 깊이를 제한하지 않는다 — 실제로는 발·허브가 바닥(고정물)·인형 더미에 닿아 멈추고(sense floor), 이 값은 플런저 끝(허브-0.48)이 바닥에 닿기 전 최후 안전장치
export const SPEED = 2.0 // 상하 이동 속도 (단위/초)
export const ASCEND_SPEED = 2.0 // 올리기 속도 (v27 2.0 → 2.4, 2026-11-07 전체가 느리다는 대표 피드백). 끝부분 보조(tipAssist)의 속도 상한은 SPEED 그대로
export const DESCEND_SPEED = 1.45 // 내려가는 속도 (단위/초). 올리기는 SPEED(2.0) 그대로. 2026-11-06 대표 지시(너무 느림): 2.0 → 3.0 (1.5배). 3.4 는 한국 3번 기본 집게가 첫 성공 39→171번째로 나빠져 제외. 근접 센서 구간 속도·접촉 뒤 속도는 SPEED 기준 절대값 그대로
export const PRESS_SPEED = 2.0 // 첫 접촉 뒤 눌러 내려가는 기본 속도 (v27 은 SPEED 2.0). 근접 감속 구간(near)은 SPEED×CLAW_NEAR_SPEED 그대로
export const FINGER_COUNT = 3 // 발 개수 (120° 간격)
export const CABLE_TOP = CEILING_Y + 0.6 // 줄이 매달린 높이 (그림만)
// 첫 번째 발이 향하는 방향 (rad, +x 축 기준, +z 쪽으로 회전). π/4 = 출구 모서리(오른쪽 앞) 쪽.
// 출구 위에서 크게 벌려도 발이 양쪽 벽에 덜 닿아 집게를 출구 가까이 둘 수 있다
export const FINGER_YAW = Math.PI / 4
// 집게 몸통 회전(yaw): 각도 제한 없이 어느 방향으로든 계속 돌 수 있다. 속도는 최대 CLAW_YAW_SPEED
export const CLAW_YAW_SPEED = Math.PI / 2 // 90°/초
export const CLAW_YAW_BTN_SPEED = (Math.PI * 70) / 180 // 회전 버튼을 누르고 있을 때 목표 각도가 움직이는 속도 (70°/초)
export const CLAW_YAW_SHAKE_STEP = (Math.PI * 18) / 180 // 조이스틱 흔들기 한 번에 목표가 도는 각도 (18°)
// 발 모양: 경첩(0,0)에서 시작하는 꺾은선 [바깥쪽 거리, 높이]. 닫힌 자세 기준. 실물처럼 길고 거의 곧게 내려오다
// 아래 1/4 에서 완만하게 안쪽으로만 굽는다 (갈고리처럼 위로 말리지 않음: 끝은 안쪽·아래를 향함)
// v5: 기존 길이의 1.3배 (인형을 실제로 감쌀 수 있도록). 경첩·허브 치수는 그대로라 허브 높이:벌린 폭 비율은 거의 유지된다
export const FINGER_SHAPE = [
  [0, 0],
  [0.13, -0.52],
  [0.195, -1.04],
  [0.091, -1.456],
  [-0.156, -1.716],
]
export const FINGER_RADIUS = 0.055 // 발 두께(반지름). 보이는 발 판(폭 0.11, 두께 0.085, 슬리브 1.3배)에 맞춰 0.05→0.055
export const FINGER_MASS = 0.35 // 발 하나의 질량
export const FINGER_FRICTION = 3.0 // 발 마찰 (클수록 잘 안 미끄러짐)
export const HINGE_RADIUS = 0.2 // 경첩이 허브 중심에서 떨어진 거리
export const HUB_RADIUS = 0.26 // 허브(몸통) 반지름
export const HUB_HALF_H = 0.18 // 허브 반높이
export const PLUNGER_BOTTOM = -0.36 // 가운데 플런저 막대 아래 끝 (허브 중심 기준 y). 그림과 물리 충돌체(캡슐, 아래 끝 약 -0.48)가 같은 값을 쓴다
export const CLAW_OPEN_ANGLE = 0.55 // 내려갈 때 벌린 각도 (rad, 경첩 기준 바깥으로)
export const CLAW_RELEASE_ANGLE = 0.55 // 출구 위에서 놓을 때 벌리는 각도 = 잡기 전 벌림(CLAW_OPEN_ANGLE)과 같게. 과하게 벌리지 않아 다른 인형·출구 벽을 건드리지 않고 원래 위치로 복귀
export const CLAW_OPEN_STIFFNESS = 30 // 벌릴 때 모터 강도 (발 무게를 이기고 목표 각도까지 벌림)
export const CLAW_CLOSE_TARGET = -0.3 // 닫을 때 목표 각도. 0(완전히 닫힘)보다 작게 두어 계속 조이는 힘을 낸다
export const CLAW_GRIP = 18 // 집게 힘: 각도 1rad 차이당 조이는 토크 (클수록 세게 쥠). 실제 힘은 아래 GRIP_* 배율(거리·시간·스테이지)이 곱해진다
export const CLAW_DAMPING = 1.2 // 발 움직임 감쇠 (클수록 덜 흔들림)
export const CLAW_MAX_TORQUE = 10 // 발 하나가 낼 수 있는 최대 토크 (집게 힘의 상한)
// 쥐는 힘 배율 = 거리 배율(잡은 지점~출구 수평 거리) × 시간 곡선 × 스테이지 gripScale (스테이지 데이터에 gripScale 필드, 기본 1). 무작위 없음
// 가까운 인형은 약하게, 먼 인형은 세게 — 거리 GRIP_NEAR_DIST 이하면 GRIP_NEAR, GRIP_FAR_DIST 이상이면 GRIP_FAR, 사이는 직선
export const GRIP_NEAR = 0.23 // 출구 가까이를 잡았을 때 거리 배율
export const GRIP_FAR = 0.98 // 멀리 잡았을 때 거리 배율 (1.0 = 최대 토크 CLAW_MAX_TORQUE. 인형을 세게 쥘 필요는 없어서 최대의 절반 안팎이 "세게"에 해당)
export const GRIP_NEAR_DIST = 1.0
export const GRIP_FAR_DIST = 4.5 // 이 거리(단위) 이상에서 거리 배율 GRIP_FAR
// 시간 곡선: 닫힌 직후(닫기·잡고 기다림) 100% → 상승이 끝났을 때 GRIP_ASCEND_END → 출구까지 운반하는 동안 GRIP_CARRY_END 까지 직선으로 빠짐 (진행 비율 기준)
export const GRIP_ASCEND_END = 0.86 // 상승 중에는 기존 힘 유지 (100% → 86%)
export const GRIP_CARRY_END = 0.25 // (0.45→0.25, 아직 너무 잘 가져와서) 상승이 끝나 운반을 시작하면 바로 이 값까지 풀어 출구까지 유지 (2026-10-25: 들기만 하면 뽑혀 쉬워서. 실제 인형뽑기처럼 여러 번에 나눠 옮김)
export const GRIP_CARRY_DROP_FRAC = 0.12 // 운반 거리의 처음 이 비율 동안 86% → 45% 로 내린다 (딱 끊기지 않게 짧게 이어 줌)
export const CLOSE_TIME = 0.8 // 닫는 데 쓰는 시간(초). 아래 3구간(빠르게 → 멈칫 → 마저 조임)의 합
// 잡힘 연출 "멈칫": 빠르게 CLOSE_STUTTER_K 만큼 닫고 → 잠깐 멈췄다가 → 마저 조인다 (무작위 없음, 매번 같은 곡선)
export const CLOSE_FAST_TIME = 0.4 // ① 빠르게 닫는 시간(초)
export const CLOSE_PAUSE_TIME = 0.15 // ② 멈칫하는 시간(초)
export const CLOSE_STUTTER_K = 0.82 // ① 에서 닫는 비율 (벌린 각도 → 닫는 목표 각도의 82%)
export const HOLD_TIME = 0.3 // 닫은 뒤 올라가기 전 기다리는 시간(초)
export const RELEASE_TIME = 0.4 // 출구 위에서 여는 데 쓰는 시간(초)
export const CARRY_SPEED = 2.1 // 올라간 뒤 출구로 자동 이동하는 최고 속도 (단위/초)
export const CARRY_ACCEL_TIME = 0.6 // 출발 때 속도를 올리는 시간(초). 갑자기 서면 인형이 떨어진다
export const CARRY_DECEL_DIST = 1.4 // 출구 위 도착 전 이 거리부터 속도를 부드럽게(이징) 줄인다 (2.0→1.4, 2026-10-25 도착 전 느린 구간 단축)
export const CARRY_END_SPEED = 0.45 // 도착 직전 최저 속도 (단위/초). 0.18 이면 마지막에 기어서 '멈칫' 처럼 느껴졌다
export const RELEASE_DELAY = 0.12 // 출구 도착 후 벌리기 시작 전 짧은 정지(초)
export const SLIP_RESCUE_TIME = 1.0 // 열린 채 기다린 지 이 시간(초) 뒤에도 집게에 닿아 있는 인형(끼임)은 집게와의 충돌을 끈다 (놓기 시작 후 약 1.5초)
export const SWAY_CARRY_END_DIST = 2.4 // 출구까지 이 거리 안이면 진자 감쇠를 SWAY_CARRY_END_DAMP 로 강하게 (흔들림을 잡아 줌)
export const DROP_WAIT = 1.3 // 출구 위에서 다 연 뒤 열린 채로 기다리는 시간(초). 상품이 떨어질 시간
// 내려가기 (무작위 없음): 닿았다고 멈추지 않는다 — 정해진 최저 높이(HUB_BOTTOM)까지 계속 내려가며 인형을 꾹 누른다.
// 멈추는 때: ① 최저 높이  ② 발이 바닥(고정물)에 닿음  ③ 인형이 누르는 반력(허브·발이 받는 힘)이 CLAW_STALL_FORCE 이상으로 CLAW_STALL_TIME 동안 이어짐(더 못 누름)
// 누르는 반력이 커질수록 내려가는 속도가 줄어든다 (CLAW_PRESS_SLOW 부터 서서히 → 최소 CLAW_PRESS_MIN_SPEED 배). 닫기는 하강이 끝난 뒤에만 시작한다
export const TOUCH_NORMAL_Y = 0.6 // ② 판정에서 "위에서 누름"으로 보는 접촉면 기울기 (0~1)
export const CLAW_PRESS_SLOW = 15 // 이 반력부터 하강 속도가 줄기 시작
export const CLAW_PRESS_MIN_SPEED = 0.3 // 줄어든 하강 속도의 하한 (SPEED 의 배수)
// 접근 감지 센서(원통, 허브 기준): 발 끝 아래 약 0.3 까지 감지. 상품이 들어오면 하강 속도가 CLAW_NEAR_SPEED 배로 줄어든다 (첫 접촉 충격 완화)
export const CLAW_NEAR_RADIUS = 0.8
export const CLAW_NEAR_HALF_H = 0.45 // v27 값으로 복원(근접 감속 구간 축소, 2026-11-07)
export const CLAW_NEAR_Y = -1.35
export const CLAW_NEAR_SPEED = 0.5
export const CLAW_STALL_FORCE = 100 // ③ 위에서 누르는 반력 합계가 이 이상이면 "더 못 누름" 으로 본다
export const CLAW_SPREAD_STOP = 0.1 // ③' 인형에 밀려 발이 벽 쪽 벌림 한계를 이만큼(rad) 넘으면 이것도 "더 못 누름" (벽 근처에서 발이 유리에 파고들지 않게)
export const CLAW_RELIEF = 0.12 // 인형을 눌러 멈춘 뒤 닫는 동안 이만큼 위로 물러나 압력을 푼다
export const CLAW_RELIEF_SPEED = 0.6 // 물러나는 속도 (단위/초)
// 눌러 잡기: 발·허브가 인형에 처음 닿은 뒤에도 곧바로 닫지 않고, 닿은 높이에서 GRIP_PRESS_DEPTH 만큼 더 내려가거나 GRIP_PRESS_TIME 초가 지나야 닫는다 (무작위 없음)
export const GRIP_PRESS_DEPTH = 0.55 // 첫 접촉 뒤 더 눌러 내려가는 깊이 (단위). 인형 윗면·바닥 여유 안으로 제한(HUB_BOTTOM 이 하한)
export const GRIP_PRESS_TIME = 1.0 // 첫 접촉 뒤 최소 눌림 시간(초). 깊이를 못 채워도 이 시간이 지나면 닫는다
// 발 끝만 인형에 닿은 경우(허브·플런저는 아직 안 닿음): 위 깊이·시간에 이만큼 더 내려가 눌러 잡는다. 허브·플런저·바닥·벽의 정지 조건은 그대로
// 발 끝 접촉만으로는 닫지 않는다 (2026-11-06 대표 지시): 첫 접촉 뒤 몸통이 최소 GRIP_MIN_BODY_DEPTH 는 더 내려가야 닫는다(시간·"더 못 누름" 조건도 마찬가지).
// 발이 인형 위에 얹혀 반력 상한이 하강을 멈춰 세워도 GRIP_BODY_MIN_SPEED 배 이상은 계속 내려간다. 그래도 못 내려가면 GRIP_MAX_PRESS_TIME 초 뒤 그 자리에서 닫는다(무한 대기 방지)
export const GRIP_MIN_BODY_DEPTH = 0.3
export const GRIP_BODY_MIN_SPEED = 0.25
export const GRIP_MAX_PRESS_TIME = 1.2
export const GRIP_TIP_EXTRA_DEPTH = 0.45
export const GRIP_TIP_EXTRA_TIME = 0.6
// 끝부분 약한 그립 보조 (귀·꼬리·가장자리만 물어도 상승 초반에 살짝 들려 올라온다. 완전한 운반을 보장하지 않음 — 그 뒤는 정상 그립 힘으로만 결정). 무작위 없음
// 닫기를 마친 시점에 (힘 GRIP_TIP_ASSIST_MIN_F 이상으로) 집게와 닿아 있던 인형만 대상. 상승한 높이 h 기준 가중치 w: h < LIFT*0.6 이면 1, LIFT 에서 0 으로 부드럽게 줄어듦
export const GRIP_TIP_ASSIST_G = 3 // 보조 가속 = 중력 × 이 값 (인형 중량 × 이 값의 위쪽 힘). 단, 인형 위쪽 속도가 집게 상승 속도(SPEED)를 넘지 않게 제한 → 집게보다 빨리 올라가지 않음
export const GRIP_TIP_ASSIST_LIFT = 0.45 // 보조가 끝나는 상승 높이 (단위). 인형이 이 정도(0.3~0.6) 들려 올라오는 것이 목표
export const GRIP_TIP_FRICTION_BOOST = 1.7 // 같은 구간에서 발 마찰 배율 (w 에 비례해 1 → 이 값으로)
export const GRIP_TIP_ASSIST_MIN_F = 0.15 // 접촉력이 인형 중량(질량×중력)의 이 비율 미만이면 스쳐 지나간 것으로 보고 보조하지 않는다 (옆 인형이 딸려 오르지 않게)
export const CLAW_PUSH_CAP_START = 60 // 누르는 총 반력(모든 방향 합)이 이 이상이면 하강 속도를 더 줄인다 (집게가 인형을 파고드는 것 방지)
export const CLAW_PUSH_CAP_END = 160 // 이 반력이면 하강을 멈춘다 (힘이 풀리면 다시 내려감)
export const CLAW_STALL_TIME = 0.1// ③ 그 상태가 이만큼(초) 이어지면 하강을 멈춘다

// ---------- 조이스틱 ----------
export const MOVE_SPEED = 2.2 // 조이스틱을 끝까지 밀었을 때 이동 속도 (단위/초)
export const MOVE_RANGE = 2.5 // 집게 중심 이동 거리의 상한 (상자 중심 기준). 실제 범위는 아래 WALL_CLEARANCE·CLAW_MIN_OPEN 으로 자동 계산되어 더 좁을 수 있다
// 벽 여유: 발 끝(바깥면)이 유리벽 안쪽면에서 최소 이만큼 떨어져 있도록 한다.
// 벽 가까이에서는 벽 쪽을 향한 발만 이 여유까지만 벌어진다 (경첩 한계를 매 순간 다시 계산. claw.js 의 fingerMaxAngle)
export const WALL_CLEARANCE = 0.08
// 벽에 바짝 붙어도 모든 발이 최소 이 각도(rad)만큼은 벌어질 수 있는 곳까지만 집게가 움직인다 (이동 범위 자동 계산)
export const CLAW_MIN_OPEN = 0.3
export const JOY_DEADZONE = 0.1 // 이 값보다 작게 기울이면 움직이지 않음
export const TIME_LIMIT = 15 // 이동 제한 시간(초). 끝나면 집게가 자동으로 내려간다

// ---------- 흔들림 = 진자 (집게가 캐리지 아래 케이블에 매달려 흔들림, docs/CLAW_MECHANICS.md 3절) ----------
// 축(x, z)마다 진자 각도 θ 를 적분한다: θ'' = -(g'/L)·sinθ - 2ζω·θ' - SWAY_GAIN·(a/L)·cosθ  (a = 캐리지 가속도)
// 허브 물리 위치 = 캐리지 + L·sinθ. 허브(키네마틱)를 그 위치로 옮기면 Rapier 가 그 속도로 발·인형을 민다. 무작위 없음.
// 출발·정지·방향 전환 때 흔들리고, 조이스틱을 주기에 맞춰 좌우로 밀면 공진으로 커진다 (타이밍으로 흔들어 잡기)
export const SWAY_PERIOD = 1.75 // 대기 높이(케이블 짧음)에서의 흔들림 주기(초). 내려가면 L 이 길어져 주기도 길어진다
export const SWAY_LENGTH = 0.7 // 대기 높이에서의 진자 길이 L (단위). 각도 30° 일 때 허브가 0.35 벗어남
export const SWAY_LENGTH_GROW = 0.055 // 1단위 내려갈 때마다 늘어나는 L (하강 끝 ≈ 0.9 → 같은 각도라도 더 크게 흔들림)
// 감쇠비 ζ (작을수록 오래 흔들림). 3-7 테스트 기준(최대 진폭 → 5초 뒤 20% 이상, 8초 안에 10% 이하,
// 하강 1.8초 동안 손실 30% 이내)에 맞춘 값. 문서 권장 0.15 는 이 기준과 맞지 않아(5초 뒤 약 3%) 기준 쪽을 따랐다.
export const SWAY_DAMP = 0.23 // 이동·정지(조이스틱 조작 중)
export const SWAY_DROP_DAMP = 0.04 // 하강 중 (흔들림 유지: 타이밍으로 흔들어 잡을 수 있게)
export const SWAY_CARRY_DAMP = 0.45 // 잡은 채 출구로 옮기는 동안 (흔들리되 인형은 안 떨어질 만큼 가라앉힘)
export const SWAY_CARRY_END_DAMP = 1.2 // 출구 위 도착 전 구간 (잡은 인형을 놓치지 않게 흔들림을 거의 잡음)
export const SWAY_CALM_DAMP = 1.5 // 닫힘·잡고 기다림·상승 (잡은 뒤 인형이 떨어지지 않게 빨리 가라앉힘)
export const SWAY_GAIN = 1 // 캐리지 가속도가 진자를 미는 세기 (1 = 실제 진자). 공진 입력 3~4회 왕복에 최대가 되도록 맞춤
export const SWAY_LAG = 0.08 // 캐리지 속도 변화를 부드럽게 하는 시간(초). 짧을수록 출발·정지 때 세게 흔들림
export const SWAY_ACC_MAX = 6 // 진자에 전달되는 캐리지 가속도 상한(단위/초²). 너무 빠른 입력이 진폭을 폭주시키지 않게
export const SWAY_MAX_ANGLE = 0.49 // 진자 각도 상한(rad, 약 24°). 이 각도만큼 집게 전체가 기울어 보인다. 넘으면 잘라내고 그 방향 속도 0
export const SWAY_MAX = 0.35 // 이동 중 허브가 캐리지에서 벗어나는 최대 거리(단위)
export const SWAY_MAX_DROP = 0.4667 // 하강 중 최대 거리 (케이블이 길어져 더 크게 흔들림)
export const SWAY_EXIT_RADIUS = 0.5 // 캐리지가 출구 위 대기점에서 이 거리 안이면 흔들림 상한을 절반으로 (출구에 던져 넣기 방지)

// ---------- 카메라 ----------
// 기본 거리는 화면 비율에 맞춰 기계 전체(받침대~간판)가 잘리지 않게 자동 계산된다 (main.js 의 fitDistance)
export const CAM_TARGET_Y = 2.2 // 카메라가 바라보는 높이 (기계 전체의 가운데쯤)
export const CAM_FIT_MARGIN = 0.94 // 기계가 화면에서 차지하는 최대 비율 (1 = 가장자리에 딱 붙음)
export const CAM_ZOOM_MIN = 0.45 // 가장 가깝게 (자동 거리의 배수)
export const CAM_ZOOM_MAX = 1.35 // 가장 멀게 (자동 거리의 배수)
export const CAM_PITCH = 0.3 // 기본 위아래 각도 (rad, 0 = 수평)
export const CAM_PITCH_MIN = 0.02 // 가장 낮은 각도
export const CAM_PITCH_MAX = 1.45 // 가장 높은 각도 (거의 위에서 내려다봄)
export const CAM_ROTATE_SPEED = 0.008 // 드래그 1픽셀당 회전량 (rad)
export const CAM_ZOOM_SPEED = 0.0015 // 휠 한 칸당 확대·축소 비율

// ---------- 스테이지 / 코인 ----------
export const BASE_TRIES = 5 // 기본 횟수
export const GOAL_PRODUCT = 'mongle' // 수집 퀘스트 대상 상품 id (몽글곰)
export const GOAL_COUNT = 2 // 목표 개수
export const COIN_START = 200 // 시작 코인
export const ENTRY_FEE = 30 // 입장료 (재도전할 때도 다시 낸다)
export const SETTLE_TIME = 0.5 // 시작 직후 짧은 준비 시간(초) — 인형은 로딩 중 미리 자리 잡아 둠(stageLoad.js). 이 동안은 타이머가 가지 않는다
export const SETTLE_LIN_DAMP = 5 // 정착 중에만 거는 감쇠(끝나면 원래 값): 쌓은 더미(탑 등)가 굴러 흩어지지 않고 제자리에 앉게 한다
export const SETTLE_ANG_DAMP = 20
export const SETTLE_STEPS = 120 // 스테이지 시작 전에 안 보이게 돌리는 정착 시뮬레이션 스텝 수 (1/60초 × 120 = 2초)

// ---------- 상품 (종류별 물리 값) — 폭신한 인형 느낌 ----------
// 배치(개수·좌표)는 스테이지마다 고정 표로 둔다 (stage.js 의 STAGE.layout, 무작위 없음)
// friction: 마찰(클수록 덜 미끄러짐, 높게) / restitution: 튕김 (0 — 합치는 규칙은 Min 이라 닿는 상대가 무엇이든 안 튕김) / angularDamping: 회전 감쇠(클수록 안 굴러감)
// dens: 밀도 배율 (질량 = PRODUCT_DENSITY × dens × 충돌체 부피 합(scale=1 기준) × 크기^2.5 — products.js, 기획 v0.5. 보스 대왕판(scale 1.9)은 약 5배. bigMass 같은 별도 값 없음)
export const PRODUCT_DENSITY = 2.25 // 기준 밀도 (몽글곰 ≈ 0.6)
export const PRODUCT_COLLIDER_K = 0.95 // (0.98 로 올리면 리듬 스테이지(브라질 13번)가 벽 관통으로 깨져 0.95 유지 — 집게·인형 표면이 겹쳐 보이는 건 인형 그림을 PRODUCT_VISUAL_K 만큼 줄여 해결) // (2026-10-25 1.0 으로 시험했으나 한국 19/20·프랑스 18/20 으로 난이도가 깨져 되돌림) (0.92→0.95: 집게가 인형을 뚫고 지나가 보이는 정도를 줄임)  충돌체를 그림보다 이만큼 작게 (집게 발이 살짝 파고드는 느낌, 인형끼리 살짝 겹쳐 보임)
export const PRODUCT_VISUAL_K = 0.965 // 인형 그림만 이 비율로 줄여 그린다 (충돌체는 그대로 → 난이도·물리 불변). 충돌체 0.95 대비 그림이 5% 크던 것을 약 1.5% 로 줄여 집게·인형 표면 관통을 줄인다 (2026-10-25)
export const PRODUCT_LIN_DAMP = 1.2// 이동 감쇠 (클수록 폭신하게 멈춤 / 떨어지는 속도 상한 = 9.81 / 이 값)
export const PRODUCT_MAX_SPEED = 4.5 // 인형 속도 상한 (단위/초). 벽·집게에 맞고 날아가지 않게 매 단계 잘라냄
export const PRODUCT_MAX_SPIN = 9 // 회전 속도 상한 (rad/초)
// 접지 정지 회전 감쇠 (2026-12 v37): 바닥에 누운 인형이 제자리에서 뱅뱅 도는 현상을 막는다.
// 구형 충돌체는 접점이 '점'이라 제자리 회전(접촉 법선 둘레)에 마찰 제동이 걸리지 않고, Rapier 에는 구름·비틀림 저항이 없다.
// 그래서 거의 멈춘(선속도 < SPEED) 인형의 각속도만 단계마다 추가로 감쇠한다. 굴러가는 인형(선속도 큼)은 건드리지 않는다.
export const PRODUCT_REST_SPIN_SPEED = 0.2 // 이 선속도(m/s) 아래로 거의 멈춘 인형만 대상
// 매 물리 단계에 걸리는 정지 회전 감쇠. 게임은 1/60초 고정 스텝이라 지수 비율 1-exp(-DAMP·dt) ≈ DAMP·dt 로 근사한다
// (6 이면 9 rad/s 회전이 약 0.45초 만에 0.5 rad/s 로 죽는다).
export const PRODUCT_REST_SPIN_DAMP = 6
export const PRODUCT_TUNING = {
  mongle: { dens: 1, friction: 1.6, restitution: 0, angularDamping: 3.5 }, // 몽글곰: 둥글고 두툼 → 기본 잡기
  rabbit: { dens: 1.1, friction: 1.5, restitution: 0, angularDamping: 3.5 }, // 달토끼: 위로 솟은 귀 → 귀에 걸림
  magpie: { dens: 1.1, friction: 1.55, restitution: 0, angularDamping: 4 }, // 까봉이: 꼬리 쪽으로 무게가 쏠려 기울어짐
  songpyeon: { dens: 1.8, friction: 0.8, restitution: 0, angularDamping: 3.5 }, // 송편 말랑이: 납작하고 미끄러운 쿠션
  bokju: { dens: 1.5, friction: 1.6, restitution: 0, angularDamping: 3.5 }, // 복주머니 키링: 작고 가벼움, 위 고리에 집게 발을 걸 수 있음
  tiger: { dens: 1, friction: 1.4, restitution: 0, angularDamping: 4 }, // 까치호랑이 대장: 보스 대왕판(1.9배)은 부피 비례(6.9배)로 무거움
}

// ---------- 참고용 판정 (집게에 잡힌 개수) ----------
// 집게를 끝까지 올렸을 때 발 끝보다 1.0 아래까지, 집게 중심에서 HELD_RADIUS 안이면 "잡힘"으로 센다.
// 획득 판정은 출구 기준이고, 이 값은 상태 표시용이다.
export const HELD_LINE = HUB_TOP - 1.5 - 1.0
export const HELD_RADIUS = 1.0
// 벌어짐 밀침 줄이기 (2026-11-06): 하강 중 발이 인형에 얹혀 벌림 각도(CLAW_OPEN_ANGLE)보다 더 벌어지기 시작하면(SPLAY_START rad 부터) 내려가는 속도를 줄인다.
// SPLAY_END rad 이상 벌어지면 SPLAY_MIN_SPEED 배. 키네마틱 허브가 빠르게 눌러 발이 쐐기처럼 벌어지며 이웃 인형을 튕겨 내는 것을 완화
export const SPLAY_START = 0.05
export const SPLAY_END = 0.12 // 이만큼 벌어지면 SPLAY_MIN_SPEED 배
export const SPLAY_STOP = 0.5 // 이만큼 벌어지면 하강 멈춤 (0.5 = 사실상 끔: 0.18 로 멈추게 하면 보스 잡기 성공이 6→3 으로 줄었다)
export const SPLAY_MIN_SPEED = 0.25
// 4발 집게는 발이 4개라 같은 인형에서 벌어짐(ex) 감속이 3발과 다르게 걸린다. 하강·눌러내림 속도를 3발과 맞추려고 벌어짐 값에 곱한다 (2026-11-08 대표 지시, 한국 3판 12판 평균: 첫 접촉까지 3발 1.49초 / 4발 1.65→1.44, 접촉 뒤 1.34 / 1.14→1.27)
export const SPLAY_SCALE_4_DESCEND = 0.7 // 첫 접촉 전
export const SPLAY_SCALE_4_PRESS = 1.3 // 첫 접촉 뒤
