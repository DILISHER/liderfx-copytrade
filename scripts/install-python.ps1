# Python + MetaTrader5 paketini o'rnatadi (order yuborish uchun).
$ErrorActionPreference = 'Continue'

function Find-Python {
  $found = @()
  $cmd = Get-Command python -ErrorAction SilentlyContinue
  if ($cmd) { $found += $cmd.Source }
  $local = Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe'
  if (Test-Path $local) { $found += $local }
  $program = Join-Path $env:ProgramFiles 'Python312\python.exe'
  if (Test-Path $program) { $found += $program }
  if (Test-Path 'C:\Python312\python.exe') { $found += 'C:\Python312\python.exe' }
  return ($found | Select-Object -First 1)
}

$python = Find-Python
if (-not $python) {
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if ($winget) {
    Write-Host 'Python 3.12 ornatilmoqda (winget)...' -ForegroundColor Cyan
    winget install --id Python.Python.3.12 -e --silent --accept-package-agreements --accept-source-agreements
  } else {
    Write-Host 'Python 3.12 ornatilmoqda (rasmiy installer)...' -ForegroundColor Cyan
    $installer = Join-Path $env:TEMP 'python-3.12.8-amd64.exe'
    try {
      Invoke-WebRequest -Uri 'https://www.python.org/ftp/python/3.12.8/python-3.12.8-amd64.exe' -OutFile $installer -UseBasicParsing
      Start-Process -FilePath $installer -ArgumentList @('/quiet', 'InstallAllUsers=0', 'PrependPath=1', 'Include_pip=1') -Wait
    } catch {
      Write-Host "[X] Python yuklanmadi: $($_.Exception.Message)" -ForegroundColor Red
    }
  }
  $python = Find-Python
}

if (-not $python) {
  Write-Host '[X] Python topilmadi.' -ForegroundColor Red
  Write-Host '    https://www.python.org/downloads/ dan 3.12 ni ornatib,'
  Write-Host '    "Add python.exe to PATH" ni belgilang va qayta urinib koring.'
  exit 1
}
Write-Host "Python: $python" -ForegroundColor Green

& $python -m pip install --upgrade pip --quiet
& $python -m pip install MetaTrader5 --quiet
if ($LASTEXITCODE -ne 0) {
  Write-Host '[X] MetaTrader5 paketi ornatilmadi. Internetni tekshiring.' -ForegroundColor Red
  exit 1
}

& $python -c "import MetaTrader5; print('MetaTrader5', MetaTrader5.__version__)"
if ($LASTEXITCODE -ne 0) {
  Write-Host '[X] MetaTrader5 import bolmadi.' -ForegroundColor Red
  exit 1
}
Write-Host 'TAYYOR.' -ForegroundColor Green
