@echo off
cd /d "%~dp0"
if not exist node_modules\next\dist\bin\next (
  call npm.cmd ci --omit=dev || exit /b 1
)
if not exist app\public\scene.json (
  call npm.cmd run restore:web || exit /b 1
)
if not exist app\out\index.html (
  call npm.cmd run build || exit /b 1
)
call npm.cmd run preview -- --open
