// 헤드리스 캡처·테스트 도구들이 공용으로 쓰는 브라우저 실행 파일 경로 찾기.
// 여러 OS/머신에서 그대로 동작하도록 후보를 순서대로 찾는다. 환경변수로 덮어쓸 수 있다.
import { existsSync, readdirSync } from 'node:fs'
import { homedir, platform } from 'node:os'
import { join } from 'node:path'

export function findBrowserExecutable() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH

  const home = homedir()
  const candidates = []

  if (platform() === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      // Hermes 에이전트가 쓰는 번들 Chromium (이 머신 전용 경로, 다른 머신엔 없을 수 있음)
      ...findHermesChromium(home),
    )
  } else if (platform() === 'win32') {
    candidates.push(
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    )
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/microsoft-edge',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
    )
  }

  for (const c of candidates) {
    if (existsSync(c)) return c
  }
  throw new Error(
    '헤드리스 브라우저를 찾지 못했어요. Chrome/Edge/Chromium 을 설치하거나 CHROME_PATH 환경변수로 실행 파일 경로를 지정하세요.\n' +
      '시도한 경로: ' + candidates.join(', ')
  )
}

// Hermes 에이전트 번들 Chromium(~/.hermes/tools/chromium-*/...) 자동 탐색 — 있으면 쓰고, 없으면 무시
function findHermesChromium(home) {
  try {
    const toolsDir = join(home, '.hermes', 'tools')
    if (!existsSync(toolsDir)) return []
    return readdirSync(toolsDir)
      .filter((d) => d.startsWith('chromium-'))
      .map((d) => join(toolsDir, d, 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'))
  } catch {
    return []
  }
}
