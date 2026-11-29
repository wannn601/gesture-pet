# Manually installs the Electron Windows binary when `npm install` fails to
# download it (e.g. the extract-zip native binding error).
# Usage: powershell -ExecutionPolicy Bypass -File scripts/fix-electron.ps1 [-Version 45.5.0]

param([string]$Version = "45.5.0")

$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$electronDir = Join-Path $root "node_modules\electron"
$distDir = Join-Path $electronDir "dist"
$zip = Join-Path $env:TEMP "electron-v$Version-win32-x64.zip"
$url = "https://npmmirror.com/mirrors/electron/$Version/electron-v$Version-win32-x64.zip"

if (-not (Test-Path $electronDir)) {
  throw "node_modules\electron not found. Run 'npm install' first."
}

Write-Host "Downloading $url"
if (Test-Path $zip) { Remove-Item $zip -Force }
curl.exe -L --retry 2 --connect-timeout 20 -o $zip $url
if (-not (Test-Path $zip)) { throw "download failed" }

$sizeMb = [math]::Round((Get-Item $zip).Length / 1MB, 1)
if ($sizeMb -lt 50) { throw "downloaded file looks too small ($sizeMb MB)" }

if (Test-Path $distDir) { Remove-Item $distDir -Recurse -Force }
Write-Host "Extracting to $distDir"
Expand-Archive -Path $zip -DestinationPath $distDir -Force

Set-Content -Path (Join-Path $electronDir "path.txt") -Value "electron.exe" -NoNewline

$exe = Join-Path $distDir "electron.exe"
if (-not (Test-Path $exe)) { throw "electron.exe missing after extraction" }

Write-Host "Electron $Version installed: $exe"
& $exe --version
