@echo off
REM SP npm install — refresh node_modules against package-lock.json
REM
REM WHEN: only after package.json / package-lock.json changed (upstream
REM merge, dependency bump, or a damaged node_modules). Not needed for
REM ordinary src/ edits.
REM
REM Node MUST be v22.23.3 (see CLAUDE.md / .nvmrc): the system Node 26
REM crashes Angular with ERR_WORKER_OUT_OF_MEMORY. A desktop shortcut runs
REM cmd.exe with a fresh environment, so the version is pinned here rather
REM than inherited from the shell.
REM
REM Note: `npm run install` does NOT exist — it is plain `npm install`.

setlocal

set "NODE_DIR=%APPDATA%\fnm\node-versions\v22.23.3\installation"
if not exist "%NODE_DIR%\node.exe" (
  echo.
  echo [npm-install] Node v22.23.3 not found at:
  echo   %NODE_DIR%
  echo Install it with:  fnm install 22.23.3
  echo.
  pause
  exit /b 1
)

set "PATH=%NODE_DIR%;%PATH%"
set "NODE_OPTIONS=--max-old-space-size=6144"

cd /d "%~dp0"

echo [npm-install] Node: %NODE_DIR%
for /f "delims=" %%v in ('node -v') do echo [npm-install] node %%v
echo [npm-install] Running npm install ...
echo.

rem Snapshot the lockfile before installing: `npm install` legitimately
rem rewrites it when dependencies changed, and that change has to survive.
git diff --quiet -- package-lock.json 2>nul
set "LOCK_DIRTY_BEFORE=%ERRORLEVEL%"

call npm install --no-audit --no-fund
set "RESULT=%ERRORLEVEL%"

rem On this machine npm also drops the `libc` fields of the optional native
rem packages, which is noise, not a dependency change. Restore the lockfile only
rem when nothing else changed besides that: if `npm install` produced a real
rem dependency update, the checkout above is skipped and the diff stays.
if "%RESULT%"=="0" (
  git diff --quiet -- package-lock.json 2>nul
  if errorlevel 2 (
    echo [npm-install] NOTE: git unavailable - package-lock.json left as npm wrote it.
  ) else (
    if errorlevel 1 (
      node tools/sp-lock-noise-check.js
      if errorlevel 1 (
        echo [npm-install] package-lock.json changed for real - keeping it.
      ) else (
        git checkout -- package-lock.json
        echo [npm-install] package-lock.json: only libc noise, restored.
      )
    )
  )
)

echo.
if "%RESULT%"=="0" (
  echo [npm-install] DONE - node_modules up to date.
) else (
  echo [npm-install] FAILED with code %RESULT% - read the output above.
)
echo.
pause
