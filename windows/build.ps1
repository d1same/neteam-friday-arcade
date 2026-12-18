param(
  [Parameter(Mandatory=$true)][string]$Server,
  [string]$Version='2.0.0',
  [switch]$TestClient,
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
$ver='1.0.4402.50'
if(!(Test-Path sdk\webview.zip)){
  Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$ver/microsoft.web.webview2.$ver.nupkg" -OutFile sdk\webview.zip -UseBasicParsing
}
if((Get-FileHash sdk\webview.zip).Hash -ne 'CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'){throw 'Unexpected WebView SDK'}
Expand-Archive sdk\webview.zip sdk\webview -Force
node build.mjs
if($LASTEXITCODE){throw 'JS build failed'}
Get-ChildItem dist\* -File -Exclude *.gz,city.webp,pulse.webp | Copy-Item -Destination $game
if(!(Test-Path "$game\index.html") -or !(Test-Path "$game\practice.js")){throw 'Game files missing'}
Copy-Item docs\third-party.md "$stage\ThirdParty.txt"
Copy-Item sdk\webview\lib\net462\Microsoft.Web.WebView2.Core.dll,sdk\webview\lib\net462\Microsoft.Web.WebView2.WinForms.dll,sdk\webview\runtimes\win-x64\native\WebView2Loader.dll,sdk\webview\LICENSE.txt,sdk\webview\NOTICE.txt $stage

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
$app=@("/r:$stage\Microsoft.Web.WebView2.Core.dll","/r:$stage\Microsoft.Web.WebView2.WinForms.dll",'/r:System.Web.Extensions.dll','/r:System.Net.Http.dll')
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
& $csc @common "/resource:$out\Game.msi,game.msi" "/out:$exe" windows\Setup.cs "$out\Build.cs"
if($LASTEXITCODE){throw 'Setup build failed'}
$hash=(Get-FileHash $exe).Hash
$payload=[Text.Encoding]::UTF8.GetBytes("NeteamArcade`n$Version`n$hash")
$signature=[Convert]::ToBase64String($rsa.SignData($payload,'SHA256'))
@{version=$Version;sha256=$hash;signature=$signature} | ConvertTo-Json | Set-Content "$out\release.json" -Encoding ASCII
if((Get-Content "$out\release.json" -Raw|ConvertFrom-Json).sha256 -ne $hash){throw 'Manifest did not match installer'}
Copy-Item $exe,"$out\release.json" downloads -Force
if($TestClient){
 & $csc @common @app /define:QA "/out:${stage}\Test.exe" windows\App.cs windows\Test.cs "$out\Build.cs"
 if($LASTEXITCODE){throw 'QA build failed'}
}
Write-Output "Built $out"
