@echo off
cd /d "%~dp0"
echo Starting TOEIC server...
powershell -ExecutionPolicy Bypass -File "%~dp0start-server.ps1"
pause
