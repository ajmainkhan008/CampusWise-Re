$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root "CampusWiseBackend"
$frontend = Join-Path $root "CampusWiseFrontend"
$venv = Join-Path $backend "venv"
$python = Join-Path $venv "Scripts\python.exe"

Write-Host "`n=== CampusWise dependency setup ===" -ForegroundColor Cyan

if (-not (Get-Command py -ErrorAction SilentlyContinue) -and
    -not (Get-Command python -ErrorAction SilentlyContinue)) {
    throw "Python was not found. Install Python first, then run this script again."
}

if (-not (Get-Command node -ErrorAction SilentlyContinue) -or
    -not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw "Node.js and npm were not found. Install Node.js first, then run this script again."
}

if (-not (Test-Path (Join-Path $backend "requirements.txt"))) {
    throw "Could not find CampusWiseBackend\requirements.txt."
}

if (-not (Test-Path (Join-Path $frontend "package-lock.json"))) {
    throw "Could not find CampusWiseFrontend\package-lock.json."
}

Write-Host "`n[1/4] Creating Python virtual environment..." -ForegroundColor Yellow
if (-not (Test-Path $python)) {
    if (Get-Command py -ErrorAction SilentlyContinue) {
        py -3 -m venv $venv
    } else {
        python -m venv $venv
    }
}

if (-not (Test-Path $python)) {
    throw "Python virtual environment creation failed."
}

Write-Host "`n[2/4] Installing backend dependencies..." -ForegroundColor Yellow
& $python -m pip install --upgrade pip
if ($LASTEXITCODE -ne 0) { throw "Could not upgrade pip." }

& $python -m pip install -r (Join-Path $backend "requirements.txt")
if ($LASTEXITCODE -ne 0) { throw "Backend dependency installation failed." }

Write-Host "`n[3/4] Installing frontend dependencies..." -ForegroundColor Yellow
Push-Location $frontend
try {
    npm ci
    if ($LASTEXITCODE -ne 0) { throw "Frontend dependency installation failed." }
}
finally {
    Pop-Location
}

Write-Host "`n[4/4] Setup completed." -ForegroundColor Green
Write-Host "Next: configure CampusWiseBackend\.env and your PostgreSQL/pgvector database."
Write-Host "Backend:  cd CampusWiseBackend; .\venv\Scripts\Activate.ps1; python manage.py runserver"
Write-Host "Frontend: cd CampusWiseFrontend; npm run dev"
