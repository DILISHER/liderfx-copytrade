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

function Say($text, $color = 'White') { Write-Host $text -ForegroundColor $color }
function Step($n, $total, $text) {
  Write-Host ''
  Write-Host "[$n/$total] $text" -ForegroundColor Cyan
}
function Ok($text) { Write-Host "  OK  $text" -ForegroundColor Green }
function Warn($text) { Write-Host "  !   $text" -ForegroundColor Yellow }
function Fail($text) { Write-Host "  X   $text" -ForegroundColor Red }

function Test-Token($token) {
  try {
    $response = Invoke-RestMethod -Uri "$apiBase/api/agent/accounts" -Headers @{ 'X-Agent-Token' = $token } -TimeoutSec 30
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

Clear-Host
Say '============================================' 'Cyan'
Say ' LiderFX - kompyuterni mini-VPS qilish' 'Cyan'
Say '============================================' 'Cyan'
Say ''
Say ' Bu ustaxona 6 qadamni o''zi bajaradi. Siz faqat:'
Say '   - Render'dagi tokenni kiritasiz'
Say '   - Windows ruxsat so''rasa "Yes" bosasiz'
Say ''
Say " Papka: $root"
if ($root -match '\\Downloads\\') {
  Warn 'Papka Downloads ichida. Keyin ko''chirsangiz avtostart buziladi.'
}

# ---------------------------------------------------------------- 1. Node
Step 1 6 'Node.js va Python tekshirilmoqda'
$nodeExe = $null
$onPath = Get-Command node -ErrorAction SilentlyContinue
if ($onPath) { $nodeExe = $onPath.Source }
if (-not $nodeExe -and (Test-Path (Join-Path $env:ProgramFiles 'nodejs\node.exe'))) {
  $nodeExe = Join-Path $env:ProgramFiles 'nodejs\node.exe'
}
if (-not $nodeExe) {
  Warn 'Node.js yo''q. O''rnatish uchun Windows ruxsat so''raydi.'
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'install-node.ps1')
  if (Test-Path (Join-Path $env:ProgramFiles 'nodejs\node.exe')) {
    $nodeExe = Join-Path $env:ProgramFiles 'nodejs\node.exe'
  }
}
if (-not $nodeExe) {
  Fail 'Node.js o''rnatilmadi. https://nodejs.org dan LTS o''rnatib, qayta urinib ko''ring.'
  Read-Host 'Davom etish uchun Enter'
  exit 1
}
Ok "Node.js: $nodeExe"

# Python + MetaTrader5 (order yuborish uchun) - o'zi o'rnatiladi.
$pythonExe = $null
$pyCmd = Get-Command python -ErrorAction SilentlyContinue
if ($pyCmd) { $pythonExe = $pyCmd.Source }
if (-not $pythonExe) {
  $pyLocal = Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe'
  if (Test-Path $pyLocal) { $pythonExe = $pyLocal }
}
$pyReady = $false
if ($pythonExe) {
  & $pythonExe -c "import MetaTrader5" 2>$null | Out-Null
  if ($LASTEXITCODE -eq 0) { $pyReady = $true }
}
if (-not $pyReady) {
  Warn 'Python/MetaTrader5 yo''q. O''zi o''rnatiladi (1-2 daqiqa, ruxsat so''rashi mumkin).'
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'install-python.ps1')
  $pyCmd = Get-Command python -ErrorAction SilentlyContinue
  if ($pyCmd) { $pythonExe = $pyCmd.Source }
  if (-not $pythonExe) {
    $pyLocal = Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe'
    if (Test-Path $pyLocal) { $pythonExe = $pyLocal }
  }
  if ($pythonExe) {
    & $pythonExe -c "import MetaTrader5" 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { $pyReady = $true }
  }
}
if ($pyReady) { Ok "Python + MetaTrader5: $pythonExe" }
else { Warn 'MetaTrader5 paketi o''rnatilmadi. Order yuborish ishlamaydi, qolgani ishlaydi.' }

# ---------------------------------------------------------------- 2. Token
Step 2 6 'Render tokeni tekshirilmoqda'
$token = ''
if (Test-Path $envFile) {
  $line = Get-Content $envFile | Where-Object { $_ -match '^MT5_AGENT_TOKEN=' } | Select-Object -First 1
  if ($line) { $token = ($line -replace '^MT5_AGENT_TOKEN=', '').Trim() }
}
if ($token) {
  Ok 'Avval saqlangan token topildi.'
  $check = Test-Token $token
  if (-not $check.ok) {
    Warn "Saqlangan token ishlamadi (HTTP $($check.status)). Yangisini kiritamiz."
    $token = ''
  }
}
$attempt = 0
while (-not $token -or -not (Test-Token $token).ok) {
  $attempt++
  if ($attempt -gt 5) {
    Fail 'Token tasdiqlanmadi. Render -> Environment -> MT5_AGENT_TOKEN ni tekshiring.'
    Read-Host 'Chiqish uchun Enter'
    exit 1
  }
  if ($token) {
    $check = Test-Token $token
    if ($check.status -eq 401) { Fail 'Token noto''g''ri (401). Render'dagi qiymatni aynan ko''chiring.' }
    elseif ($check.status -eq 503) { Fail 'Render'da MT5_AGENT_TOKEN hali qo''shilmagan (503). Qo''shib, deploy tugashini kuting.' }
    else { Fail "Backend javob bermadi (HTTP $($check.status)). Internet yoki Render uxlagan bo''lishi mumkin." }
  }
  Say ''
  Say ' Render -> liderfx-copytrade-backend -> Environment -> Add:'
  Say '   Key:   MT5_AGENT_TOKEN'
  Say '   Value: 40+ belgili tasodifiy matn'
  Say ' Saqlangach 1-2 daqiqa kuting (deploy).'
  $token = (Read-Secret ' Agent token (kiritish ko''rinmaydi)').Trim()
  if (-not $token) { Warn 'Bo''sh token.' }
}
$tokenCheck = Test-Token $token
Ok "Token ishlaydi. Backendda $($tokenCheck.count) ta hisob bor."

# ---------------------------------------------------------------- 3. MT5
Step 3 6 'MetaTrader 5 topilmoqda'
$terminal = Find-Mt5
while (-not $terminal) {
  Warn 'MT5 topilmadi.'
  Say ' 1) https://www.metatrader5.com/en/download dan MT5 ni o''rnating.'
  Say ' 2) Terminalni ochib, broker demo hisobiga kiring.'
  $answer = Read-Host ' O''rnatgach Enter bosing (yoki terminal64.exe yo''lini yozing)'
  if ($answer -and (Test-Path $answer)) { $terminal = $answer }
  else { $terminal = Find-Mt5 }
}
Ok "MT5: $terminal"

# ---------------------------------------------------------------- 4. Quvvat
Step 4 6 'Uxlamaslik sozlamasi (powercfg)'
$powerOk = $true
foreach ($arg in @('standby-timeout-ac', 'hibernate-timeout-ac', 'disk-timeout-ac')) {
  powercfg /change $arg 0 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) { $powerOk = $false }
}
powercfg /change monitor-timeout-ac 10 2>$null | Out-Null
if ($powerOk) { Ok 'Kompyuter uxlamaydi (AC rejimida).' }
else { Warn 'powercfg ruxsat bermadi. Qo''lda: Settings -> Power -> Sleep = Never.' }

# ---------------------------------------------------------------- 5. Saqlash
Step 5 6 'Sozlamalar saqlanmoqda'
if (-not (Test-Path $envDir)) { New-Item -ItemType Directory -Path $envDir | Out-Null }
$lines = @("MT5_AGENT_TOKEN=$token", "MT5_TERMINAL=$terminal")
Set-Content -Path $envFile -Value $lines -Encoding ASCII
Ok "Saqlangan: $envFile (faqat token va MT5 yo''li, parol emas)"

# ---------------------------------------------------------------- 6. Avtostart
Step 6 6 'Avtostart va ishga tushirish'
$autoBat = Join-Path $root 'windows\agent-avtostart.bat'
$autoContent = @(
  '@echo off',
  'chcp 65001 >nul',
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
$shortcut.Description = 'LiderFX MT5 agent (kompyuter yoqilganda o''zi ishga tushadi)'
$shortcut.Save()
Ok 'Windows yoqilganda agent o''zi ishga tushadi (Startup).'

Say ''
Say ' Agent oynasi ochilmoqda. Uni YOPMANG.' 'Yellow'
Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', "`"$autoBat`"" -WorkingDirectory $root

Say ''
Say '============================================' 'Green'
Say ' TAYYOR. Endi telefonda:' 'Green'
Say '============================================' 'Green'
Say ' Menyu -> Account and security -> MT5 hisobni ulash'
Say ' Rol, Demo, login, server, parolni kiriting.'
Say ' 15-60 soniya ichida holat "Ishlayapti" bo''ladi.'
Say ' Kompyuterda terminal o''zi ochiladi - boshqa hech narsa bosmaysiz.'
Say ''
Say " Log: $logFile"
Say " Xato bo'lsa shu fayldagi oxirgi satrlarni yuboring."
Read-Host ' Yopish uchun Enter'
