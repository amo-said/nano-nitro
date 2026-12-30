@echo off
cd /d "%~dp0"

rem If the game server is already running, just open the game in the browser.
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://localhost:5173/ | Out-Null; exit 0 } catch { exit 1 }"
if %errorlevel%==0 (
  echo The game is already running - opening it in your browser.
  start "" http://localhost:5173/
  exit /b 0
)

if not exist node_modules call npm install
call npm run dev
