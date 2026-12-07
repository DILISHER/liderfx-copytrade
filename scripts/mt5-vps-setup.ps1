# LiderFX own MT5 bridge - Windows VPS setup (PowerShell)
# MT5 terminal + CopyTradeBridge.mq5 + own relay. No MetaAPI.
#
# Example (PowerShell, repo ichida):
#   .\scripts\mt5-vps-setup.ps1 -RelayUrl "https://relay.example.com" -WebSecret "..." -Role trader
#   .\scripts\mt5-vps-setup.ps1 -RelayUrl "https://relay.example.com" -WebSecret "..." -Role copier -UserId 755196318
#
# Default: DRY_RUN (no orders). -Live faqat demo sinovdan keyin.

param(
  [string]$RelayUrl = 'http://localhost:8791',
  [string]$WebSecret = '',
  [ValidateSet('trader', 'copier')][string]$Role = 'trader',
  [string]$TraderId = 'tm',
  [string]$UserId = '755196318',
  [ValidateSet('demo', 'live', 'prop')][string]$AccountType = 'demo',
  [switch]$Live,
  [string]$EaSource = (Join-Path $PSScriptRoot '..\mql5\CopyTradeBridge.mq5'),
  [string]$TerminalDataDir = ''
)

$ErrorActionPreference = 'Stop'
$RelayUrl = $RelayUrl.TrimEnd('/')

if (-not $WebSecret) {
  $envFile = Join-Path $env:LOCALAPPDATA 'LiderFX\relay.env'
  if (Test-Path $envFile) {
    $line = Get-Content $envFile | Where-Object { $_ -match '^MT5_WEBHOOK_SECRET=' } | Select-Object -First 1
    if ($line) { $WebSecret = ($line -replace '^MT5_WEBHOOK_SECRET=', '').Trim() }
    Write-Host "Secret o'qildi: $envFile"
  }
}

if ($WebSecret.Length -lt 16) {
  throw "WebSecret topilmadi. Avval windows\start-relay.bat ni ishga tushiring yoki -WebSecret bering."
}
if ($RelayUrl -match 'localhost|127\.0\.0\.1') {
  Write-Warning 'Relay localhost: VPS ichida ishlaydi, copy terminali boshqa mashinada bo''lsa yetib bormaydi.'
}
if ($AccountType -eq 'live' -and -not $Live) {
  Write-Warning 'Account live, lekin -Live berilmagan: EA DRY_RUN, order yubormaydi.'
}

if (-not (Test-Path $EaSource)) {
  throw "EA topilmadi: $EaSource"
}

if (-not $TerminalDataDir) {
  $root = Join-Path $env:APPDATA 'MetaQuotes\Terminal'
  if (-not (Test-Path $root)) {
    throw "MT5 data papkasi topilmadi: $root - avval MetaTrader 5 ni ishga tushiring va bir marta login qiling."
  }
  $candidate = Get-ChildItem $root -Directory |
    Where-Object { Test-Path (Join-Path $_.FullName 'MQL5') } |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1
  if (-not $candidate) {
    throw "MQL5 papkasi topilmadi: $root - terminalni bir marta oching."
  }
  $TerminalDataDir = $candidate.FullName
}

$expertsDir = Join-Path $TerminalDataDir 'MQL5\Experts\LiderFX'
$presetsDir = Join-Path $TerminalDataDir 'MQL5\Presets'
New-Item -ItemType Directory -Force -Path $expertsDir | Out-Null
New-Item -ItemType Directory -Force -Path $presetsDir | Out-Null

$eaTarget = Join-Path $expertsDir 'CopyTradeBridge.mq5'
Copy-Item $EaSource $eaTarget -Force
Write-Host "EA ko'chirildi: $eaTarget"

$dryRun = -not $Live
$preset = @(
  '; LiderFX own MT5 bridge preset',
  '; Relay secret bor - faqat shu terminal uchun.',
  "WebServerUrl=$RelayUrl",
  "WebSecret=$WebSecret",
  "TraderId=$TraderId",
  "UserId=$(if ($Role -eq 'trader') { $TraderId } else { $UserId })",
  "EnableLiveTrading=$(( -not $dryRun ).ToString().ToLower())",
  "DryRun=$($dryRun.ToString().ToLower())",
  'RequireManualConfirm=true',
  'TimerSeconds=1',
  'MaxLot=0.1',
  'MinLot=0.01',
  'LotStep=0.01',
  'MaxRiskPercent=1.0',
  'MaxSlippage=10',
  'MaxSpread=50',
  'CopySlTp=true'
) -join "`r`n"

$presetName = "CopyTradeBridge.$Role.set"
$presetPath = Join-Path $presetsDir $presetName
Set-Content -Path $presetPath -Value $preset -Encoding ASCII
Write-Host "Preset yozildi: $presetPath"

$metaEditor = Get-ChildItem 'C:\Program Files\MetaTrader 5\metaeditor64.exe', 'C:\Program Files\MetaTrader 5 Terminal\metaeditor64.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($metaEditor) {
  Write-Host 'EA kompilyatsiya qilinmoqda...'
  & $metaEditor.FullName "/compile:$eaTarget" '/log' | Out-Null
  $log = [System.IO.Path]::ChangeExtension($eaTarget, '.log')
  if (Test-Path $log) { Get-Content $log | Select-Object -First 20 }
} else {
  Write-Warning 'metaeditor64.exe topilmadi: EA ni MetaEditor ichida F7 bilan kompilyatsiya qiling.'
}

Write-Host ''
Write-Host 'Keyingi qadamlar (terminalda):'
Write-Host ' 1) Tools -> Options -> Expert Advisors -> Allow WebRequest for listed URL'
Write-Host "    ro'yxatga qo'shing: $RelayUrl"
Write-Host ' 2) Navigator -> Expert Advisors -> CopyTradeBridge -> Attach'
Write-Host " 3) Inputs: Load -> $presetName"
Write-Host ' 4) Algo Trading (Ctrl+E) yoqilgan bo''lsin'
Write-Host ' 5) Journal: "WebRequest" xatosi bo''lsa allowlist ni tekshiring'
Write-Host ''
Write-Host "Rol: $Role | Account: $AccountType | Live: $(-not $dryRun) | ManualConfirm: true"
