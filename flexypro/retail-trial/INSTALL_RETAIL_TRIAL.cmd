@echo off
setlocal
title ALOSTORA GSM FLEXY PRO - Retail Trial
set "APPDIR=%LOCALAPPDATA%\ALOSTORA TECHNOLOGIE\GSM FLEXY PRO Trial"
set "APPFILE=%APPDIR%\ALOSTORA_GSM_FLEXY_PRO_Trial.html"
if not defined LOCALAPPDATA goto failed
if not exist "%APPDIR%" mkdir "%APPDIR%"
if not exist "%APPDIR%" goto failed
copy /Y "%~dp0ALOSTORA_GSM_FLEXY_PRO_Retail_Trial.html" "%APPFILE%" >nul
if errorlevel 1 goto failed
powershell.exe -NoProfile -NonInteractive -Command "try { $shell = New-Object -ComObject WScript.Shell; $shortcut = $shell.CreateShortcut([IO.Path]::Combine([Environment]::GetFolderPath('DesktopDirectory'), 'ALOSTORA GSM FLEXY PRO - Trial.lnk')); $shortcut.TargetPath = $env:APPFILE; $shortcut.WorkingDirectory = $env:APPDIR; $shortcut.Description = 'ALOSTORA retail trial - simulation only'; $shortcut.Save() } catch { exit 1 }"
if errorlevel 1 echo Desktop shortcut was not created. Open the installed HTML file.
start "" "%APPFILE%"
echo Trial installed. All transactions are simulations. No modem or real recharge.
exit /b 0
:failed
echo Installation failed. Open the HTML file directly after extracting the ZIP.
pause
exit /b 1
