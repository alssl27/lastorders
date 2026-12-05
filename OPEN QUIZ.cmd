@echo off
setlocal
set "QUIZ_FILE=%~dp0index.html"
set "QUIZ_DIRECTORY=%~dp0"

if not exist "%QUIZ_FILE%" (
  echo.
  echo ERROR: index.html was not found next to this launcher.
  echo Keep OPEN QUIZ.cmd in the same folder as the quiz files.
  echo.
  pause
  exit /b 1
)

if exist "%~dp0data\music-quiz.sqlite" (
  where node.exe >nul 2>nul
  if not errorlevel 1 (
    powershell.exe -NoProfile -NonInteractive -Command "Start-Process -FilePath node.exe -ArgumentList 'server.js','--open' -WorkingDirectory $env:QUIZ_DIRECTORY -WindowStyle Hidden"
    if not errorlevel 1 exit /b 0
  )
)

start "" "%QUIZ_FILE%"

if errorlevel 1 (
  echo.
  echo Windows could not open your default browser.
  echo Right-click index.html, choose Open with, and select a web browser.
  echo.
  pause
  exit /b 1
)

endlocal
