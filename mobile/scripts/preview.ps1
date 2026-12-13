param([int]$Port = 8082)
$ErrorActionPreference = 'Stop'
$taskProjectRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).ProviderPath
$taskPreviewUrl = 'http://127.0.0.1:' + $Port
$taskListener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($taskListener) {
  $taskExisting = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $taskListener.OwningProcess)
  if ($taskExisting.CommandLine -notmatch [regex]::Escape($taskProjectRoot)) {
    throw "Port $Port is already used by another process. Pass -Port <number>."
  }
  Write-Host "Preview is already running: $taskPreviewUrl"
  Write-Host 'Open the address in your browser to view the phone-width App.'
  exit 0
}
$env:CI = 'false'
$env:NODE_ENV = 'development'
$env:EXPO_NO_TELEMETRY = '1'
$env:NODE_OPTIONS = ($env:NODE_OPTIONS + ' --dns-result-order=ipv4first').Trim()
Write-Host "Phone-width App preview: $taskPreviewUrl"
Push-Location $taskProjectRoot
try {
  & npx.cmd expo start --web --localhost --port $Port
  if ($LASTEXITCODE -ne 0) { throw "Expo preview exited with code $LASTEXITCODE." }
} finally { Pop-Location }
