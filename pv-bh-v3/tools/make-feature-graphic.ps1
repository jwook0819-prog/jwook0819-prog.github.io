# Google Play feature graphic (1024x500, opaque 24bpp PNG) generator - 한국어 + 영어 두 장
# Usage: powershell -ExecutionPolicy Bypass -File make-feature-graphic.ps1 [-OutDir <store\assets>]
# How: feature-graphic.template.html (게임의 로딩·홈 스타일, 인형은 ..\public\loading\*.webp 파일 경로로 참조) 를
#      Edge headless 로 한 번씩 캡처한다 (한국어 = 기본, 영어 = ?lang=en) -> 24bpp RGB(알파 없음) 로 다시 저장.
#      출력: feature_graphic.png (한국어), feature_graphic_en.png (영어)
param([string]$OutDir = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$game = Split-Path -Parent $here
if (-not $OutDir) { $OutDir = Join-Path (Split-Path -Parent $game) 'store\assets' }
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
if (-not (Test-Path $edge)) { $edge = 'C:\Program Files\Microsoft\Edge\Application\msedge.exe' }
$tpl = (Join-Path $here 'feature-graphic.template.html').Replace([string][char]92, '/')
$tmp = Join-Path $env:TEMP 'fg_build'
New-Item -ItemType Directory -Force $tmp | Out-Null
function Render($query, $outName) {
  $raw = Join-Path $tmp ($outName + '_raw.png')
  if (Test-Path $raw) { Remove-Item $raw -Force }
  $url = 'file:///' + $tpl + $query
  $p = Start-Process -FilePath $edge -ArgumentList @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1024,500', '--virtual-time-budget=6000', '--allow-file-access-from-files', "--user-data-dir=$tmp\profile_$outName", "--screenshot=$raw", $url) -PassThru
  if (-not $p.WaitForExit(90000)) { $p.Kill() }
  if (-not (Test-Path $raw)) { throw "screenshot failed: $outName" }
  $src = [System.Drawing.Image]::FromFile($raw)
  $bmp = New-Object System.Drawing.Bitmap(1024, 500, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.DrawImage($src, 0, 0, 1024, 500)
  $g.Dispose(); $src.Dispose()
  $out = Join-Path $OutDir $outName
  $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Output "saved $out"
}
Render '' 'feature_graphic.png'
Render '?lang=en' 'feature_graphic_en.png'
