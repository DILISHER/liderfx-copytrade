@echo off
setlocal
chcp 65001 >nul
title LiderFX agent - log
set "LOG=%LOCALAPPDATA%\LiderFX\agent.log"
if not exist "%LOG%" (
  echo Log hali yo'q. Avval windows\1-OCHISH.bat ni ishga tushiring.
  pause
  exit /b 1
)
echo  Log: %LOG%
echo  Yangi satrlar avtomatik chiqadi. Yopish: Ctrl+C
echo.
powershell -NoProfile -Command "Get-Content -Path '%LOG%' -Tail 40 -Wait"
