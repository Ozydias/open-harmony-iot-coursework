param([ValidateSet('build','start','test','web')][string]$Task='web')
$ErrorActionPreference='Stop'
$env:TEMP='F:/HarmonyLab4Cache/tmp'
$env:TMP=$env:TEMP
$env:npm_config_cache='F:/HarmonyLab4Cache/npm'
$env:PLAYWRIGHT_BROWSERS_PATH='F:/HarmonyLab4Cache/browser'
New-Item -ItemType Directory -Force -Path $env:TEMP,$env:npm_config_cache,$env:PLAYWRIGHT_BROWSERS_PATH | Out-Null
Push-Location $PSScriptRoot
try {
  if (-not (Test-Path 'F:/HarmonyLab4Cache/runtime/node_modules/typescript/bin/tsc')) {
    npm install --prefix 'F:/HarmonyLab4Cache/runtime' typescript@5.6.3
    if ($LASTEXITCODE) { throw '编译器安装失败' }
  }
  node 'F:/HarmonyLab4Cache/runtime/node_modules/typescript/bin/tsc' -p tsconfig.json
  if ($LASTEXITCODE) { throw '编译失败' }
  switch ($Task) {
    'start' { node dist/index.js }
    'test' { node --test test/*.test.cjs }
    'web' { node server.cjs }
  }
  if ($LASTEXITCODE) { throw '执行失败' }
} finally { Pop-Location }
