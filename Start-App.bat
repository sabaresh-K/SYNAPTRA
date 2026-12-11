@echo off
setlocal EnableExtensions
title CS-01 Enterprise Ops - Launcher
cd /d "%~dp0"

echo ============================================================
echo   CS-01 Enterprise Operations - Starting All Services
echo ============================================================
echo.

:: 1. Ensure MongoDB Windows Service is running
powershell -NoProfile -ExecutionPolicy Bypass -Command "$svc = Get-Service -Name '*mongo*' -ErrorAction SilentlyContinue | Select-Object -First 1; if ($svc) { if ($svc.Status -ne 'Running') { Start-Service $svc.Name -ErrorAction SilentlyContinue; Write-Host '[MongoDB] Started service:' $svc.Name } else { Write-Host '[MongoDB] Service is already running:' $svc.Name } } else { Write-Host '[MongoDB] No Windows service found; assuming mongod is running externally.' }"

:: 2. Free dedicated ports 8010, 5050, 5175 if left over from a previous run
echo [Cleanup] Ensuring ports 8010, 5050, 5175 are clear...
powershell -NoProfile -ExecutionPolicy Bypass -Command "foreach ($p in @(8010, 5050, 5175)) { Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue | ForEach-Object { if ($_.OwningProcess -gt 4) { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue } } }"

:: 3. Start Quant Sidecar (:8010), Express Backend (:5050), and Vite Frontend (:5175)
echo [1/3] Starting Quant FastAPI Sidecar on http://127.0.0.1:8010 ...
start "CS01 Quant Sidecar (8010)" /D "%~dp0quant" /min cmd /k .\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8010

echo [2/3] Starting Express Backend on http://127.0.0.1:5050 ...
start "CS01 Express Server (5050)" /D "%~dp0server" /min cmd /k npm start

echo [3/3] Starting Vite React Frontend on http://127.0.0.1:5175 ...
start "CS01 Vite Frontend (5175)" /D "%~dp0client" /min cmd /k npm run dev -- --host 127.0.0.1 --port 5175

echo.
echo Waiting for services to accept connections...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ports = @(8010, 5050, 5175); $deadline = (Get-Date).AddSeconds(35); while ((Get-Date) -lt $deadline) { $allUp = $true; foreach ($p in $ports) { try { $tcp = New-Object System.Net.Sockets.TcpClient; $iar = $tcp.BeginConnect('127.0.0.1', $p, $null, $null); $ok = $iar.AsyncWaitHandle.WaitOne(250, $false); if ($ok -and $tcp.Connected) { $tcp.EndConnect($iar); $tcp.Close() } else { $tcp.Close(); $allUp = $false } } catch { $allUp = $false } }; if ($allUp) { break }; Start-Sleep -Milliseconds 500 }; foreach ($p in $ports) { $up = [bool](Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue); if ($up) { Write-Host ('  [READY] http://127.0.0.1:' + $p) -ForegroundColor Green } else { Write-Host ('  [WAIT ] Port ' + $p + ' still starting (check minimized window)') -ForegroundColor Yellow } }"

echo.
echo ============================================================
echo   OPEN IN BROWSER:  http://127.0.0.1:5175/
echo   Login Email:      sabarishk12c@gmail.com
echo   Password:         12345678
echo   To stop all:      Double-click Stop-App.bat
echo ============================================================
echo.

start "" "http://127.0.0.1:5175/"
echo Browser launched. You can close this status window; the 3 minimized server windows keep running.
pause
