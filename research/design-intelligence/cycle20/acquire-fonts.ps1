$ErrorActionPreference='Stop'
$root='D:\ArkhangelDevelopment\DesignLab\private-type-020'
$pin='0971bed9ebd93c249db44ee5a31ec097da47fe24'
New-Item -ItemType Directory -Force $root | Out-Null
$u=New-Object Text.UTF8Encoding($false)
$items=@(
@('Inter','inter','Inter[opsz,wght].ttf'),
@('Manrope','manrope','Manrope[wght].ttf'),
@('Golos Text','golostext','GolosText[wght].ttf'),
@('Onest','onest','Onest[wght].ttf'),
@('Literata','literata','Literata[opsz,wght].ttf'),
@('Unbounded','unbounded','Unbounded[wght].ttf'),
@('Cormorant Garamond','cormorantgaramond','CormorantGaramond[wght].ttf'),
@('IBM Plex Mono','ibmplexmono','IBMPlexMono-Regular.ttf'),
@('Outfit','outfit','Outfit[wght].ttf')
)
$result=@()
foreach($it in $items){
 $name,$slug,$file=$it
 try {
 $base='https://raw.githubusercontent.com/google/fonts/'+$pin+'/ofl/'+$slug+'/'
 $fontUrl=$base+[uri]::EscapeDataString($file)
 $target=Join-Path $root ($slug+'.ttf')
 Invoke-WebRequest -UseBasicParsing -Uri $fontUrl -OutFile $target -TimeoutSec 10
 $license=Join-Path $root ($slug+'-OFL.txt')
 Invoke-WebRequest -UseBasicParsing -Uri ($base+'OFL.txt') -OutFile $license -TimeoutSec 10
 $l=[IO.File]::ReadAllText($license)
 if($l -notmatch 'SIL OPEN FONT LICENSE'){throw 'license gate'}
 $result += [ordered]@{family=$name;slug=$slug;source=$fontUrl;license=($base+'OFL.txt');fontHash=(Get-FileHash $target).Hash.ToLower();licenseHash=(Get-FileHash $license).Hash.ToLower();bytes=(Get-Item $target).Length;status='acquired'}
 Write-Output "OK $name"
 }catch{ $result += [ordered]@{family=$name;slug=$slug;status='failed';error=$_.Exception.Message};Write-Output "FAIL $name $($_.Exception.Message)"}
}
[IO.File]::WriteAllText((Join-Path (Get-Location) 'cycle20/font-sources.json'),(ConvertTo-Json -InputObject $result -Depth 5),$u)
