@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0.."
title LiderFX MT5 relay

set "NODE=node"
where node >nul 2>nul
if not errorlevel 1 goto havenode
if exist "%ProgramFiles%\nodejs\node.exe" (
  set "NODE=%ProgramFiles%\nodejs\node.exe"
  goto havenode
)

echo.
echo  Node.js topilmadi. O'rnatish uchun Windows ruxsat so'raydi (Yes bosing).
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\install-node.ps1"
where node >nul 2>nul
if not errorlevel 1 goto havenode
if exist "%ProgramFiles%\nodejs\node.exe" (
  set "NODE=%ProgramFiles%\nodejs\node.exe"
  goto havenode
)
echo.
echo  [X] Node.js o'rnatilmadi.
echo      https://nodejs.org saytidan LTS versiyani qo'lda o'rnating.
pause
exit /b 1

:havenode
if not exist "%LOCALAPPDATA%\LiderFX" mkdir "%LOCALAPPDATA%\LiderFX"
set "CFG=%LOCALAPPDATA%\LiderFX\relay.env"

if not exist "%CFG%" (
  echo  Birinchi ishga tushirish: secret yaratilmoqda...
  "%NODE%" scripts\relay-env.mjs "%CFG%" >nul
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
set "HOST=127.0.0.1"

echo.
echo  ============================================
echo   LiderFX relay tayyor
echo  ============================================
echo   Manzil : http://localhost:%PORT%
echo   Secret : %MT5_WEBHOOK_SECRET%
echo   Rejim  : DRY_RUN - order yuborilmaydi
echo.
echo   Bu oynani YOPMANG. Toxtatish: Ctrl+C
echo  ============================================
echo.

"%NODE%" server\mt5-copy.mjs

echo.
echo  Relay toxtadi.
pause
