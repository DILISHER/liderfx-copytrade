@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0.."

set "ROLE=trader"
set /p ROLE=Kim uchun? trader yoki copier [trader]: 
if "%ROLE%"=="" set "ROLE=trader"

echo.
echo  EA ornatilmoqda (rol: %ROLE%)...
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\mt5-vps-setup.ps1" -Role %ROLE%
echo.
pause
