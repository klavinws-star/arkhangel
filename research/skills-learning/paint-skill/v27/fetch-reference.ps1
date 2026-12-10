$ErrorActionPreference='Stop'
$p=$PSScriptRoot
$f=Join-Path $p 'reference.png'
if(-not (Test-Path $f)){Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/scikit-image/scikit-image/v0.24.0/skimage/data/grass.png' -OutFile $f -TimeoutSec 20}
if((Get-FileHash $f -Algorithm SHA256).Hash -ne 'B6B6022426B38936C43A4AC09635CD78AF074E90F42FFA8227AC8B7452D39F89'){throw 'reference hash'}
Add-Type -AssemblyName System.Drawing
$b=[Drawing.Bitmap]::new($f)
try{
 $v=[Collections.Generic.List[byte]]::new()
 for($y=0;$y -lt 112;$y++){for($x=0;$x -lt 128;$x++){$a=$b.GetPixel(230+$x,320+$y);$v.Add($a.R);$v.Add($a.G);$v.Add($a.B)}}
 $out=Join-Path $p 'reference-rgb.bin'
 [IO.File]::WriteAllBytes($out,$v.ToArray())
 if((Get-FileHash $out -Algorithm SHA256).Hash -ne '354E6BB4118B85A45DB1FFEA48501B35F57144AF8361A0BE20E12213FF7BF2E6'){throw 'RGB hash'}
}finally{$b.Dispose()}
