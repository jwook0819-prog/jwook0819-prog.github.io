// 실시간으로 바꿀 수 있는 흔들림 값. 기본값은 config.js 의 SWAY_* 와 같다.
// 출시 빌드에는 조절 패널(tunePanel.js)이 들어가지 않으므로 이 값은 항상 기본값 그대로다.
import { SWAY_PERIOD, SWAY_DAMP, SWAY_DROP_DAMP, SWAY_CARRY_DAMP, SWAY_MAX_ANGLE, SWAY_GAIN } from './config.js?v=15'

export const TUNE_DEFAULTS = {
  period: SWAY_PERIOD, // 흔들림 주기(초) = 스프링 강도 (짧을수록 뻣뻣하고 빠름)
  damp: SWAY_DAMP, // 감쇠: 이동·정지
  dropDamp: SWAY_DROP_DAMP, // 감쇠: 하강 중
  carryDamp: SWAY_CARRY_DAMP, // 감쇠: 잡고 옮길 때
  maxAngle: SWAY_MAX_ANGLE, // 최대 흔들림 각도(rad). 허브 이동 상한도 이 각도에 비례해 같이 바뀐다
  gain: SWAY_GAIN, // 관성 세기: 캐리지 가속 → 흔들림 전달 배율
  bend: 1, // 스프링 휘는 정도 (그림만)
  tilt: 1, // 허브 기울기 배율
}
export const TUNE = { ...TUNE_DEFAULTS }
// 최대 각도 변경 시 허브 이동 상한 배율
export const angleScale = () => TUNE.maxAngle / SWAY_MAX_ANGLE
