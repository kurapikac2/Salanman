param([string]$PgBin = $env:PG_BIN, [int]$Port = 5188)
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot)
try {
    if (!$env:ConnectionStrings__Mill) {
        & "$PSScriptRoot/postgres.ps1" -PgBin $PgBin
    }
    if (!(Test-Path 'node_modules/.bin/vite.cmd')) {
        npm ci
        if ($LASTEXITCODE) { throw 'npm ci failed' }
    }
    npm run build
    if ($LASTEXITCODE) { throw 'UI build failed' }
    dotnet run --project server --no-launch-profile --urls "http://127.0.0.1:$Port"
} finally { Pop-Location }
