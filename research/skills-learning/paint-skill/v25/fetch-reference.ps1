$ErrorActionPreference='Stop'
$p=$PSScriptRoot
$f=Join-Path $p 'reference.png'
if(-not (Test-Path $f)){Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/scikit-image/scikit-image/v0.24.0/skimage/data/astronaut.png' -OutFile $f -TimeoutSec 20}
if((Get-FileHash $f -Algorithm SHA256).Hash -ne '88431CD9653CCD539741B555FB0A46B61558B301D4110412B5BC28B5E3EA6CB5'){throw 'reference hash mismatch'}
Add-Type -AssemblyName System.Drawing
$b=[Drawing.Bitmap]::new($f)
try{
 if($b.Width -ne 512 -or $b.Height -ne 512){throw 'dimensions'}
 $v=[Collections.Generic.List[byte]]::new()
 for($y=0;$y -lt 240;$y++){for($x=0;$x -lt 200;$x++){$c=$b.GetPixel(125+$x,5+$y);$v.Add($c.R);$v.Add($c.G);$v.Add($c.B)}}
 [IO.File]::WriteAllBytes((Join-Path $p 'reference-rgb.bin'),$v.ToArray())
}finally{$b.Dispose()}
