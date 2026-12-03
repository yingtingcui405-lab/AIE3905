@echo off
setlocal
cd /d "%~dp0"
if not exist "deployment\manage.py" (
  echo Run this file from the AIE3905 project folder.
  pause
  exit /b 1
)
where wsl.exe >nul 2>nul
if errorlevel 1 (
  echo Windows startup requires WSL2 and Docker Desktop WSL integration.
  pause
  exit /b 1
)
for /f "delims=" %%i in ('wsl.exe wslpath -a "%CD%"') do set "WSL_ROOT=%%i"
if not defined WSL_ROOT (
  echo Could not map this folder into WSL2.
  pause
  exit /b 1
)
wsl.exe bash -lc "cd '%WSL_ROOT%' && test -x .venv/bin/python && .venv/bin/python deployment/launch.py --no-browser"
if errorlevel 1 (
  pause
  exit /b 1
)
start "" "http://localhost:8091/customer"
