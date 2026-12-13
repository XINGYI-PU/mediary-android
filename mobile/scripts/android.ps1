param(
  [ValidateSet('Build', 'Run', 'Install', 'Devices')]
  [string]$Action = 'Build',
  [ValidateSet('debug','release')]
  [string]$Variant = 'debug',
  [string]$DeviceId = ''
)

$ErrorActionPreference = 'Stop'
$taskProjectRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).ProviderPath
$taskSdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$taskAdb = Join-Path $taskSdk 'platform-tools\adb.exe'
if (-not (Test-Path -LiteralPath $taskAdb)) { throw 'Android SDK platform-tools not found. Configure ANDROID_HOME.' }
$env:ANDROID_HOME = $taskSdk
$env:ANDROID_SDK_ROOT = $taskSdk
$env:Path = (Join-Path $taskSdk 'platform-tools') + ';' + $env:Path
$env:CI = '1'
$env:NODE_ENV = if ($Variant -eq 'release') { 'production' } else { 'development' }
$env:EXPO_NO_TELEMETRY = '1'
[Environment]::SetEnvironmentVariable('ORG_GRADLE_PROJECT_kotlin.compiler.execution.strategy', 'in-process', 'Process')

function Invoke-TaskCommand {
  param([string]$Executable, [string[]]$Arguments)
  & $Executable @Arguments
  if ($LASTEXITCODE -ne 0) { throw "Command failed ($LASTEXITCODE): $Executable" }
}

function Get-TaskDevice {
  $taskConnected = @(& $taskAdb devices | Select-String '^\S+\s+device(?:\s|$)' | ForEach-Object { ($_.Line -split '\s+')[0] })
  if ($DeviceId) {
    if ($taskConnected -notcontains $DeviceId) { throw "Device $DeviceId is not connected or authorized." }
    return $DeviceId
  }
  if ($taskConnected.Count -eq 0) { throw 'No authorized Android device. Connect a phone with USB debugging or start an Android emulator, then retry.' }
  if ($taskConnected.Count -gt 1) { throw 'Multiple devices connected. Pass -DeviceId <serial> to scripts/android.ps1.' }
  return $taskConnected[0]
}

if ($Action -eq 'Devices') {
  Invoke-TaskCommand $taskAdb @('devices', '-l')
  exit 0
}

$taskArtifactName = if ($Variant -eq 'release') { 'mediary-local-preview.apk' } else { 'mediary-development.apk' }
$taskArtifact = Join-Path $taskProjectRoot ('artifacts\' + $taskArtifactName)
if ($Action -eq 'Install') {
  $taskDevice = Get-TaskDevice
  if (-not (Test-Path -LiteralPath $taskArtifact)) { throw 'Build the APK first with npm run android:build.' }
  Invoke-TaskCommand $taskAdb @('-s', $taskDevice, 'install', '-r', $taskArtifact)
  exit 0
}

$taskDevice = if ($Action -eq 'Run') { Get-TaskDevice } else { '' }
$taskLocalConfigPath = Join-Path $taskProjectRoot '.android-env.json'
$taskLocalConfig = if (Test-Path -LiteralPath $taskLocalConfigPath) { [IO.File]::ReadAllText($taskLocalConfigPath) | ConvertFrom-Json } else { $null }
$taskJavaHome = if ($env:JAVA_HOME) { $env:JAVA_HOME } elseif ($taskLocalConfig -and $taskLocalConfig.javaHome) { $taskLocalConfig.javaHome } else {
  $taskJavac = (Get-Command javac.exe -ErrorAction Stop).Source
  Split-Path (Split-Path $taskJavac -Parent) -Parent
}
if (-not (Test-Path -LiteralPath (Join-Path $taskJavaHome 'bin\javac.exe'))) { throw 'A JDK is required. Configure JAVA_HOME.' }
$env:JAVA_HOME = $taskJavaHome
$env:Path = (Join-Path $taskJavaHome 'bin') + ';' + $env:Path

# Native builds use an ASCII-only staging path because the source workspace has a Chinese name.
# Never delete or mirror into an arbitrary directory: validate both the short build directory and its ownership marker.
$taskHasher = [Security.Cryptography.SHA256]::Create()
try { $taskHash = ([BitConverter]::ToString($taskHasher.ComputeHash([Text.Encoding]::UTF8.GetBytes($taskProjectRoot)))).Replace('-', '').Substring(0, 8).ToLowerInvariant() }
finally { $taskHasher.Dispose() }
$taskStageInput = if ($taskLocalConfig -and $taskLocalConfig.buildRoot) { $taskLocalConfig.buildRoot } else { $env:SystemDrive + '\md-' + $taskHash }
$taskStage = [IO.Path]::GetFullPath($taskStageInput)
if ([IO.Path]::GetFileName($taskStage) -ne ('md-' + $taskHash) -or $taskStage.Length -gt 40) { throw 'Use a short project-owned build directory named md-<project hash>.' }
if ($taskStage -eq [IO.Path]::GetPathRoot($taskStage) -or $taskStage -eq $taskProjectRoot) { throw 'Invalid build staging path.' }
$taskMarker = Join-Path $taskStage '.medi-project'
if (Test-Path -LiteralPath $taskStage) {
  if (-not (Test-Path -LiteralPath $taskMarker) -or [IO.File]::ReadAllText($taskMarker) -ne $taskProjectRoot) { throw 'Build staging directory is not owned by this project.' }
  if ((Get-Item -LiteralPath $taskStage).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Refusing to mirror into a redirected directory.' }
}
[IO.Directory]::CreateDirectory($taskStage) | Out-Null
[IO.File]::WriteAllText($taskMarker, $taskProjectRoot)
$taskExcludes = @()
foreach ($taskRelative in @('node_modules', '.git', '.expo', 'artifacts', 'ios', 'android\.gradle', 'android\.kotlin', 'android\build', 'android\app\build', 'android\.cxx', 'android\app\.cxx')) {
  $taskExcludes += Join-Path $taskProjectRoot $taskRelative
  $taskExcludes += Join-Path $taskStage $taskRelative
}

Push-Location $taskProjectRoot
try {
  Invoke-TaskCommand 'npx.cmd' @('expo', 'prebuild', '--platform', 'android', '--no-install')
  # /MIR applies only to the validated, project-owned staging tree; generated build output is excluded.
  & robocopy.exe $taskProjectRoot $taskStage /MIR /XD $taskExcludes /XF .medi-project /R:1 /W:1 /NFL /NDL /NJH /NJS /NP
  if ($LASTEXITCODE -gt 7) { throw "Source copy failed ($LASTEXITCODE)." }
  # Preserve native compilation caches inside staged dependencies for incremental builds.
  & robocopy.exe (Join-Path $taskProjectRoot 'node_modules') (Join-Path $taskStage 'node_modules') /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP
  if ($LASTEXITCODE -gt 7) { throw "Dependency copy failed ($LASTEXITCODE)." }
} finally { Pop-Location }

$taskUtf8 = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText((Join-Path $taskStage 'android\local.properties'), ('sdk.dir=' + $taskSdk.Replace('\', '/') + [Environment]::NewLine), $taskUtf8)
# Use one short physical path throughout; mapped and canonical drives cannot be mixed by codegen.
$taskAutolinkFile = Join-Path $taskStage 'android\build\generated\autolinking\autolinking.json'
if (Test-Path -LiteralPath $taskAutolinkFile) {
  $taskResolvedAutolink = (Resolve-Path -LiteralPath $taskAutolinkFile).ProviderPath
  if (-not $taskResolvedAutolink.StartsWith($taskStage + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Generated autolinking path outside owned staging tree.' }
  Remove-Item -LiteralPath $taskResolvedAutolink -Force
}
Write-Host "Building Mediary in $taskStage"
# Gradle can miss changes to Expo .env files. Rebuild the release JS bundle
# so a successful APK build cannot silently retain an earlier backend config.
if ($Variant -eq 'release') {
  # Expo suppresses React Native's requested Metro cache reset when CI=1.
  # Local release builds must also invalidate transforms containing public env values.
  $env:CI = 'false'
  $taskBundle = Join-Path $taskStage 'android\app\build\generated\assets\react\release\index.android.bundle'
  if (Test-Path -LiteralPath $taskBundle) {
    $taskResolvedBundle = (Resolve-Path -LiteralPath $taskBundle).ProviderPath
    if (-not $taskResolvedBundle.StartsWith($taskStage + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Generated bundle outside owned staging tree.' }
    Remove-Item -LiteralPath $taskResolvedBundle -Force
  }
}
Push-Location (Join-Path $taskStage 'android')
try {
  $taskGradleTask = if ($Variant -eq 'release') { ':app:assembleRelease' } else { ':app:assembleDebug' }
  Invoke-TaskCommand '.\gradlew.bat' @($taskGradleTask, '-PreactNativeArchitectures=arm64-v8a,x86_64', '-PreactNativeDevServerPort=8081', '-Pkotlin.compiler.execution.strategy=in-process', '-Dorg.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=2048m -Dfile.encoding=UTF-8', '--max-workers=4', '--no-daemon', '--console=plain')
} finally { Pop-Location }
$taskBuiltApk = Join-Path $taskStage ('android\app\build\outputs\apk\' + $Variant + '\app-' + $Variant + '.apk')
if (-not (Test-Path -LiteralPath $taskBuiltApk)) { throw 'Gradle finished without producing the expected APK.' }
[IO.Directory]::CreateDirectory((Join-Path $taskProjectRoot 'artifacts')) | Out-Null
Copy-Item -LiteralPath $taskBuiltApk -Destination $taskArtifact -Force
Write-Host "Mediary APK ($Variant): $taskArtifact"

if ($Action -eq 'Run') {
  Invoke-TaskCommand $taskAdb @('-s', $taskDevice, 'install', '-r', $taskArtifact)
  if ($Variant -eq 'release') {
    Invoke-TaskCommand $taskAdb @('-s', $taskDevice, 'shell', 'am', 'start', '-n', 'com.medidiary.app/.MainActivity')
    exit 0
  }
  Invoke-TaskCommand $taskAdb @('-s', $taskDevice, 'reverse', 'tcp:8081', 'tcp:8081')
  $env:ANDROID_SERIAL = $taskDevice
  Push-Location $taskProjectRoot
  try {
    # Metro watches the real source tree so edits in mobile hot-reload on the phone.
    $taskStartArgs = @('expo', 'start', '--dev-client', '--localhost', '--port', '8081')
    $taskConnectedCount = @(& $taskAdb devices | Select-String '^\S+\s+device(?:\s|$)').Count
    if ($taskConnectedCount -eq 1) { $taskStartArgs += '--android' }
    else { Write-Host 'Open the installed development client and connect to http://127.0.0.1:8081 on the selected device.' }
    $env:CI = 'false'
    $env:NODE_OPTIONS = ($env:NODE_OPTIONS + ' --dns-result-order=ipv4first').Trim()
    Invoke-TaskCommand 'npx.cmd' $taskStartArgs
  } finally { Pop-Location }
}
