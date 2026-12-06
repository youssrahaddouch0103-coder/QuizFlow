# Lance un tunnel HTTPS gratuit (Cloudflare) vers QuizFlow, met son adresse dans .env (PUBLIC_URL)
# et relance QuizFlow. Les téléphones peuvent alors rejoindre une session depuis n'importe quel réseau.
#
#   .\tunnel.cmd          démarre (ou redémarre) le tunnel
#   .\tunnel.cmd stop     arrête le tunnel
param([string]$Action = 'start')

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$state = Join-Path $root '.tunnel'
$pidFile = Join-Path $state 'cloudflared.pid'
$log = Join-Path $state 'cloudflared.log'
$envFile = Join-Path $root '.env'
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Stop-Tunnel {
    if (Test-Path $pidFile) {
        $old = Get-Content $pidFile -ErrorAction SilentlyContinue
        if ($old) { Stop-Process -Id $old -Force -ErrorAction SilentlyContinue }
        Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
    }
}

if ($Action -eq 'stop') {
    Stop-Tunnel
    Write-Host 'Tunnel arrêté.' -ForegroundColor Green
    exit 0
}

# 1. Trouver cloudflared (installé avec : winget install --id Cloudflare.cloudflared)
$exe = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $exe) {
    $exe = @(
        "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe",
        "$env:ProgramFiles\cloudflared\cloudflared.exe"
    ) | Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $exe) {
    Write-Host 'cloudflared est introuvable. Installez-le avec :' -ForegroundColor Red
    Write-Host '  winget install --id Cloudflare.cloudflared'
    exit 1
}

# 2. Démarrer le tunnel en arrière-plan (l'ancien est arrêté)
Stop-Tunnel
New-Item -ItemType Directory -Force $state | Out-Null
Remove-Item $log -Force -ErrorAction SilentlyContinue
Write-Host 'Démarrage du tunnel...'
$process = Start-Process -FilePath $exe -ArgumentList 'tunnel', '--url', 'http://localhost:3000' `
    -RedirectStandardError $log -WindowStyle Hidden -PassThru
Set-Content -Path $pidFile -Value $process.Id

# 3. Attendre l'adresse https://xxxx.trycloudflare.com (au plus 40 secondes)
$url = $null
for ($i = 0; $i -lt 40 -and -not $url; $i++) {
    Start-Sleep -Seconds 1
    if (Test-Path $log) {
        $found = Select-String -Path $log -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' | Select-Object -First 1
        if ($found) { $url = $found.Matches[0].Value }
    }
}
if (-not $url) {
    Write-Host "Le tunnel n'a pas donné d'adresse. Détails dans .tunnel\cloudflared.log" -ForegroundColor Red
    Stop-Tunnel
    exit 1
}

# 4. Mettre l'adresse dans .env (ligne PUBLIC_URL)
$content = if (Test-Path $envFile) { [IO.File]::ReadAllText($envFile) } else { '' }
if ($content -match '(?m)^PUBLIC_URL=.*$') {
    $content = [regex]::Replace($content, '(?m)^PUBLIC_URL=.*?(\r?)$', "PUBLIC_URL=$url`$1")
} else {
    if ($content -and -not $content.EndsWith("`n")) { $content += "`r`n" }
    $content += "PUBLIC_URL=$url`r`n"
}
[IO.File]::WriteAllText($envFile, $content, $utf8)

# 5. Relancer QuizFlow pour qu'il prenne la nouvelle adresse
Push-Location $root
try { docker compose up -d } finally { Pop-Location }

Set-Clipboard -Value $url -ErrorAction SilentlyContinue
Write-Host ''
Write-Host "QuizFlow est accessible sur : $url" -ForegroundColor Green
Write-Host "(adresse copiée ; le tunnel tourne en arrière-plan, '.\tunnel.cmd stop' pour l'arrêter)"
