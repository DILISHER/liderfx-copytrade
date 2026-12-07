@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0.."
title LiderFX - ornatish
echo.
echo  Kompyuterni mini-VPS qilish ustaxonasi ochilmoqda...
echo  Savollarga javob bering, qolganini u o'zi qiladi.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\pc-wizard.ps1"
if errorlevel 1 (
  echo.
  echo  [X] Xato bilan tugadi. Yuqoridagi qatorlarni nusxalab yuboring.
  pause
)
