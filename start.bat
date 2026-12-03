@echo off
cd /d "%~dp0"

if not exist "node_modules" (
  echo Installing dependencies...
  call npm.cmd install
  if errorlevel 1 (
    echo Failed to install dependencies.
    pause
    exit /b 1
  )
)

echo Starting ClassLedger...
call npm.cmd run dev -- --open
if errorlevel 1 (
  echo Server exited with an error.
  pause
)
