// 서버 연결 상태 (읽기 전용으로 여러 파일이 본다). 값은 sync.js 가 채운다.
export const srv = {
  ready: false, // bootstrap 에 한 번이라도 성공했는가 (실패면 마지막 기기 캐시로 표시만, 코인 행동은 막는다)
  blocked: null, // null | 'maintenance' | 'upgrade'
  notice: null, // config.notice (문자열 또는 {ko,en})
  testUnlimited: false, // dev 서버의 무제한 모드 (테스트 빌드 UI 용)
  rev: 0, // 마지막으로 반영한 서버 지갑 버전 (오래된 응답이 새 값을 덮지 않게)
}