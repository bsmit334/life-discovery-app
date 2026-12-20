@echo off
title Life Discovery App (local)
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js isn't installed yet. It's free and takes about 2 minutes.
  echo Opening the download page now. Install the "LTS" version, then double-click start.bat again.
  start https://nodejs.org/en/download
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing for the first time. This takes a minute or two...
  call npm install
  if errorlevel 1 ( echo Install failed. & pause & exit /b 1 )
)

if not exist .next\BUILD_ID (
  echo Building the app...
  call npm run build
  if errorlevel 1 ( echo Build failed. & pause & exit /b 1 )
)

echo.
echo  The app is starting at http://localhost:3000
echo  Keep this window open while you use it. Close it to stop the app.
echo.
start "" cmd /c "timeout /t 4 >nul & start http://localhost:3000"
call npm run start
pause
