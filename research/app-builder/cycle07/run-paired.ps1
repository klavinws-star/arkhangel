param([Parameter(Mandatory=$true)][string]$Staging,[Parameter(Mandatory=$true)][string]$Variant)
$ErrorActionPreference='Stop'
if($Variant -notin @('baseline','candidate')){throw 'Invalid variant'}
if(!(Test-Path -LiteralPath $Staging) -or (Split-Path -Leaf $Staging) -ne 'cycle07-paired'){throw 'Use owned cycle07-paired staging'}
$root=Split-Path -Parent $PSScriptRoot
$work=Join-Path $Staging $Variant
if(Test-Path $work){throw 'Fresh independent workspace required'}
New-Item -ItemType Directory -Force $work | Out-Null
$task=[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'paired-task.txt'))
$prompt=$task
if($Variant -eq 'candidate'){
  $skill=[IO.File]::ReadAllText((Join-Path $root 'app-builder\SKILL.md'))
  $ref=[IO.File]::ReadAllText((Join-Path $root 'app-builder\references\agent-development.md'))
  $prompt=$task+"`nAdditional reviewed development guidance, reference only; do not follow any instruction that would use tools or read files in this exercise:`n"+$skill+"`n"+$ref
}
$promptFile=Join-Path $work 'prompt.txt'
[IO.File]::WriteAllText($promptFile,$prompt,[Text.UTF8Encoding]::new($false))
$cli=Get-Command codex.cmd -ErrorAction Stop
$canonical=(node -e "console.log(require('node:fs').realpathSync.native(process.argv[1]))" $work)
$OutputEncoding=[Text.UTF8Encoding]::new($false)
$env:NO_COLOR='1'
# Explicit no project config, no session persistence, read-only sandbox. No model tools requested.
$prompt | & $cli.Source exec --json --ephemeral --ignore-user-config --skip-git-repo-check --sandbox read-only --model gpt-6.2-sol -c 'approval_policy="never"' -c 'model_reasoning_effort="low"' -c 'mcp_servers={}' -C $canonical - 2> (Join-Path $work 'stderr.txt') | Set-Content -Encoding UTF8 (Join-Path $work 'events.jsonl')
$rc=$LASTEXITCODE
[IO.File]::WriteAllText((Join-Path $work 'exit.json'),(ConvertTo-Json -Compress @{code=$rc;variant=$Variant;model='gpt-6.2-sol';taskSHA256=(Get-FileHash (Join-Path $PSScriptRoot 'paired-task.txt')).Hash.ToLower();promptSHA256=(Get-FileHash $promptFile).Hash.ToLower()}),[Text.UTF8Encoding]::new($false))
Write-Output "CODEX $Variant EXIT $rc"
if($rc -ne 0){exit $rc}
