@echo off
chcp 65001 > nul
title 아이폰 테스트 서버 (이 창을 닫으면 꺼집니다)

rem 이 파일이 있는 game 폴더로 이동
pushd "%~dp0"
set "PATH=%USERPROFILE%\tools\nodejs\node-v24.21.0-win-x64;C:\Program Files\nodejs;%PATH%"

where node > nul 2> nul
if errorlevel 1 goto :nonode

if not exist "node_modules" (
  echo 처음 실행이라 필요한 파일을 설치합니다. 잠시 기다려 주세요...
  call npm.cmd install
)

echo.
echo 테스트용(흔들림 조절 패널 포함)으로 빌드하는 중입니다...
call npm.cmd run build:phonetest
if errorlevel 1 goto :buildfail

echo.
echo ==============================================================
echo.
echo    QR 안내 창이 열립니다. 아이폰 카메라로 QR을 찍으세요.
echo    (인터넷 임시 주소라 와이파이가 달라도 됩니다. 주소가 바뀌면 QR도 자동 갱신)
echo.
echo ==============================================================
echo.
echo  - 터널 주소를 아는 사람은 누구나 접속할 수 있으니 QR을 공유하지 마세요.
echo  - Windows 방화벽 창이 뜨면 "개인 네트워크"를 허용하세요.
echo  - Safari 공유 버튼 ^> "홈 화면에 추가"하면 앱처럼 전체 화면으로 실행됩니다.
echo  - 끝낼 때는 이 창을 닫으세요.
echo.

rem 방화벽을 거치지 않는 임시 인터넷 터널(Cloudflare)을 켠다. 주소는 tools\tunnel.log 에 기록된다
if exist "tools\tunnel.log" del "tools\tunnel.log"
if exist "tools\bin\cloudflared.exe" (
  start "터널" /min cmd /c "tools\bin\cloudflared.exe tunnel --no-autoupdate --url http://localhost:4173 > tools\tunnel.log 2>&1"
  echo 터널 주소를 받는 중입니다... 약 10초 걸립니다.
  timeout /t 10 /nobreak > nul
)

rem QR 감시기를 별도 창 없이 백그라운드로 켠다 (주소가 바뀌면 QR 자동 갱신)
start "QR 감시" /min cmd /c "node tools\qr-watch.mjs 4173"
timeout /t 2 /nobreak > nul
if exist "%~dp0phone-test-qr.html" start "" "%~dp0phone-test-qr.html"

call npx.cmd vite preview --host 0.0.0.0 --port 4173 --strictPort

rem 서버가 끝나면 터널과 QR 감시기도 같이 끈다
taskkill /im cloudflared.exe /f > nul 2> nul
taskkill /fi "WINDOWTITLE eq QR 감시*" /f > nul 2> nul
pause
exit /b 0

:buildfail
echo.
echo [오류] 빌드에 실패했습니다. 위 메시지를 개발자에게 알려 주세요.
pause
exit /b 1

:nonode
echo.
echo [오류] Node.js를 찾을 수 없습니다. Node.js LTS를 설치한 뒤 다시 실행하세요.
echo.
pause
exit /b 1
