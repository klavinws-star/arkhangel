$ErrorActionPreference='Stop'
$p=$PSScriptRoot
$f=Join-Path $p 'reference.png'
if(-not (Test-Path $f)){Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/scikit-image/scikit-image/v0.24.0/skimage/data/brick.png' -OutFile $f -TimeoutSec 20}
if((Get-FileHash $f -Algorithm SHA256).Hash -ne '7966CAF324F6BA843118D98F7A07746D22F6A343430ADD0233ECA5F6EAAA8FCF'){throw 'reference hash'}
Add-Type -AssemblyName System.Drawing
$b=[Drawing.Bitmap]::new($f)
try{
 $v=[Collections.Generic.List[byte]]::new()
 for($y=0;$y -lt 112;$y++){for($x=0;$x -lt 128;$x++){$a=$b.GetPixel(184+$x,120+$y);$v.Add($a.R);$v.Add($a.G);$v.Add($a.B)}}
 $out=Join-Path $p 'reference-rgb.bin'
 [IO.File]::WriteAllBytes($out,$v.ToArray())
 if((Get-FileHash $out -Algorithm SHA256).Hash -ne '35F364E99BAF60E2B1EBB695E2E865E5BA095BBFA3758AEC9AF2ACF781A68835'){throw 'RGB hash'}
}finally{$b.Dispose()}
