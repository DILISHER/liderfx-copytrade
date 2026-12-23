@echo off
setlocal
chcp 65001 >nul
title LiderFX - ornatish
set "URL=https://liderfx-copytrade-backend.onrender.com/downloads/liderfx-mt5-windows.zip"
set "DEST=%LOCALAPPDATA%\LiderFX\app"

echo.
echo  ============================================
echo   LiderFX ornatilmoqda
echo  ============================================
echo.
echo  Bu oyna o'zi ishlaydi. Yopmang.
echo  Sizdan faqat: ruxsat (Yes) va token.
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $lock=Join-Path $env:LOCALAPPDATA 'LiderFX\agent.lock'; if (Test-Path $lock) { $agentPid = Get-Content $lock; Stop-Process -Id $agentPid -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 2 }; Get-Process terminal64 -ErrorAction SilentlyContinue | Where-Object { $_.Path -like ($env:LOCALAPPDATA + '\LiderFX\terminals\*') } | Stop-Process -Force -ErrorAction SilentlyContinue; $tmp=Join-Path $env:TEMP 'liderfx.zip'; Invoke-WebRequest -Uri '%URL%' -OutFile $tmp -UseBasicParsing; if (Test-Path '%DEST%') { Remove-Item '%DEST%' -Recurse -Force -ErrorAction SilentlyContinue }; Expand-Archive -Path $tmp -DestinationPath '%DEST%' -Force; Remove-Item $tmp -Force"

if errorlevel 1 goto fail
start "" "%DEST%\liderfx-mt5-windows\windows\1-OCHISH.bat"
exit /b 0

:fail
echo.
echo  [X] Yuklab bo'lmadi. Internetni tekshirib, qayta bosing.
pause
