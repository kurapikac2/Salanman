# Local isolated PostgreSQL cluster, private to the current Windows user.
param([string]$PgBin = $env:PG_BIN, [int]$Port = 55483)
$ErrorActionPreference = 'Stop'
if (!$PgBin) { $PgBin = Split-Path (Get-Command pg_ctl.exe).Source }
$homePath = Join-Path $env:LOCALAPPDATA "Salanman/pg-$Port"
$store = Join-Path $homePath 'data'
$vault = Join-Path $homePath 'postgres.clixml'
New-Item -ItemType Directory -Force $homePath | Out-Null
if (!(Test-Path $vault)) {
    $bytes = [byte[]]::new(32)
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $secret = ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
    [pscredential]::new('postgres',$secret) | Export-Clixml $vault
}
$pw = (Import-Clixml $vault).GetNetworkCredential().Password
if (!(Test-Path "$store/PG_VERSION")) {
    $pwfile = Join-Path $homePath ([guid]::NewGuid().ToString())
    try {
        [IO.File]::WriteAllText($pwfile,$pw)
        & "$PgBin/initdb.exe" -D $store -U postgres --auth=scram-sha-256 --encoding=UTF8 --locale=C --pwfile=$pwfile
        if ($LASTEXITCODE) { throw 'initdb failed' }
    } finally { Remove-Item -LiteralPath $pwfile -ErrorAction SilentlyContinue }
}
& "$PgBin/pg_ctl.exe" -D $store status | Out-Null
if ($LASTEXITCODE) {
    & "$PgBin/pg_ctl.exe" -D $store -o "-h 127.0.0.1 -p $Port" -l "$homePath/server.log" -w start
    if ($LASTEXITCODE) { throw 'PostgreSQL failed to start' }
}
$previousPassword=$env:PGPASSWORD
$env:PGPASSWORD = $pw
try {
    foreach ($db in 'salanman','salanman_test') {
        $exists = & "$PgBin/psql.exe" -X -h 127.0.0.1 -p $Port -U postgres -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname='$db'"
        if ($LASTEXITCODE) { throw 'Cannot connect to PostgreSQL' }
        if (!$exists) {
            & "$PgBin/createdb.exe" -h 127.0.0.1 -p $Port -U postgres $db
            if ($LASTEXITCODE) { throw 'Cannot create database' }
        }
    }
} finally { $env:PGPASSWORD=$previousPassword }
$env:ConnectionStrings__Mill = "Host=127.0.0.1;Port=$Port;Username=postgres;Password=$pw;Database=salanman"
$env:SALANMAN_TEST_DB = $env:ConnectionStrings__Mill + '_test'
