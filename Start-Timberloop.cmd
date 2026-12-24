@echo off
setlocal
title Timberloop
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22 or newer is required. Install it from https://nodejs.org/
  pause
  exit /b 1
)
set "NODE_BIN=node"
where node.exe >nul 2>nul && set "NODE_BIN=node.exe"
"%NODE_BIN%" "04-FRONTEND\app\scripts\launch.mjs" %*
if errorlevel 1 pause
endlocal
