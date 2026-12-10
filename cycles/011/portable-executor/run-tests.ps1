param([string]$JavaHome = $env:JAVA_HOME)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
if ($JavaHome) {
    $java = Join-Path $JavaHome 'bin\java.exe'
    $javac = Join-Path $JavaHome 'bin\javac.exe'
} else {
    $java = (Get-Command java.exe -ErrorAction Stop).Source
    $javac = (Get-Command javac.exe -ErrorAction Stop).Source
}
$build = Join-Path $root ('test-build-' + [Guid]::NewGuid().ToString('N'))
$evidence = Join-Path $root 'evidence-rerun'
New-Item -ItemType Directory -Path $build,$evidence -Force | Out-Null
& $javac '-J-Xmx128m' '--release' '21' '-d' $build (Join-Path $root 'java-adapter\AsyncFence.java') (Join-Path $root 'java-adapter\AsyncFenceTest.java')
if ($LASTEXITCODE -ne 0) { throw "javac failed: $LASTEXITCODE" }
& $java '-Xmx96m' '-cp' $build 'AsyncFenceTest' $evidence
if ($LASTEXITCODE -ne 0) { throw "Java test failed: $LASTEXITCODE" }
