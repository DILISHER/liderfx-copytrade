# LiderFX PC wizard: kompyuterni mini-VPS qilish.
# Faqat Windows. Telefon tomoni o'zgarmaydi.
#
# Ishlatish: windows\1-OCHISH.bat ni ikki marta bosing.

$ErrorActionPreference = 'Stop'
$apiBase = 'https://liderfx-copytrade-backend.onrender.com'
$root = Split-Path -Parent $PSScriptRoot
$envDir = Join-Path $env:LOCALAPPDATA 'LiderFX'
$envFile = Join-Path $envDir 'agent.env'
$logFile = Join-Path $envDir 'agent.log'

function Say($text, $color = "White") { Write-Host $text -ForegroundColor $color }
function Step($n, $total, $text) {
  Write-Host ""
  Write-Host "[$n/$total] $text" -ForegroundColor Cyan
}
function Ok($text) { Write-Host "  OK  $text" -ForegroundColor Green }
function Warn($text) { Write-Host "  !   $text" -ForegroundColor Yellow }
function Fail($text) { Write-Host "  X   $text" -ForegroundColor Red }

function Test-Token($token) {
  try {
    $response = Invoke-RestMethod -Uri "$apiBase/api/agent/accounts" -Headers @{ "X-Agent-Token" = $token } -TimeoutSec 30
    return @{ ok = $true; count = @($response.accounts).Count }
  } catch {
    $status = 0
    try { $status = [int]$_.Exception.Response.StatusCode } catch { $status = 0 }
    return @{ ok = $false; status = $status; message = $_.Exception.Message }
  }
}

function Read-Secret($prompt) {
  $secure = Read-Host $prompt -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringAuto($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

function Find-Mt5 {
  $bases = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, (Join-Path $env:LOCALAPPDATA 'Programs')) |
    Where-Object { $_ -and (Test-Path $_) }
  foreach ($base in $bases) {
    $direct = Join-Path $base 'MetaTrader 5\terminal64.exe'
    if (Test-Path $direct) { return $direct }
  }
  foreach ($base in $bases) {
    $found = Get-ChildItem -Path $base -Filter 'terminal64.exe' -Recurse -ErrorAction SilentlyContinue |
      Select-Object -First 1
    if ($found) { return $found.FullName }
  }
  return $null
}

function Find-Python {
  $cmd = Get-Command python -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $local = Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe'
  if (Test-Path $local) { return $local }
  $program = Join-Path $env:ProgramFiles 'Python312\python.exe'
  if (Test-Path $program) { return $program }
  return $null
}

Clear-Host
Say "============================================" "Cyan"
Say " LiderFX - kompyuterni mini-VPS qilish" "Cyan"
Say "============================================" "Cyan"
Say ""
Say " Ustaxona 6 qadamni ozi bajaradi. Siz faqat:"
Say "   - token kiritasiz (bir marta)"
Say "   - Windows ruxsat bersa - Yes bosasiz"
Say ""
Say " Papka: $root"
if ($root -match '\\Downloads\\') {
  Warn "Papka Downloads ichida. Keyin kochirsangiz avtostart buziladi."
}

# ---------------------------------------------------------------- 1. Node + Python
Step 1 6 "Node.js va Python tekshirilmoqda"
$nodeExe = $null
$onPath = Get-Command node -ErrorAction SilentlyContinue
if ($onPath) { $nodeExe = $onPath.Source }
if (-not $nodeExe -and (Test-Path (Join-Path $env:ProgramFiles 'nodejs\node.exe'))) {
  $nodeExe = Join-Path $env:ProgramFiles 'nodejs\node.exe'
}
if (-not $nodeExe) {
  Warn "Node.js yoq. Ornatish uchun Windows ruxsat soraydi."
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'install-node.ps1')
  if (Test-Path (Join-Path $env:ProgramFiles 'nodejs\node.exe')) {
    $nodeExe = Join-Path $env:ProgramFiles 'nodejs\node.exe'
  }
}
if (-not $nodeExe) {
  Fail "Node.js ornatilmadi. https://nodejs.org dan LTS ornatib, qayta urinib koring."
  Read-Host "Davom etish uchun Enter"
  exit 1
}
Ok "Node.js: $nodeExe"

$pythonExe = Find-Python
$pyReady = $false
if ($pythonExe) {
  & $pythonExe -c "import MetaTrader5" 2>$null | Out-Null
  if ($LASTEXITCODE -eq 0) { $pyReady = $true }
}
if (-not $pyReady) {
  Warn "Python/MetaTrader5 yoq. Ozi ornatiladi (1-2 daqiqa)."
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'install-python.ps1')
  $pythonExe = Find-Python
  if ($pythonExe) {
    & $pythonExe -c "import MetaTrader5" 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { $pyReady = $true }
  }
}
if ($pyReady) { Ok "Python + MetaTrader5: $pythonExe" }
else { Warn "MetaTrader5 paketi ornatilmadi. Order yuborish ishlamaydi, qolgani ishlaydi." }

# ---------------------------------------------------------------- 2. Token
Step 2 6 "Render tokeni tekshirilmoqda"
$token = ""
if (Test-Path $envFile) {
  $line = Get-Content $envFile | Where-Object { $_ -match '^MT5_AGENT_TOKEN=' } | Select-Object -First 1
  if ($line) { $token = ($line -replace '^MT5_AGENT_TOKEN=', '').Trim() }
}
if ($token) {
  Ok "Avval saqlangan token topildi."
  $check = Test-Token $token
  if (-not $check.ok) {
    Warn "Saqlangan token ishlamadi (HTTP $($check.status)). Yangisini kiritamiz."
    $token = ""
  }
}
$attempt = 0
while (-not $token -or -not (Test-Token $token).ok) {
  $attempt++
  if ($attempt -gt 5) {
    Fail "Token tasdiqlanmadi. Render - Environment - MT5_AGENT_TOKEN ni tekshiring."
    Read-Host "Chiqish uchun Enter"
    exit 1
  }
  if ($token) {
    $check = Test-Token $token
    if ($check.status -eq 401) { Fail "Token notogri (401). Render dagi qiymatni aynan kochiring." }
    elseif ($check.status -eq 503) { Fail "Render da MT5_AGENT_TOKEN hali qoshilmagan (503). Qoshib, deploy tugashini kuting." }
    else { Fail "Backend javob bermadi (HTTP $($check.status)). Internet yoki Render uxlagan bolishi mumkin." }
  }
  Say ""
  Say " Render - liderfx-copytrade-backend - Environment - Add:"
  Say "   Key:   MT5_AGENT_TOKEN"
  Say "   Value: 40+ belgili tasodifiy matn"
  Say " Saqlangach 1-2 daqiqa kuting (deploy)."
  $token = (Read-Secret " Agent token (kiritish korinmaydi)").Trim()
  if (-not $token) { Warn "Bosh token." }
}
$tokenCheck = Test-Token $token
Ok "Token ishlaydi. Backendda $($tokenCheck.count) ta hisob bor."

# ---------------------------------------------------------------- 3. MT5
Step 3 6 "MetaTrader 5 topilmoqda"
$terminal = Find-Mt5
while (-not $terminal) {
  Warn "MT5 topilmadi."
  Say " 1) https://www.metatrader5.com/en/download dan MT5 ni ornating."
  Say " 2) Terminalni ochib, broker demo hisobiga kiring."
  $answer = Read-Host " Ornatgach Enter bosing (yoki terminal64.exe yolini yozing)"
  if ($answer -and (Test-Path $answer)) { $terminal = $answer }
  else { $terminal = Find-Mt5 }
}
Ok "MT5: $terminal"

# ---------------------------------------------------------------- 4. Quvvat
Step 4 6 "Uxlamaslik sozlamasi (powercfg)"
$powerOk = $true
foreach ($arg in @("standby-timeout-ac", "hibernate-timeout-ac", "disk-timeout-ac")) {
  powercfg /change $arg 0 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) { $powerOk = $false }
}
powercfg /change monitor-timeout-ac 10 2>$null | Out-Null
if ($powerOk) { Ok "Kompyuter uxlamaydi (AC rejimida)." }
else { Warn "powercfg ruxsat bermadi. Qolda: Settings - Power - Sleep = Never." }

# ---------------------------------------------------------------- 5. Saqlash
Step 5 6 "Sozlamalar saqlanmoqda"
if (-not (Test-Path $envDir)) { New-Item -ItemType Directory -Path $envDir | Out-Null }
$lines = @("MT5_AGENT_TOKEN=$token", "MT5_TERMINAL=$terminal", "MT5_SINGLE=1")
Set-Content -Path $envFile -Value $lines -Encoding ASCII
Ok "Saqlangan: $envFile (faqat token va MT5 yoli, parol emas)"

# ---------------------------------------------------------------- 6. Avtostart
Step 6 6 "Avtostart va ishga tushirish"
$autoBat = Join-Path $root 'windows\agent-avtostart.bat'
$autoContent = @(
  "@echo off",
  "chcp 65001 >nul",
  "cd /d `"$root`"",
  "`"$nodeExe`" vps\agent.mjs >> `"$logFile`" 2>&1"
) -join "`r`n"
Set-Content -Path $autoBat -Value $autoContent -Encoding ASCII

$startup = [Environment]::GetFolderPath('Startup')
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut((Join-Path $startup 'LiderFX agent.lnk'))
$shortcut.TargetPath = $autoBat
$shortcut.WorkingDirectory = $root
$shortcut.WindowStyle = 7
$shortcut.Description = "LiderFX MT5 agent (Windows yoqilganda ozi ishga tushadi)"
$shortcut.Save()
Ok "Windows yoqilganda agent ozi ishga tushadi (Startup)."

Say ""
Say " Agent oynasi ochilmoqda. Uni YOPMANG." "Yellow"
Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "`"$autoBat`"" -WorkingDirectory $root

Say ""
Say "============================================" "Green"
Say " TAYYOR. Endi telefonda:" "Green"
Say "============================================" "Green"
Say " Menyu - Account and security - MT5 hisobni ulash"
Say " Rol, Demo, login, server, parolni kiriting."
Say " 15-60 soniya ichida holat Ishlayapti boladi."
Say " Kompyuterda terminal ozi ochiladi - boshqa hech narsa bosmaysiz."
Say ""
Say " Log: $logFile"
Read-Host " Yopish uchun Enter"
