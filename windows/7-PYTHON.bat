@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0.."
title LiderFX - Python ornatish
echo.
echo  Python + MetaTrader5 paketi ornatiladi.
echo  Windows ruxsat so'rasa: Yes bosing.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\install-python.ps1"
echo.
pause
