# Run on a Windows build machine. All MSI registrations are isolated by a unique ID.
param([Parameter(Mandatory=$true)][string]$BuildDir)
$ErrorActionPreference='Stop'
$env:DOTNET_ROLL_FORWARD='Major'
$dir=(Resolve-Path $BuildDir).Path
$test='ArcadeQA-'+(New-Guid).ToString('N')
$location=Join-Path $env:LOCALAPPDATA "Programs\$test"
if(Test-Path $location){throw 'Test directory already exists'}
$wix=(Resolve-Path "$PSScriptRoot\..\sdk\wix\wix.exe").Path
$setup=Join-Path $dir 'NeteamArcadeSetup.exe'
$release=Get-Content "$dir\release.json" -Raw|ConvertFrom-Json
$hash=(Get-FileHash $setup).Hash
if($release.sha256 -ne $hash){throw 'Incorrect hash'}
$assembly=[Reflection.Assembly]::Load([IO.File]::ReadAllBytes($setup))
$stream=$assembly.GetManifestResourceStream('game.msi')
if([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($stream)).Replace('-','') -ne (Get-FileHash "$dir\Game.msi").Hash){throw 'Embedded package differs'}
$stream.Dispose()
$key=$assembly.GetType('Build').GetField('Key').GetRawConstantValue()
$rsa=[Security.Cryptography.RSACryptoServiceProvider]::new()
$rsa.PersistKeyInCsp=$false
$rsa.FromXmlString($key)
$sig=[Convert]::FromBase64String($release.signature)
$data=[Text.Encoding]::UTF8.GetBytes("NeteamArcade`n$($release.version)`n$hash")
if(!$rsa.VerifyData($data,'SHA256',$sig)){throw 'Invalid signature'}
$data[0]=0
if($rsa.VerifyData($data,'SHA256',$sig)){throw 'Accepted changed payload'}
Write-Output 'Embedded MSI, publisher key, checksum and tamper rejection verified'
# Same file and upgrade layout, different product family and component identities.
$source=Get-Content "$dir\Game.wxs" -Raw
$source=$source.Replace('F2ADC164-4A44-4F10-8553-D1755B6F196F',(New-Guid).ToString())
$source=$source.Replace('Name="NeteamArcade"',"Name=`"$test`"").Replace('Name="Neteam Arcade"',"Name=`"$test`"").Replace('Software\Neteam Solutions\Arcade\Files',"Software\$test\Files")
$source=[regex]::Replace($source,'Guid="[\da-f-]+"',{param($m) 'Guid="'+(New-Guid)+'"'})
if($source.Contains('Neteam Solutions\Arcade\Files') -or $source.Contains('Name="NeteamArcade"') -or !$source.Contains($test)){throw 'Test isolation failed'}
function Invoke-TestMsi($op,$file,$name){
  $proc=Start-Process -FilePath "$env:windir\System32\msiexec.exe" -ArgumentList "$op `"$dir\$file.msi`" /qn /norestart /L*v `"$dir\$name.log`"" -WindowStyle Hidden -PassThru -Wait
  return $proc.ExitCode
}
$installed=$null
try{
  foreach($n in 1,2){
    $file="test$n"
    $source.Replace("Version=`"$($release.version)`"","Version=`"1.0.$n`"")|Set-Content "$dir\$file.wxs" -Encoding UTF8
    & $wix build "$dir\$file.wxs" -arch x64 -intermediateFolder "$dir\obj$file" -o "$dir\$file.msi"
    if($LASTEXITCODE){throw 'Test build failed'}
    $status=Invoke-TestMsi '/i' $file $file
    if($status){throw "Test installation failed with $status"}
    $installed=$file
    if(!(Test-Path "$location\NeteamArcade.exe")){throw 'Executable missing'}
    if((Get-FileHash "$location\game\main.js").Hash -ne (Get-FileHash "$dir\app\game\main.js").Hash){throw 'Installed game content mismatch'}
    Write-Output "Installed test version $n"
  }
  $status=Invoke-TestMsi '/i' 'test1' 'downgrade'
  if($status -ne 1603){throw "Unexpected downgrade result $status"}
  Write-Output 'Downgrade rejected'
}finally{
  if($installed){
    $status=Invoke-TestMsi '/x' $installed 'uninstall'
    if($status -or (Test-Path "$location\NeteamArcade.exe")){throw "Uninstall failed. Check $dir\uninstall.log"}
    Write-Output 'Removed test installation'
  }
}
