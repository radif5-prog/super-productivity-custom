@echo off
REM SP preview with a debuggable Chrome — devtools on port 9222.
REM
REM Closes the running Chrome first: a second Chrome started on the same
REM profile cannot open the debugging port (it hands the URL to the existing
REM instance and exits). Then relaunches with --remote-debugging-port.
REM
REM Used together with tests / CDP scripts that attach to 127.0.0.1:9222.
REM The app itself is NOT started here — run "SP-превью" first.

setlocal

set "CHROME=C:\Program Files\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" (
  echo [chrome-debug] Chrome not found at %CHROME%
  pause
  exit /b 1
)

echo [chrome-debug] Closing running Chrome ...
taskkill /IM chrome.exe /F >nul 2>&1
REM Give Chrome a moment to release the profile lock.
timeout /t 2 /nobreak >nul

echo [chrome-debug] Starting Chrome with devtools on 127.0.0.1:9222
start "" "%CHROME%" --remote-debugging-port=9222 "http://localhost:4200"

echo [chrome-debug] Check with: http://127.0.0.1:9222/json/version
timeout /t 3 /nobreak >nul
