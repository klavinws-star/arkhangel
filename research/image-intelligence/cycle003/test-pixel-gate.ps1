$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$p=Join-Path $env:TEMP ('ark-image-gate-'+[guid]::NewGuid().ToString('N'))
[IO.Directory]::CreateDirectory($p)|Out-Null
try{
 function Make([string]$name,[int]$w,[int]$h,[int[]]$points){
  $b=[Drawing.Bitmap]::new($w,$h)
  try{for($y=0;$y -lt $h;$y++){for($x=0;$x -lt $w;$x++){$b.SetPixel($x,$y,[Drawing.Color]::Black)}};for($i=0;$i -lt $points.Count;$i+=2){$b.SetPixel($points[$i],$points[$i+1],[Drawing.Color]::White)};$b.Save((Join-Path $p $name),[Drawing.Imaging.ImageFormat]::Png)}finally{$b.Dispose()}
 }
 Make 'a.png' 8 8 @(); Make 'b.png' 8 8 @(2,2,3,3); Make 'c.png' 8 8 @(2,2,4,4); Make 'd.png' 9 8 @()
 $s=Join-Path $PSScriptRoot 'pixel-gate.ps1';$a=Join-Path $p 'a.png';$rect=@(2,2,4,4)
 $same=& $s -Before $a -After $a -Rect $rect; if(!$same.outsideExact -or $same.changedInside -ne 0){throw 'identity'}
 $local=& $s -Before $a -After (Join-Path $p 'b.png') -Rect $rect; if(!$local.outsideExact -or $local.changedInside -ne 2 -or $local.outsidePixels -ne 60 -or $local.insideMAE -ne 127.5){throw 'local'}
 $spill=& $s -Before $a -After (Join-Path $p 'c.png') -Rect $rect; if($spill.outsideExact -or $spill.changedOutside -ne 1 -or $spill.changedInside -ne 1){throw 'spill'}
 $caught=$false;try{& $s -Before $a -After (Join-Path $p 'd.png') -Rect $rect|Out-Null}catch{if($_.Exception.Message -like 'Dimension mismatch*'){$caught=$true}else{throw}};if(!$caught){throw 'dimensions'}
 $caught=$false;try{& $s -Before $a -After $a -Rect @(2,2,9,4)|Out-Null}catch{if($_.Exception.Message -like 'Invalid half-open*'){$caught=$true}else{throw}};if(!$caught){throw 'rectangle'}
 $all=& $s -Before $a -After $a -Rect @(0,0,8,8);if($all.outsideExact -or $all.outsidePixels -ne 0 -or $null -ne $all.outsideMAE){throw 'no outside'}
 'PASS 6/6: identity, local edit, outside spill, dimension mismatch, invalid ROI, empty outside'
}finally{Remove-Item -LiteralPath $p -Recurse -Force}
