@echo off
chcp 65001 > nul
title 테스트 버전 서버 - 모든 스테이지 열림, 코인 무제한 (이 창을 닫으면 꺼집니다)

rem 공유폴더(\\...)에서는 node가 제대로 돌지 않아, 이 PC의 로컬 폴더로 복사한 뒤 거기서 실행한다
set "SRC=%~dp0"
if not "%SRC:~0,2%"=="\\" goto :local
set "RUN=%USERPROFILE%\work\gt"
echo 공유폴더에서 실행했습니다. 최신 파일을 %RUN% 로 복사합니다...
robocopy "%SRC%." "%RUN%" /E /XD node_modules android dist dist-test server .git /NFL /NDL /NJH /NJS /NP > nul
robocopy "%SRC%src" "%RUN%\src" /MIR /XD bin /NFL /NDL /NJH /NJS /NP > nul
pushd "%RUN%"
goto :start
:local
pushd "%~dp0"
:start
set "PATH=%USERPROFILE%\tools\nodejs\node-v24.21.0-win-x64;C:\Program Files\nodejs;%PATH%"

where node > nul 2> nul
if errorlevel 1 goto :nonode

if not exist "node_modules" (
  echo 처음 실행이라 필요한 파일을 설치합니다. 잠시 기다려 주세요...
  call npm.cmd install
)

echo.
echo 테스트 버전으로 빌드하는 중입니다... (출시용 dist 는 건드리지 않고 dist-test 에 만듭니다)
call npm.cmd run build:test
if errorlevel 1 goto :buildfail

echo.
echo ==============================================================
echo.
echo    [테스트 버전] 모든 스테이지가 열려 있고 코인이 줄지 않습니다. 왼쪽 아래 빨간 TEST 표시가 보이면 테스트 버전입니다.
echo.
echo    QR 안내 창이 열립니다. 아이폰 카메라로 QR을 찍으세요.
echo    (인터넷 임시 주소라 와이파이가 달라도 됩니다. 주소가 바뀌면 QR도 자동 갱신)
echo.
echo ==============================================================
echo.
echo  - 테스트 버전의 진행도와 코인은 일반 버전과 따로 저장됩니다(서로 영향 없음).
echo  - 아이폰 테스트 서버(start-phone-test.bat)와 동시에 켜지 마세요(터널이 겹칩니다). PC 에서는 http://localhost:4174/ 로 볼 수 있습니다.
echo  - 터널 주소를 아는 사람은 누구나 접속할 수 있으니 QR을 공유하지 마세요.
echo  - Windows 방화벽 창이 뜨면 "개인 네트워크"를 허용하세요.
echo  - Safari 공유 버튼 ^> "홈 화면에 추가"하면 앱처럼 전체 화면으로 실행됩니다.
echo  - 끝낼 때는 이 창을 닫으세요.
echo.

rem 방화벽을 거치지 않는 임시 인터넷 터널(Cloudflare)을 켠다. 주소는 tools\tunnel.log 에 기록된다
if exist "tools\tunnel.log" del "tools\tunnel.log"
if exist "tools\bin\cloudflared.exe" (
  start "터널" /min cmd /c "tools\bin\cloudflared.exe tunnel --no-autoupdate --url http://localhost:4174 > tools\tunnel.log 2>&1"
  echo 터널 주소를 받는 중입니다... 약 10초 걸립니다.
  timeout /t 10 /nobreak > nul
)

rem QR 감시기를 별도 창 없이 백그라운드로 켠다 (주소가 바뀌면 QR 자동 갱신)
start "QR 감시" /min cmd /c "node tools\qr-watch.mjs 4174"
timeout /t 2 /nobreak > nul
if exist "phone-test-qr.html" start "" "phone-test-qr.html"

call npx.cmd vite preview --outDir dist-test --host 0.0.0.0 --port 4174 --strictPort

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
