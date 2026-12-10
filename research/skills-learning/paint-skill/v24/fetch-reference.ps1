$ErrorActionPreference='Stop'
$p=$PSScriptRoot
$f=Join-Path $p 'reference-crop.jpg'
if(-not (Test-Path $f)){Invoke-WebRequest -UseBasicParsing -Uri 'https://robotregistry.net/media/nasa-valkyrie/hero.jpg' -OutFile $f -TimeoutSec 20}
if((Get-FileHash $f -Algorithm SHA256).Hash -ne '983A4BB435594420E12924CE926600DED66C3FBED740F62D7095FDDCF5C46D9C'){throw 'reference hash mismatch'}
Add-Type -AssemblyName System.Drawing
$b=[Drawing.Bitmap]::new($f)
try{
 if($b.Width -ne 1000 -or $b.Height -ne 1000){throw 'dimensions'}
 $v=[Collections.Generic.List[byte]]::new()
 for($y=0;$y -lt 225;$y++){for($x=0;$x -lt 225;$x++){$c=$b.GetPixel([int][math]::Floor(($x+.5)*$b.Width/225),[int][math]::Floor(($y+.5)*$b.Height/225));$v.Add($c.R);$v.Add($c.G);$v.Add($c.B)}}
 [IO.File]::WriteAllBytes((Join-Path $p 'reference-crop-rgb.bin'),$v.ToArray())
}finally{$b.Dispose()}
