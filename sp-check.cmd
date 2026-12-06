@echo off
REM SP check — isolate a run from your real app data, so comparisons and
REM imports never touch %APPDATA%\superProductivity.
REM
REM Starts Chrome on a dedicated profile (SP-Check-Profile, devtools on
REM 9222) against the dev server, and prints where to import the reference
REM backup by hand. The profile is separate, so the import must be done in
REM the app: Settings -> Sync & backup -> Import backup.

setlocal

set "CHROME=C:\Program Files\Google\Chrome\Application\chrome.exe"
set "PROFILE_ROOT=%LOCALAPPDATA%\SP-Check-Profile"
set "BACKUP=%~dp0.tmp\probes\backup-before-compare.json"

if not exist "%CHROME%" (
  echo [sp-check] Chrome not found at %CHROME%
  pause
  exit /b 1
)

echo [sp-check] Closing running Chrome ...
taskkill /IM chrome.exe /F >nul 2>&1
timeout /t 2 /nobreak >nul

if exist "%PROFILE_ROOT%" (
  echo [sp-check] Reusing isolated profile: %PROFILE_ROOT%
) else (
  echo [sp-check] Creating isolated profile: %PROFILE_ROOT%
)

echo [sp-check] Starting Chrome on the check profile, devtools on 9222
start "" "%CHROME%" --remote-debugging-port=9222 --user-data-dir="%PROFILE_ROOT%" "http://localhost:4200"

if exist "%BACKUP%" (
  echo.
  echo [sp-check] Reference backup is ready: %BACKUP%
  echo [sp-check] Import it in the app: Settings -^> Sync ^& backup -^> Import backup
) else (
  echo.
  echo [sp-check] NOTE: reference backup missing at %BACKUP%
  echo [sp-check] Create one with Settings -^> Sync ^& backup -^> Export backup
)
echo.
timeout /t 5 /nobreak >nul
