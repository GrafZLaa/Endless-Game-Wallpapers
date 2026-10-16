@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Launch.ps1" -Scenario may24 -Camera formation
if errorlevel 1 pause
