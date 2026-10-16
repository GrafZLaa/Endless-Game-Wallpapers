@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Launch.ps1" -Scenario yamato45 -Camera side -Vessel yamato
if errorlevel 1 pause
