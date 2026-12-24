@echo off
setlocal
title Timberloop Docker
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22 or newer is required to run the Docker launcher.
  pause
  exit /b 1
)
set "NODE_BIN=node"
where node.exe >nul 2>nul && set "NODE_BIN=node.exe"
"%NODE_BIN%" "04-FRONTEND\app\scripts\launch.mjs" --docker
if errorlevel 1 pause
endlocal
