@echo off
chcp 65001 >nul
title جسر المودم - GSM Flexy Pro
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0flexy-bridge.ps1"
echo.
echo (توقّف الجسر) اضغط اي زر للاغلاق
pause >nul
