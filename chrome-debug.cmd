@echo off
REM SP preview with a debuggable Chrome — devtools on port 9222.
REM
REM WARNING: this kills EVERY chrome.exe, including your normal browsing
REM windows, because a second Chrome on the same profile cannot open the
REM debugging port (it hands the URL to the running instance and exits).
REM Save your work first. `sp-check.cmd` does the same on an isolated profile.
REM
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
