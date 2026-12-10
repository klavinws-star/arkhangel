param([Parameter(Mandatory=$true)][string]$Before,[Parameter(Mandatory=$true)][string]$After,[Parameter(Mandatory=$true)][int[]]$Rect)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$a=[Drawing.Bitmap]::new((Resolve-Path -LiteralPath $Before).Path)
$b=$null
try {
 $b=[Drawing.Bitmap]::new((Resolve-Path -LiteralPath $After).Path)
 if($a.Width -ne $b.Width -or $a.Height -ne $b.Height){throw 'Dimension mismatch: compare without resizing'}
 if($Rect.Count -ne 4 -or $Rect[0] -lt 0 -or $Rect[1] -lt 0 -or $Rect[2] -gt $a.Width -or $Rect[3] -gt $a.Height -or $Rect[0] -ge $Rect[2] -or $Rect[1] -ge $Rect[3]){throw 'Invalid half-open rectangle'}
 $inside=0L;$outside=0L;$ci=0L;$co=0L;$sumI=0L;$sumO=0L
 for($y=0;$y -lt $a.Height;$y++){for($x=0;$x -lt $a.Width;$x++){
  $p=$a.GetPixel($x,$y);$q=$b.GetPixel($x,$y)
  $delta=[math]::Abs([int]$p.R-[int]$q.R)+[math]::Abs([int]$p.G-[int]$q.G)+[math]::Abs([int]$p.B-[int]$q.B)
  $changed=($delta -ne 0)
  if($x -ge $Rect[0] -and $x -lt $Rect[2] -and $y -ge $Rect[1] -and $y -lt $Rect[3]){$inside++;$sumI+=$delta;if($changed){$ci++}}
  else{$outside++;$sumO+=$delta;if($changed){$co++}}
 }}
 [pscustomobject]@{width=$a.Width;height=$a.Height;rect=$Rect;insidePixels=$inside;outsidePixels=$outside;changedInside=$ci;changedOutside=$co;outsideExact=($outside -gt 0 -and $co -eq 0);insideMAE=($sumI/(3.0*$inside));outsideMAE=$(if($outside -gt 0){$sumO/(3.0*$outside)}else{$null})}
}finally{if($b){$b.Dispose()};$a.Dispose()}
