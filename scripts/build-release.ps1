$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$Manifest = Get-Content -Raw (Join-Path $Root "manifest.json") | ConvertFrom-Json
$Version = $Manifest.version
$DistDir = Join-Path $Root "dist"
$StageDir = Join-Path $DistDir "_stage"
$ZipName = "Demo-MovieBox-Streaming-v$Version-chromium.zip"
$ZipPath = Join-Path $DistDir $ZipName

New-Item -ItemType Directory -Force -Path $DistDir | Out-Null
if (Test-Path $StageDir) { Remove-Item -Recurse -Force $StageDir }
if (Test-Path $ZipPath) { Remove-Item -Force $ZipPath }
New-Item -ItemType Directory -Force -Path $StageDir | Out-Null

$Include = @(
  "manifest.json",
  "README.md",
  "LICENSE",
  "background",
  "content",
  "icons",
  "player",
  "popup",
  "rules",
  "shared"
)

foreach ($item in $Include) {
  $src = Join-Path $Root $item
  if (Test-Path $src) {
    Copy-Item -Recurse -Force $src (Join-Path $StageDir $item)
  }
}

# Remove master high-res source PNG from distributable zip to keep package lean
$masterIcon = Join-Path $StageDir "icons\icon-master.png"
if (Test-Path $masterIcon) { Remove-Item -Force $masterIcon }

Compress-Archive -Path (Join-Path $StageDir "*") -DestinationPath $ZipPath -CompressionLevel Optimal
Remove-Item -Recurse -Force $StageDir

$hash = (Get-FileHash -Algorithm SHA256 $ZipPath).Hash.ToLower()
"$hash  $ZipName" | Set-Content -Encoding utf8 (Join-Path $DistDir "SHA256SUMS.txt")

Write-Host "Built: $ZipPath ($(([math]::Round((Get-Item $ZipPath).Length / 1KB, 1))) KB)"
Write-Host "SHA256: $hash"
