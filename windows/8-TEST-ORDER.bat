@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0.."
title LiderFX - sinov orderi
set "CFG=%LOCALAPPDATA%\LiderFX\agent.env"

echo.
echo  ============================================
echo   Sinov orderi: follower hisobda 0.01 lot
echo  ============================================
echo.

if not exist "%CFG%" (
  echo  [X] agent.env yo'q. Avval windows\1-OCHISH.bat ni ishga tushiring.
  pause
  exit /b 1
)
for /f "usebackq tokens=1,* delims==" %%A in ("%CFG%") do set "%%A=%%B"

set "NODE=node"
where node >nul 2>nul
if errorlevel 1 set "NODE=%ProgramFiles%\nodejs\node.exe"

"%NODE%" vps\agent.mjs --test-order auto
echo.
echo  Natijani (JSON qatorlarini) menga yuboring.
pause
