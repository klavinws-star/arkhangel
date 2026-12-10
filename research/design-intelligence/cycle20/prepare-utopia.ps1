$ErrorActionPreference='Stop'
$d='D:\ArkhangelDevelopment\DesignLab\private-type-020'
New-Item -ItemType Directory -Force $d | Out-Null
$f=Join-Path $d 'utopia-core-1.6.0.tgz'
Invoke-WebRequest -UseBasicParsing -Uri 'https://registry.npmjs.org/utopia-core/-/utopia-core-1.6.0.tgz' -OutFile $f -TimeoutSec 20
if((Get-FileHash $f).Hash.ToLower() -ne '7ea85886947b18289c3813491c45f637574d7a0a61f6d9966a602fbd1ba72f7a'){throw 'archive hash mismatch'}
$allowed=@('package/dist/index.js','package/dist/index.test.js','package/package.json','package/tsconfig.json','package/README.md','package/dist/index.d.ts','package/dist/index.test.d.ts','package/src/index.test.ts','package/src/index.ts')
$members=@(tar -tf $f)
if($LASTEXITCODE -ne 0 -or $members.Count -ne 9 -or @($members|Where-Object {$_ -notin $allowed}).Count){throw 'unexpected archive members'}
tar -xf $f -C $d
if($LASTEXITCODE -ne 0 -or (Get-FileHash (Join-Path $d 'package/dist/index.js')).Hash.ToLower() -ne '9abbf6182dc92727d6b13248638eabb6450c81a79f310896cd2bb5a459fd6ecb'){throw 'runtime hash mismatch'}
Write-Output 'Utopia original runtime ready; no npm installation'
