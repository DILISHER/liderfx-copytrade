@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0.."
title LiderFX - tekshirish
set "NODE=node"
where node >nul 2>nul
if errorlevel 1 set "NODE=%ProgramFiles%\nodejs\node.exe"

echo.
echo  ============================================
echo   LiderFX agent - tekshirish (sinov)
echo  ============================================
echo.
echo  Papka: %CD%
echo.

set "CFG=%LOCALAPPDATA%\LiderFX\agent.env"
if not exist "%CFG%" (
  echo  [X] agent.env topilmadi: %CFG%
  echo      Demak 1-OCHISH.bat oxirigacha bajarilmagan.
  echo      Uni qayta ishga tushiring.
  echo.
  pause
  exit /b 1
)

for /f "usebackq tokens=1,* delims==" %%A in ("%CFG%") do set "%%A=%%B"

if "%MT5_AGENT_TOKEN%"=="" (
  echo  [X] Token bo'sh. 1-OCHISH.bat ni qayta ishga tushiring.
  pause
  exit /b 1
)
if "%MT5_TERMINAL%"=="" (
  echo  [X] MT5 yo'li bo'sh. 1-OCHISH.bat ni qayta ishga tushiring.
  pause
  exit /b 1
)

echo  Token : %MT5_AGENT_TOKEN:~0,4%... (qolgani yashirin)
echo  MT5   : %MT5_TERMINAL%
echo.
echo  Backendga ulanib ko'rilmoqda (terminal ochilmaydi)...
echo.

"%NODE%" vps\agent.mjs --once --dry-run

echo.
echo  ============================================
if errorlevel 1 (
  echo   XATO. Yuqoridagi qatorlarni yuboring.
) else (
  echo   OK. Endi windows\6-AGENT-QOLDA.bat ni ishga tushiring.
)
echo  ============================================
echo.
echo  Oynani yopmang - natijani o'qib, menga yuboring.
pause
