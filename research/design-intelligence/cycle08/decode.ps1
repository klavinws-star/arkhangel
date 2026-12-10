# Decode only known historical fixture PNGs using Windows GDI+; no new dependencies.
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$root=Split-Path $PSScriptRoot -Parent
$out=Join-Path $PSScriptRoot 'evidence'
$paths=@('cycle02/evidence/before-index-390.png','cycle02/evidence/after-index-390.png','cycle02/evidence/final-index-390.png','cycle02/evidence/after-index-1280.png','cycle03/evidence/before-390.png','cycle03/evidence/after-390.png')
$inventory=@()
foreach($rel in $paths){
 $source=Join-Path $root $rel
 $img=[System.Drawing.Bitmap]::new($source)
 try{
  if($img.Width*$img.Height -gt 4000000){throw 'oversize fixture'}
  $rect=[System.Drawing.Rectangle]::new(0,0,$img.Width,$img.Height)
  $copy=$img.Clone($rect,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  try{
   $bits=$copy.LockBits($rect,[System.Drawing.Imaging.ImageLockMode]::ReadOnly,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
   try{
    $buf=New-Object byte[] ($img.Width*$img.Height*4)
    for($y=0;$y -lt $img.Height;$y++){[Runtime.InteropServices.Marshal]::Copy([IntPtr]::Add($bits.Scan0,$y*$bits.Stride),$buf,$y*$img.Width*4,$img.Width*4)}
    $name=($rel -replace '/','_')+'.bgra';[IO.File]::WriteAllBytes((Join-Path $out $name),$buf)
    $inventory+=@{path=$rel;raw=$name;width=$img.Width;height=$img.Height;sha256=(Get-FileHash $source -Algorithm SHA256).Hash.ToLower()}
   }finally{$copy.UnlockBits($bits)}
  }finally{$copy.Dispose()}
 }finally{$img.Dispose()}
}
[IO.File]::WriteAllText((Join-Path $out 'decoded.json'),($inventory|ConvertTo-Json -Depth 4))
