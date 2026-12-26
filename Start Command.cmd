@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -Command "$node=(Get-Command node.exe -ErrorAction SilentlyContinue).Source; if(!$node){$node=Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' | ForEach-Object {Join-Path $_.InstallLocation 'dependencies\node\bin\node.exe'} | Where-Object {Test-Path -LiteralPath $_} | Select-Object -First 1}; if(!$node){throw 'Node.js 24 required'}; & $node serve.mjs"
pause
