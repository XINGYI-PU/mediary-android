param(
  [ValidateSet('Start', 'Stop', 'Status', 'Check', 'MobileEnv', 'MobileUsb')]
  [string]$Action = 'Check',
  [string]$DeviceId = ''
)

$ErrorActionPreference = 'Stop'
$taskBackendRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).ProviderPath
$taskMobileRoot = (Resolve-Path -LiteralPath (Join-Path $taskBackendRoot '..')).ProviderPath
$taskProjectId = 'medi-diary-mobile'
$taskNetworkName = 'medi-diary-mobile-local'
$taskApiPort = 56321
$taskCli = Join-Path $taskBackendRoot 'node_modules\@supabase\cli-windows-x64\bin\supabase.exe'

function ConvertTo-NativeArgument {
  param([string]$Value)
  if ($Value.Length -gt 0 -and $Value -notmatch '[\s"]') { return $Value }
  $taskEscaped = [regex]::Replace($Value, '(\\*)"', '$1$1\"')
  $taskEscaped = [regex]::Replace($taskEscaped, '(\\+)$', '$1$1')
  return '"' + $taskEscaped + '"'
}

function Invoke-Captured {
  param([string]$Executable, [string[]]$Arguments)
  $taskProcess = New-Object System.Diagnostics.Process
  $taskProcess.StartInfo.FileName = $Executable
  $taskProcess.StartInfo.Arguments = (($Arguments | ForEach-Object { ConvertTo-NativeArgument $_ }) -join ' ')
  $taskProcess.StartInfo.UseShellExecute = $false
  $taskProcess.StartInfo.CreateNoWindow = $true
  $taskProcess.StartInfo.RedirectStandardOutput = $true
  $taskProcess.StartInfo.RedirectStandardError = $true
  try {
    [void]$taskProcess.Start()
    $taskStdoutTask = $taskProcess.StandardOutput.ReadToEndAsync()
    $taskStderrTask = $taskProcess.StandardError.ReadToEndAsync()
    $taskProcess.WaitForExit()
    return [PSCustomObject]@{
      ExitCode = $taskProcess.ExitCode
      Output = $taskStdoutTask.GetAwaiter().GetResult()
      ErrorOutput = $taskStderrTask.GetAwaiter().GetResult()
    }
  } finally { $taskProcess.Dispose() }
}
function Assert-Success {
  param($Result, [string]$Context)
  if ($Result.ExitCode -ne 0) { throw "$Context failed: $($Result.ErrorOutput) $($Result.Output)" }
}

function Get-BackendStatus {
  $taskResult = Invoke-Captured $taskCli @('status', '--workdir', $taskBackendRoot, '--output', 'json')
  Assert-Success $taskResult 'Supabase status'
  return ($taskResult.Output | ConvertFrom-Json)
}

# Refuse configuration drift that could accidentally target another project.
$taskConfig = [IO.File]::ReadAllText((Join-Path $taskBackendRoot 'supabase\config.toml'))
if ($taskConfig -notmatch '(?m)^project_id\s*=\s*"medi-diary-mobile"\s*$') {
  throw 'The backend project_id must be medi-diary-mobile.'
}
$taskExpectedPorts = @{
  api = @{ port = 56321 }
  db = @{ port = 56322; shadow_port = 56320 }
  'db.pooler' = @{ port = 56329 }
  studio = @{ port = 56323 }
  local_smtp = @{ port = 56324 }
  analytics = @{ port = 56327 }
  edge_runtime = @{ inspector_port = 56328 }
}
foreach ($taskSection in $taskExpectedPorts.Keys) {
  $taskSectionPattern = '(?ms)^\[' + [regex]::Escape($taskSection) + '\]\r?\n(?<body>.*?)(?=^\[|\z)'
  $taskSectionMatch = [regex]::Match($taskConfig, $taskSectionPattern)
  foreach ($taskKey in $taskExpectedPorts[$taskSection].Keys) {
    $taskExpected = $taskExpectedPorts[$taskSection][$taskKey]
    if ($taskSectionMatch.Groups['body'].Value -notmatch ("(?m)^" + $taskKey + "\s*=\s*" + $taskExpected + "\s*$")) {
      throw "Unexpected port in [$taskSection].$taskKey; expected $taskExpected."
    }
  }
}
if (-not (Test-Path -LiteralPath $taskCli)) { throw 'Install backend dependencies first: npm.cmd ci in mobile/backend.' }
$taskVersion = Invoke-Captured $taskCli @('--version')
Assert-Success $taskVersion 'CLI version'
if ($taskVersion.Output.Trim() -ne '2.119.0') { throw 'This backend expects Supabase CLI 2.119.0. Run npm.cmd ci in mobile/backend.' }

if ($Action -eq 'Check') {
  Write-Host 'Backend configuration and pinned CLI checks passed. Docker was not started.'
  exit 0
}

if ($Action -eq 'MobileUsb') {
  $taskSdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
  $taskAdb = Join-Path $taskSdk 'platform-tools\adb.exe'
  if (-not (Test-Path -LiteralPath $taskAdb)) { throw 'Android platform-tools were not found. Configure ANDROID_HOME.' }
  $taskDevices = Invoke-Captured $taskAdb @('devices')
  Assert-Success $taskDevices 'adb devices'
  $taskConnected = @($taskDevices.Output -split '\r?\n' | Where-Object { $_ -match '^\S+\s+device(?:\s|$)' } | ForEach-Object { ($_ -split '\s+')[0] })
  if ($DeviceId) {
    if ($taskConnected -notcontains $DeviceId) { throw 'The specified Android device is not connected or authorized.' }
  } elseif ($taskConnected.Count -eq 1) { $DeviceId = $taskConnected[0] }
  else { throw 'Connect one authorized Android device, or pass -DeviceId <serial>.' }
  $taskReverse = Invoke-Captured $taskAdb @('-s', $DeviceId, 'reverse', "tcp:$taskApiPort", "tcp:$taskApiPort")
  Assert-Success $taskReverse 'adb reverse'
  Write-Host "Android USB API forwarding ready: 127.0.0.1:$taskApiPort"
  exit 0
}

$taskDockerCommand = Get-Command docker.exe -ErrorAction SilentlyContinue
$taskDocker = if ($taskDockerCommand) { $taskDockerCommand.Source } else { $null }
if (-not $taskDocker) {
  foreach ($taskCandidate in @(
    (Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin\docker.exe'),
    (Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\resources\bin\docker.exe')
  )) {
    if (Test-Path -LiteralPath $taskCandidate) { $taskDocker = $taskCandidate; break }
  }
}
if (-not $taskDocker) { throw 'Docker was not found. Install Docker Desktop on a supported Windows version, then retry. See backend/README.md.' }
$taskDockerInfo = Invoke-Captured $taskDocker @('info', '--format', '{{.ServerVersion}}')
Assert-Success $taskDockerInfo 'Docker engine (start Docker Desktop first)'
# Make the discovered executable available to the CLI in this process only.
$env:Path = (Split-Path $taskDocker -Parent) + ';' + $env:Path

if ($Action -eq 'Start') {
  $taskInspect = Invoke-Captured $taskDocker @('network', 'inspect', $taskNetworkName, '--format', '{{json .}}')
  if ($taskInspect.ExitCode -eq 0) {
    $taskNetwork = $taskInspect.Output | ConvertFrom-Json
    if ($taskNetwork.Driver -ne 'bridge' -or $taskNetwork.Labels.'com.medidiary.project' -ne $taskProjectId -or $taskNetwork.Options.'com.docker.network.bridge.host_binding_ipv4' -ne '127.0.0.1') {
      throw 'The named Docker network is not owned by this project or has different binding settings. It was not changed.'
    }
  } else {
    $taskCreate = Invoke-Captured $taskDocker @('network', 'create', '--driver', 'bridge', '--label', "com.medidiary.project=$taskProjectId", '--opt', 'com.docker.network.bridge.host_binding_ipv4=127.0.0.1', $taskNetworkName)
    Assert-Success $taskCreate 'Create project Docker network'
  }
  $taskStart = Invoke-Captured $taskCli @('start', '--workdir', $taskBackendRoot, '--network-id', $taskNetworkName)
  Assert-Success $taskStart 'Start isolated Supabase backend'
  Write-Host 'Backend started. API: http://127.0.0.1:56321 | Studio: http://127.0.0.1:56323 | Test email: http://127.0.0.1:56324'
  exit 0
}

if ($Action -eq 'Stop') {
  $taskStop = Invoke-Captured $taskCli @('stop', '--workdir', $taskBackendRoot, '--project-id', $taskProjectId)
  Assert-Success $taskStop 'Stop this project'
  Write-Host 'This backend stopped. Local data was retained.'
  exit 0
}

$taskStatus = Get-BackendStatus
if ($Action -eq 'Status') {
  Write-Host "Project: $taskProjectId | Network: $taskNetworkName"
  Write-Host "API: $($taskStatus.API_URL)"
  Write-Host 'Studio: http://127.0.0.1:56323 | Test email: http://127.0.0.1:56324'
  exit 0
}

if ($Action -eq 'MobileEnv') {
  $taskEnvPath = Join-Path $taskMobileRoot '.env.local'
  if (Test-Path -LiteralPath $taskEnvPath) { throw '.env.local already exists; update only its two EXPO_PUBLIC_SUPABASE_* values manually. It was not overwritten.' }
  $taskPublicKey = if ($taskStatus.PUBLISHABLE_KEY) { $taskStatus.PUBLISHABLE_KEY } else { $taskStatus.ANON_KEY }
  if (-not $taskPublicKey) { throw 'No client publishable/anon key was returned by the local backend.' }
  $taskApiUrl = [Uri]$taskStatus.API_URL
  if ($taskApiUrl.Port -ne $taskApiPort -or $taskApiUrl.Host -notin @('127.0.0.1', 'localhost')) { throw 'The API URL does not match this local backend.' }
  $taskEnvContent = "EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:$taskApiPort" + [Environment]::NewLine +
    "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$taskPublicKey" + [Environment]::NewLine
  [IO.File]::WriteAllText($taskEnvPath, $taskEnvContent, (New-Object System.Text.UTF8Encoding($false)))
  Write-Host 'Created mobile/.env.local with client configuration only. Reload Expo after installing its Supabase client.'
}
