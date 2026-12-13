param([string]$AvdName = 'Medium_Phone_API_37.0')

$ErrorActionPreference = 'Stop'
$taskProjectRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).ProviderPath
$taskSdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$taskEmulator = Join-Path $taskSdk 'emulator\emulator.exe'
if (-not (Test-Path -LiteralPath $taskEmulator)) { throw 'Android Emulator is not installed. Check Android Studio SDK Manager.' }
if ($AvdName -notmatch '^[A-Za-z0-9_.-]+$') { throw 'Use an AVD identifier from emulator -list-avds.' }

$taskPreviousAvdHome = $env:ANDROID_AVD_HOME
$taskPreviousQtOpenGl = $env:QT_OPENGL
try {
  if (-not $env:ANDROID_AVD_HOME) { $env:ANDROID_AVD_HOME = Join-Path $env:USERPROFILE '.android\avd' }
  $taskAvds = @(& $taskEmulator -list-avds)
  if ($LASTEXITCODE -ne 0 -or $taskAvds -notcontains $AvdName) { throw "AVD '$AvdName' was not found. Create it in Android Studio Device Manager first." }
  $taskRunning = @(Get-CimInstance Win32_Process -Filter "Name='emulator.exe' OR Name='qemu-system-x86_64.exe'" | Where-Object { $_.CommandLine -match ('-avd\s+' + [regex]::Escape($AvdName) + '(?:\s|$)') })
  if ($taskRunning.Count -gt 0) {
    Write-Host "AVD '$AvdName' already has a running process. Close its window before relaunching."
    exit 0
  }
  $taskLogs = Join-Path $taskProjectRoot 'artifacts'
  [IO.Directory]::CreateDirectory($taskLogs) | Out-Null
  $taskLogPrefix = Join-Path $taskLogs ('emulator-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
  $env:QT_OPENGL = 'desktop'
  # netsimd in Emulator 37.2.12 exits with illegal instruction on this PC.
  # Disable its radio backends and use software graphics for this launch only.
  # Keep normal CPU acceleration and the legacy Wi-Fi backend; never wipe data.
  $taskArguments = @('-avd', $AvdName, '-gpu', 'swiftshader', '-feature', '-Vulkan', '-feature', '-BluetoothEmulation', '-feature', '-WiFiPacketStream', '-feature', '-Uwb', '-feature', '-Nfc', '-no-snapshot', '-cores', '4')
  $taskProcess = Start-Process -FilePath $taskEmulator -ArgumentList $taskArguments -RedirectStandardOutput ($taskLogPrefix + '.stdout.log') -RedirectStandardError ($taskLogPrefix + '.stderr.log') -PassThru
  Write-Host "Emulator starting (PID $($taskProcess.Id)). Wait for the Android home screen."
  Write-Host "Logs: $taskLogPrefix.*.log"
} finally {
  $env:ANDROID_AVD_HOME = $taskPreviousAvdHome
  $env:QT_OPENGL = $taskPreviousQtOpenGl
}
