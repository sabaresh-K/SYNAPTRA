@echo off
setlocal EnableExtensions
title CS-01 Enterprise Ops - Stop Services
cd /d "%~dp0"

echo Stopping CS-01 Enterprise Ops processes on ports 8010, 5050, 5175...
powershell -NoProfile -ExecutionPolicy Bypass -Command "foreach ($p in @(8010, 5050, 5175)) { Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue | ForEach-Object { if ($_.OwningProcess -gt 4) { $proc = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue; Write-Host ('Stopping port ' + $p + ' (PID ' + $_.OwningProcess + ', ' + $proc.ProcessName + ')'); Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue } } }"

taskkill /FI "WINDOWTITLE eq CS01 Quant Sidecar (8010)*" /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq CS01 Express Server (5050)*" /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq CS01 Vite Frontend (5175)*" /F >nul 2>&1

echo All app processes stopped.
timeout /t 2 >nul
