@echo off
chcp 65001 > nul
title 인형뽑기 게임 서버 (이 창을 닫으면 게임이 꺼집니다)

rem 이 파일이 있는 game 폴더로 이동
cd /d "%~dp0"

rem Node가 PATH에 없을 때를 대비해 설치 경로를 붙인다
set "PATH=%USERPROFILE%\tools\nodejs\node-v24.21.0-win-x64;C:\Program Files\nodejs;%PATH%"

where node > nul 2> nul
if errorlevel 1 goto :nonode

if not exist "node_modules" (
  echo 처음 실행이라 필요한 파일을 설치합니다. 잠시 기다려 주세요...
  call npm.cmd install
)

echo.
echo 게임을 켜는 중입니다. 잠시 후 브라우저가 자동으로 열립니다.
echo 끝낼 때는 이 창을 닫으세요.
echo.
call npm.cmd run dev -- --open
pause
exit /b 0

:nonode
echo.
echo [오류] Node.js를 찾을 수 없습니다. Node.js LTS를 설치한 뒤 다시 실행하세요.
echo.
pause
exit /b 1
