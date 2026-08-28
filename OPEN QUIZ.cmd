@echo off
setlocal
set "QUIZ_FILE=%~dp0index.html"

if not exist "%QUIZ_FILE%" (
  echo.
  echo ERROR: index.html was not found next to this launcher.
  echo Keep OPEN QUIZ.cmd in the same folder as the quiz files.
  echo.
  pause
  exit /b 1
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
