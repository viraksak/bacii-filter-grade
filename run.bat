@echo off
title Bac ii filter by SAK - Web App
echo Starting Bac ii filter by SAK...
cd /d "%~dp0"

set "PY_CMD="
if exist ".venv\Scripts\python.exe" (
    set "PY_CMD=.venv\Scripts\python.exe"
) else if exist "%LocalAppData%\Programs\Python\Python311\python.exe" (
    "%LocalAppData%\Programs\Python\Python311\python.exe" -c "import fitz, fastapi" >nul 2>&1
    if not errorlevel 1 set "PY_CMD=%LocalAppData%\Programs\Python\Python311\python.exe"
)

if not defined PY_CMD (
    where py >nul 2>&1
    if not errorlevel 1 (
        py -3.11 -c "import fitz, fastapi" >nul 2>&1
        if not errorlevel 1 set "PY_CMD=py -3.11"
    )
)

if not defined PY_CMD set "PY_CMD=python"

%PY_CMD% run_app.py %*
pause
