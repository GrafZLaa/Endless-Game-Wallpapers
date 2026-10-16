# -App: the scene in its own window (Edge or Chrome in app mode, own profile), the server stops with it.
param([switch]$NoBrowser,[switch]$App,[switch]$Fullscreen,[string]$Scenario='may27',[string]$Camera='captainBridge',[string]$Vessel='bismarck')
$ErrorActionPreference = 'Stop'
$sceneNode = (Get-Command node.exe -ErrorAction Stop).Source
# Node reports its real path; resolve ours the same way so a junction (e.g. Wallpaper Engine's
# projects\myprojects\bismarck_ocean -> Desktop) still recognises its own server.
$sceneRoot = & $sceneNode -e "process.stdout.write(require('fs').realpathSync(process.argv[1]))" ([IO.Path]::GetFullPath($PSScriptRoot))
function Get-SceneHealth([int]$port) {
    try { return Invoke-RestMethod -Uri "http://127.0.0.1:$port/health" -TimeoutSec 2 } catch { return $null }
}
function Test-PortFree([int]$port) {
    $listener = $null
    try { $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $port); $listener.Start(); return $true }
    catch { return $false } finally { if ($listener) { $listener.Stop() } }
}
# Reuse our own server if it runs; another copy of the scene on a port means: try the next port.
$scenePort = $null
foreach ($port in 8645..8655) {
    $health = Get-SceneHealth $port
    if ($health -and $health.app -eq 'bismarck-atlantic' -and $health.version -eq 3 -and $health.root -eq $sceneRoot) { $scenePort = $port; break }
    if (-not $health -and (Test-PortFree $port)) {
        $sceneServer = Join-Path $sceneRoot 'server.js'
        $sceneProcess = Start-Process -FilePath $sceneNode -ArgumentList ('"' + $sceneServer + '" ' + $port) -WorkingDirectory $sceneRoot -WindowStyle Hidden -PassThru
        for ($attempt = 0; $attempt -lt 20; $attempt++) {
            Start-Sleep -Milliseconds 250
            $health = Get-SceneHealth $port
            if ($health -and $health.root -eq $sceneRoot) { $scenePort = $port; break }
            if ($sceneProcess.HasExited) { break }
        }
        if ($scenePort) { break }
    }
}
if (-not $scenePort) { throw 'Bismarck server did not start. Check that Node.js is installed and ports 8645-8655 are free.' }
if ($App) {
    # app window: no tabs or address bar; its own profile keeps the last scene, camera and saved views
    $browser = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
                 "$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") |
        Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
    if (-not $browser) { throw 'Microsoft Edge or Google Chrome is needed for the app window.' }
    $profileDir = Join-Path $env:LOCALAPPDATA 'NavalVoyages\window'
    New-Item -ItemType Directory -Force $profileDir | Out-Null
    $browserArgs = @("--app=http://127.0.0.1:$scenePort/?mode=game", "--user-data-dir=`"$profileDir`"", '--no-first-run', '--no-default-browser-check',
                     '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--window-size=1600,900')
    if ($Fullscreen) { $browserArgs += '--start-fullscreen' }
    $window = Start-Process -FilePath $browser -ArgumentList $browserArgs -PassThru
    $window.WaitForExit()
    # the profile is ours alone: once its last process is gone, stop the server this launch started
    while (Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -like "*$profileDir*" }) { Start-Sleep -Seconds 2 }
    if ($sceneProcess -and -not $sceneProcess.HasExited) { Stop-Process -Id $sceneProcess.Id }
}
elseif (-not $NoBrowser) { Start-Process "http://127.0.0.1:$scenePort/?mode=game&scenario=$Scenario&camera=$Camera&vessel=$Vessel" }
