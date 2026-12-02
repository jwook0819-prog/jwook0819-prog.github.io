// 로딩 진행 연결 고리: game.js 가 불러와질 때 단계마다 boot.step(이름) 을 부른다. app.js 가 진행 막대에 연결한다.
// (await 로 한 프레임 쉬어 주어야 막대가 움직이는 모습이 그려진다)
export const boot = {
  step: async () => {},
}
