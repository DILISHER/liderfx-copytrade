@echo off
setlocal
chcp 65001 >nul
title LiderFX agent - to'xtatish
set "LOCK=%LOCALAPPDATA%\LiderFX\agent.lock"
if not exist "%LOCK%" (
  echo Agent ishlamayapti (lock fayli yo'q).
  pause
  exit /b 0
)
set /p PID=<"%LOCK%"
echo  Agent PID %PID% to'xtatilmoqda...
taskkill /PID %PID% /F >nul 2>&1
if errorlevel 1 (
  echo  Jarayon topilmadi - allaqachon to'xtagan.
) else (
  echo  To'xtatildi.
)
del "%LOCK%" >nul 2>&1
echo.
echo  Eslatma: ochiq MT5 oynalari qo'lda yopiladi.
pause
