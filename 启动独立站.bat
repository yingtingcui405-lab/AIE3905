@echo off
setlocal
cd /d "%~dp0"
where wsl.exe >nul 2>nul
if errorlevel 1 (
  echo Install WSL2 and enable Docker Desktop WSL integration first.
  pause
  exit /b 1
)
rem Pass the working directory directly to WSL; no shell interpolation.
wsl.exe --cd "%CD%" --exec bash deployment/start.sh --no-browser
if errorlevel 1 (
  echo Startup did not complete. Read the message above and deployment/README.md.
  pause
  exit /b 1
)
set "GDSTAR_URL=http://localhost:8091/"
if exist "deployment\state\website-url.txt" set /p GDSTAR_URL=<"deployment\state\website-url.txt"
start "" "%GDSTAR_URL%"
