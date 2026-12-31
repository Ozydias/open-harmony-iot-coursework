param([string]$Destination = (Join-Path $env:TEMP 'codex-lab3-native-20261006'))
$ErrorActionPreference = 'Stop'
$labSource = Join-Path (Split-Path $PSScriptRoot -Parent) 'ArkTS原生工程'
$labTarget = [IO.Path]::GetFullPath($Destination)
if ($labTarget -match '[^\x00-\x7F]') { throw 'DevEco 工程必须放在英文路径，请指定不含中文的 Destination。' }
New-Item -ItemType Directory -Force -Path $labTarget | Out-Null
Get-ChildItem -LiteralPath $labSource -Force |
  Where-Object { $_.Name -notin @('.hvigor', '.idea', 'oh_modules', 'build') } |
  Copy-Item -Destination $labTarget -Recurse -Force
Write-Output "原生工程已准备好，请在 DevEco Studio 打开：$labTarget"
