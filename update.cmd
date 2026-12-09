@echo off
rem POE2APP updater. Double-click this file in D:\PROJECTS\POE2APP.
rem Downloads the newest app code from GitHub and rebuilds it. Saved prices and your character are not touched.
rem Close the running app first (Ctrl+C in the PowerShell that shows "npm run preview").
setlocal
cd /d "%~dp0"
echo.
echo === POE2APP update ===

where git >nul 2>nul
if errorlevel 1 goto :nogit

set DIRTY=
for /f "delims=" %%i in ('git status --porcelain') do set DIRTY=1
if defined DIRTY goto :dirty

for /f %%i in ('git rev-parse HEAD') do set OLD=%%i
echo Getting the newest code from GitHub...
git pull --ff-only
if errorlevel 1 goto :pullfail
for /f %%i in ('git rev-parse HEAD') do set NEW=%%i
if "%OLD%"=="%NEW%" echo Already up to date. Rebuilding anyway.

cd app
set NEEDCI=
if not exist node_modules set NEEDCI=1
git diff --quiet %OLD% %NEW% -- package-lock.json
if errorlevel 1 set NEEDCI=1
if defined NEEDCI (
  echo Installing packages ^(package-lock.json changed^)...
  call npm.cmd ci
  if errorlevel 1 goto :fail
)
echo Building...
call npm.cmd run build
if errorlevel 1 goto :fail
echo.
echo DONE. Start the app again:
echo   Set-Location D:\PROJECTS\POE2APP\app; npm.cmd run preview
echo Then open http://localhost:4173
goto :end

:nogit
echo Git is not installed or not on PATH. Nothing was changed.
goto :end
:dirty
echo This folder has changes that are not committed, so nothing was changed.
echo Ask Mika to look at it, or commit them first.
git status --short
goto :end
:pullfail
echo The pull did not work. Your folder has commits GitHub does not have, or there is no internet.
echo Nothing was changed. Ask Mika.
goto :end
:fail
echo.
echo SOMETHING FAILED. Read the message above. The old build may still work.
:end
echo.
pause
endlocal
