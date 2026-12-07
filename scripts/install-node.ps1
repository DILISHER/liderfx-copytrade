# Installs Node.js LTS on Windows (winget first, official MSI fallback).
# Needs one UAC / admin confirmation from the user.
$ErrorActionPreference = 'Stop'

try {
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if ($winget) {
    Write-Host 'Node.js LTS winget orqali o‘rnatilmoqda...'
    winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements
  } else {
    Write-Host 'Node.js LTS rasmiy MSI orqali o‘rnatilmoqda...'
    $index = Invoke-RestMethod 'https://nodejs.org/dist/index.json'
    $version = ($index | Where-Object { $_.lts } | Select-Object -First 1).version
    $msi = Join-Path $env:TEMP 'node-lts.msi'
    Invoke-WebRequest "https://nodejs.org/dist/$version/node-$version-x64.msi" -OutFile $msi
    Start-Process msiexec.exe -ArgumentList @('/i', "`"$msi`"", '/qn', '/norestart') -Verb RunAs -Wait
  }
} catch {
  Write-Host "[X] Node.js o‘rnatilmadi: $($_.Exception.Message)"
  exit 1
}

$node = Join-Path $env:ProgramFiles 'nodejs\node.exe'
if (Test-Path $node) { Write-Host "Node.js tayyor: $node" }
