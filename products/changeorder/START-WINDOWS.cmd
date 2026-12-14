@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js LTS is needed for this local launcher. See START-HERE.md.
  pause
  exit /b 1
)
node serve.mjs
pause
