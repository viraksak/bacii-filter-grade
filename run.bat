@echo off
title Bac ii filter by SAK - Web App
echo Starting Bac ii filter by SAK...
cd /d "%~dp0"

:: Auto-release port 8000 if occupied by a previous session
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8000 " ^| findstr "LISTENING"') do (
    echo Freeing port 8000 from previous instance (PID %%a)...
    taskkill /F /PID %%a >nul 2>&1
)

python run_app.py
pause
