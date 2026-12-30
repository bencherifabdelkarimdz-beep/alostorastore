@echo off
setlocal
cd /d "%~dp0"
set "OUT=%LOCALAPPDATA%\ALOSTORA\FlexyNativePilot-bin"
if not exist "%OUT%" mkdir "%OUT%"
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (
  echo Microsoft .NET Framework 4.x compiler not found.
  echo Install the official compatible .NET Framework and run again.
  pause
  exit /b 1
)
echo Building ALOSTORA GSM FLEXY PRO - native Windows field pilot...
"%CSC%" /nologo /utf8output /codepage:65001 /optimize+ /target:winexe /platform:anycpu /out:"%OUT%\AlostoraGSMFlexyPro-NativePilot.new.exe" /reference:System.dll /reference:System.Core.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll /reference:System.Xml.dll /reference:System.Management.dll "%~dp0Core.cs" "%~dp0Program.cs"
if errorlevel 1 goto fail
start "" /wait "%OUT%\AlostoraGSMFlexyPro-NativePilot.new.exe" --self-test
if errorlevel 1 (
  echo Self-test failed. Program will not run.
  goto fail
)
move /y "%OUT%\AlostoraGSMFlexyPro-NativePilot.new.exe" "%OUT%\AlostoraGSMFlexyPro-NativePilot.exe" >nul
if errorlevel 1 goto fail
start "" "%OUT%\AlostoraGSMFlexyPro-NativePilot.exe"
exit /b 0
:fail
echo Build or validation failed. Please close older pilot instances and send the error to ALOSTORA.
pause
exit /b 1
