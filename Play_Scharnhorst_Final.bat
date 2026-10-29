@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Launch.ps1" -Scenario scharnhorstLast -Camera finalOverview -Vessel scharnhorst
if errorlevel 1 pause
