param(
  [Parameter(Mandatory=$true)][string]$Server,
  [string]$Version='4.0.0',
  [switch]$InitializeSigningKey
)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
if ($Server -notmatch '^https?://[a-zA-Z0-9.-]+(:\d+)?$' -or $Version -notmatch '^\d+\.\d+\.\d+$') {throw 'Expected an HTTP origin without a trailing slash, and a three-part numeric version'}
$env:DOTNET_ROLL_FORWARD='Major'
$base=(Get-Location).Path
$csc="$env:SystemRoot\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$wix="$base\sdk\wix\wix.exe"
$out="$base\windows\out\$Version-$(New-Guid)"
$stage="$out\app"
$game="$stage\game"
New-Item $game -ItemType Directory -Force | Out-Null
New-Item sdk,downloads -ItemType Directory -Force | Out-Null
if(!(Test-Path $wix)){
  dotnet tool install --tool-path sdk/wix wix --version 4.0.6
  if($LASTEXITCODE){throw 'WiX failed'}
}
$god="$base\sdk\godot\Godot_v4.5.1-stable_win64_console.exe"
if(!(Test-Path $god)){throw 'See windows/README.md to prepare the Godot SDK'}
node windows/content.mjs
if($LASTEXITCODE){throw 'Native data preparation failed'}
node windows/sound.mjs
if($LASTEXITCODE){throw 'Sound build failed'}
& $god --headless --path native --script relief.gd
if($LASTEXITCODE){throw 'Surface build failed'}
& $god --headless --path native --import *> "$out\import.log"
if($LASTEXITCODE){throw 'Godot import failed'}
$reimport=$false
foreach($item in Get-ChildItem native\models\*.webp.import){
 $s=Get-Content $item.FullName -Raw
 if($s.Contains('process/size_limit=0')){
  $s.Replace('process/size_limit=0','process/size_limit=512') | Set-Content $item.FullName -Encoding UTF8
  $reimport=$true
 }
}
if($reimport){
 & $god --headless --path native --import *> "$out\resize.log"
 if($LASTEXITCODE){throw 'Godot texture import failed'}
}
& $god --headless --path native --export-pack Windows "$game\Arcade.pck" *> "$out\export.log"
if($LASTEXITCODE -or !(Test-Path "$game\Arcade.pck") -or (Select-String -Path "$out\export.log" -Pattern 'SCRIPT ERROR|ERROR:')){throw "Godot export failed. See $out\export.log"}
Copy-Item sdk\godot\native.exe "$game\Arcade.exe"
Copy-Item (Get-Command node.exe).Source "$game\node.exe"
Copy-Item windows\out\practice.cjs $game
Copy-Item docs\third-party.md "$stage\ThirdParty.txt"
Copy-Item node_modules\ws\LICENSE "$stage\ws-license.txt"
Copy-Item docs\native-credits.txt,docs\avatar-studio.txt,docs\rocketbox.md,docs\car-license.md,sdk\godot\license.txt,sdk\godot\copyright.txt,sdk\node-license.txt $stage

# Keep the signing key in the Windows user key store, never in the checkout or distribution.
$csp=New-Object System.Security.Cryptography.CspParameters(24)
$csp.KeyContainerName='NeteamArcadeReleaseV2'
if(!$InitializeSigningKey){$csp.Flags=[Security.Cryptography.CspProviderFlags]::UseExistingKey}
$rsa=New-Object Security.Cryptography.RSACryptoServiceProvider(3072,$csp)
$public=$rsa.ToXmlString($false)
"internal static class Build { public const string Version = `"$Version`", Server = `"$Server`", Key = `"$public`"; }" | Set-Content "$out\Build.cs" -Encoding ASCII
Add-Type -AssemblyName System.Drawing
$logo=[Drawing.Image]::FromFile("$base\public\company.png")
$bitmap=New-Object Drawing.Bitmap(128,128)
$g=[Drawing.Graphics]::FromImage($bitmap)
$g.Clear([Drawing.Color]::FromArgb(12,22,38))
$g.DrawImage($logo,(New-Object Drawing.Rectangle(17,0,94,128)),0,0,170,233,[Drawing.GraphicsUnit]::Pixel)
$g.Dispose()
$icon=[Drawing.Icon]::FromHandle($bitmap.GetHicon())
$stream=[IO.File]::Create("$out\game.ico")
$icon.Save($stream)
$stream.Dispose()
$logo.Dispose()
$common=@('/nologo','/optimize+','/target:winexe','/platform:x64',"/win32icon:$out\game.ico")
$app=@('/r:System.Web.Extensions.dll','/r:System.Net.Http.dll')
& $csc @common @app "/out:$stage\NeteamArcade.exe" windows\App.cs "$out\Build.cs"
if($LASTEXITCODE){throw 'Client build failed'}
$parts=''
$i=0
foreach($file in (Get-ChildItem $stage -Recurse -File | Sort-Object FullName)){
  $id="Item$i"
  $i++
  $dir=if($file.DirectoryName -eq $game){'GameDir'}else{'INSTALLDIR'}
  $seed=[Text.Encoding]::UTF8.GetBytes('NeteamArcadeV2/'+$file.Name)
  $guid=[Guid]::new([byte[]]([Security.Cryptography.SHA256]::Create().ComputeHash($seed)[0..15]))
  $shortcuts=''
  if($file.Name -eq 'NeteamArcade.exe'){
    $shortcuts='<Shortcut Id="StartArcade" Directory="ProgramMenuFolder" Name="Neteam Arcade" WorkingDirectory="INSTALLDIR" /><Shortcut Id="DesktopArcade" Directory="DesktopFolder" Name="Neteam Arcade" WorkingDirectory="INSTALLDIR" />'
  }
  $parts+=@"
  <Component Id="$id" Directory="$dir" Guid="$guid">
    <File Source="$($file.FullName)">$shortcuts</File>
    <RegistryValue Root="HKCU" Key="Software\Neteam Solutions\Arcade\Files" Name="$($file.Name)" Type="integer" Value="1" KeyPath="yes" />
  </Component>
"@
}
@"
<Wix xmlns="http://wixtoolset.org/schemas/v4/wxs">
 <Package Name="Neteam Arcade" Manufacturer="Neteam Solutions" Version="$Version" UpgradeCode="F2ADC164-4A44-4F10-8553-D1755B6F196F" Scope="perUser" Compressed="yes">
  <MajorUpgrade Schedule="afterInstallInitialize" DowngradeErrorMessage="A newer version of Neteam Arcade is installed." />
  <MediaTemplate EmbedCab="yes" />
  <Icon Id="GameIcon.ico" SourceFile="$out\game.ico" />
  <Property Id="ARPPRODUCTICON" Value="GameIcon.ico" />
  <StandardDirectory Id="ProgramMenuFolder" />
  <StandardDirectory Id="DesktopFolder" />
  <StandardDirectory Id="LocalAppDataFolder">
   <Directory Id="ProgramsDir" Name="Programs"><Directory Id="INSTALLDIR" Name="NeteamArcade"><Directory Id="GameDir" Name="game"/></Directory></Directory>
  </StandardDirectory>
  <Feature Id="Arcade">$parts</Feature>
 </Package>
</Wix>
"@ | Set-Content "$out\Game.wxs" -Encoding UTF8
& $wix build "$out\Game.wxs" -arch x64 -intermediateFolder "$out\obj" -o "$out\Game.msi"
if($LASTEXITCODE){throw 'MSI build failed'}
$exe="$out\NeteamArcadeSetup.exe"
$msiHash=(Get-FileHash "$out\Game.msi").Hash
"internal static class Payload { public const string Hash = `"$msiHash`"; }" | Set-Content "$out\Payload.cs" -Encoding ASCII
& $csc @common "/out:$exe" windows\Setup.cs "$out\Build.cs" "$out\Payload.cs"
if($LASTEXITCODE){throw 'Setup build failed'}
$hash=(Get-FileHash $exe).Hash
$payload=[Text.Encoding]::UTF8.GetBytes("NeteamArcade`n$Version`n$hash")
$signature=[Convert]::ToBase64String($rsa.SignData($payload,'SHA256'))
@{version=$Version;sha256=$hash;signature=$signature} | ConvertTo-Json | Set-Content "$out\release.json" -Encoding ASCII
if((Get-Content "$out\release.json" -Raw|ConvertFrom-Json).sha256 -ne $hash){throw 'Manifest did not match installer'}
Copy-Item $exe,"$out\release.json" downloads -Force
Copy-Item "$out\Game.msi" downloads\NeteamArcade.msi -Force
Write-Output "Built $out"
