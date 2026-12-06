@echo off
REM SP preview — Angular dev server on http://localhost:4200
REM
REM Node MUST be v22.23.3 (see CLAUDE.md): the system Node 26 crashes Angular
REM with ERR_WORKER_OUT_OF_MEMORY. fnm keeps the per-version install here.
REM
REM Do not rely on a globally activated fnm shell / PATH inheritance: a
REM desktop shortcut runs cmd.exe with a fresh environment.

setlocal

set "NODE_DIR=%APPDATA%\fnm\node-versions\v22.23.3\installation"
if not exist "%NODE_DIR%\node.exe" (
  echo.
  echo [start-preview] Node v22.23.3 not found at:
  echo   %NODE_DIR%
  echo Install it with:  fnm install 22.23.3
  echo.
  pause
  exit /b 1
)

set "PATH=%NODE_DIR%;%PATH%"
set "NODE_OPTIONS=--max-old-space-size=6144"
set "E2E_BASE_URL=http://localhost:4200"

cd /d "%~dp0"

echo [start-preview] Node: %NODE_DIR%
echo [start-preview] Starting ng serve on http://localhost:4200 ...
echo.

REM `call` so the batch window stays open and shows build errors.
call npm run startFrontend

echo.
echo [start-preview] ng serve exited. Press any key to close.
pause >nul
