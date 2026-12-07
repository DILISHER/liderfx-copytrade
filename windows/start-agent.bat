@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title LiderFX PC agent
cd /d "%~dp0.."

echo.
echo  ============================================
echo   LiderFX PC agent (kompyuter = mini-VPS)
echo  ============================================
echo.
echo  Bu oyna ochiq turganda telefonda ulangan MT5
echo  hisoblar avtomatik ochiladi. Oynani YOPMANG.
echo  Kompyuter uxlab qolsa yoki o'chsa - kopiya to'xtaydi.
echo.

REM --- Node.js ---
set "NODE=node"
where node >nul 2>nul
if not errorlevel 1 goto havenode
if exist "%ProgramFiles%\nodejs\node.exe" (
  set "NODE=%ProgramFiles%\nodejs\node.exe"
  goto havenode
)
echo  Node.js topilmadi. O'rnatish uchun Windows ruxsat so'raydi (Yes bosing).
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\install-node.ps1"
where node >nul 2>nul
if not errorlevel 1 goto havenode
if exist "%ProgramFiles%\nodejs\node.exe" (
  set "NODE=%ProgramFiles%\nodejs\node.exe"
  goto havenode
)
echo  [X] Node.js o'rnatilmadi. https://nodejs.org dan LTS o'rnating.
pause
exit /b 1

:havenode
if not exist "%LOCALAPPDATA%\LiderFX" mkdir "%LOCALAPPDATA%\LiderFX"
set "CFG=%LOCALAPPDATA%\LiderFX\agent.env"

REM --- Agent token (faqat birinchi marta) ---
if exist "%CFG%" (
  for /f "usebackq tokens=1,* delims==" %%A in ("%CFG%") do set "%%A=%%B"
)
if "%MT5_AGENT_TOKEN%"=="" (
  echo.
  echo  Render saytida: Environment -^> MT5_AGENT_TOKEN
  echo  qiymatini shu yerga qo'ying (ko'rinmaydi).
  echo.
  set /p MT5_AGENT_TOKEN=Agent token: 
  if "!MT5_AGENT_TOKEN!"=="" (
    echo  [X] Token kerak.
    pause
    exit /b 1
  )
)

REM --- MT5 terminal64.exe ---
if "%MT5_TERMINAL%"=="" (
  for %%P in ("%ProgramFiles%\MetaTrader 5\terminal64.exe" "%ProgramFiles(x86)%\MetaTrader 5\terminal64.exe") do (
    if exist %%P set "MT5_TERMINAL=%%~P"
  )
)
if "%MT5_TERMINAL%"=="" (
  for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "Get-ChildItem -Path 'C:\Program Files','C:\Program Files (x86)' -Recurse -Filter terminal64.exe -ErrorAction SilentlyContinue ^| Select-Object -First 1 -ExpandProperty FullName"`) do set "MT5_TERMINAL=%%P"
)
if "%MT5_TERMINAL%"=="" (
  echo.
  echo  MT5 topilmadi. MT5 ni o'rnating, keyin terminal64.exe
  echo  yo'lini yozing, masalan:
  echo  C:\Program Files\MetaTrader 5\terminal64.exe
  echo.
  set /p MT5_TERMINAL=terminal64.exe yo'li: 
)

REM --- Saqlash ---
> "%CFG%" (
  echo MT5_AGENT_TOKEN=!MT5_AGENT_TOKEN!
  echo MT5_TERMINAL=!MT5_TERMINAL!
)

echo.
echo  ============================================
echo   API     : https://liderfx-copytrade-backend.onrender.com
echo   Terminal: !MT5_TERMINAL!
echo   Rejim   : HAQIQIY (terminal ochiladi)
echo  ============================================
echo.
echo  Tekshirish: telefonda Mini App -^> Menyu -^> MT5 hisob
echo  holati "Ishlayapti" bo'ladi.
echo.

"%NODE%" vps\agent.mjs

echo.
echo  Agent to'xtadi.
pause
