@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0.."

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  [X] Node.js topilmadi.
  echo      https://nodejs.org saytidan LTS versiyani ornating,
  echo      keyin bu faylni qayta bosing.
  echo.
  pause
  exit /b 1
)

if not exist "%LOCALAPPDATA%\LiderFX" mkdir "%LOCALAPPDATA%\LiderFX"
set "CFG=%LOCALAPPDATA%\LiderFX\relay.env"

if not exist "%CFG%" (
  echo  [i] Birinchi ishga tushirish: secret yaratilmoqda...
  node scripts\relay-env.mjs "%CFG%" >nul
  if errorlevel 1 (
    echo  [X] Secret yaratilmadi.
    pause
    exit /b 1
  )
)

for /f "usebackq tokens=1,* delims==" %%A in ("%CFG%") do set "%%A=%%B"
if "%MT5_WEBHOOK_SECRET%"=="" (
  echo  [X] relay.env ichida secret yoq.
  pause
  exit /b 1
)

set "DRY_RUN=true"
set "ENABLE_LIVE_TRADING=false"
set "PORT=8791"

echo.
echo  ============================================
echo   LiderFX relay
echo  ============================================
echo   Manzil : http://localhost:%PORT%
echo   Secret : %MT5_WEBHOOK_SECRET%
echo   Rejim  : DRY_RUN - order yuborilmaydi
echo.
echo   Bu oynani YOPMANG. Toxtatish: Ctrl+C
echo  ============================================
echo.

node server\mt5-copy.mjs

echo.
echo  Relay toxtadi.
pause
