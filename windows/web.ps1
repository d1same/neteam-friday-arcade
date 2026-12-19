# Build from the same Godot project and imported textures as the Windows package.
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$god="$PWD\sdk\godot\Godot_v4.5.1-stable_win64_console.exe"
if(!(Test-Path sdk/godot/templates/web_nothreads_release.zip)){
 tar -xf sdk/Godot_v4.5.1-stable_export_templates.tpz -C sdk/godot templates/web_nothreads_release.zip
 if($LASTEXITCODE){throw 'Web template extraction failed'}
}
node windows/content.mjs
if($LASTEXITCODE){throw 'Web data preparation failed'}
node windows/sound.mjs
if($LASTEXITCODE){throw 'Sound build failed'}
New-Item -ItemType Directory -Force downloads/play,windows/out | Out-Null
& $god --headless --path native --script relief.gd
if($LASTEXITCODE){throw 'Surface build failed'}
& $god --headless --path native --import *> windows/out/web-import.log
if($LASTEXITCODE){throw 'Godot import failed'}
node windows/textures.mjs
if($LASTEXITCODE){throw 'Texture preparation failed'}
& $god --headless --path native --import *> windows/out/web-resize.log
if($LASTEXITCODE){throw 'Texture import failed'}
& $god --headless --path native --export-release LAN "$PWD\downloads\play\index.html" *> windows/out/web-export.log
if($LASTEXITCODE -or (Select-String windows/out/web-export.log -Pattern 'SCRIPT ERROR|ERROR:')){throw 'Web export failed. See windows/out/web-export.log'}
node windows/web.mjs
if($LASTEXITCODE){throw 'Compression failed'}
