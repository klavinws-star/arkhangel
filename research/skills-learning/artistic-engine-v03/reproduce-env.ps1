param([Parameter(Mandatory=$true)][string]$Python)
$ErrorActionPreference='Stop'
$v=$PSScriptRoot
$w=Join-Path $v 'wheelhouse'
$target=Join-Path $v 'python-libs'
if(Test-Path $target){throw 'Use a fresh research directory; existing dependencies not overwritten.'}
if(-not(Test-Path $w)){New-Item -ItemType Directory $w|Out-Null}
$records=Get-Content (Join-Path $v 'dependencies.json') -Raw|ConvertFrom-Json
foreach($x in $records){
 if($x.url -notlike 'https://files.pythonhosted.org/*' -or $x.filename -notmatch '^[a-zA-Z0-9._-]+-cp313-cp313-win_amd64\.whl$'){throw 'unexpected package source'}
 $f=Join-Path $w $x.filename
 if(-not(Test-Path $f) -or (Get-FileHash $f -Algorithm SHA256).Hash -ne $x.sha256){
 & curl.exe --fail --silent --show-error --location --max-time 150 --output "$f.part" $x.url
 if($LASTEXITCODE -or (Get-FileHash "$f.part" -Algorithm SHA256).Hash -ne $x.sha256){throw 'download/hash'}
 Move-Item "$f.part" $f -Force
 }
}
$env:PIP_DISABLE_PIP_VERSION_CHECK='1'
$files=@($records|ForEach-Object{Join-Path $w $_.filename})
& $Python -I -B -m pip --isolated install --no-index --no-deps --only-binary=:all: --no-cache-dir --no-compile --target $target @files
if($LASTEXITCODE){throw 'isolated installation'}
