@echo off
cd /d "%~dp0"
if not exist node_modules\vite\bin\vite.js (
  call npm.cmd ci --omit=dev || exit /b 1
)
if not exist app\public\scene.json (
  call npm.cmd run restore:web || exit /b 1
)
if not exist app\dist\index.html (
  call npm.cmd run build || exit /b 1
)
call npm.cmd run preview -- --open
