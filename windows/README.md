# Windows release operations

Use Windows x64, PowerShell 7, Node 24 x64, .NET Framework 4.8 and a recent .NET SDK. Build from a clean local checkout. The release is specific to the supplied HTTP or HTTPS origin.

## Toolchain

1. Use [Godot 4.5.1 stable](https://godotengine.org/download/archive/4.5.1-stable/) for Windows x64, standard edition. Extract both the editor and console wrapper directly under sdk/godot.
2. In the corresponding export_templates.tpz ZIP archive, extract templates/windows_release_x86_64.exe as sdk/godot/native.exe. Include Godot's license.txt and copyright.txt in sdk/godot. Check the editor ZIP and template archive against the official SHA512-SUMS.txt.
3. Copy the license for the exact installed [Node distribution](https://github.com/nodejs/node/blob/v24.17.0/LICENSE) to sdk/node-license.txt. The packager uses that node.exe for offline practice. WiX 4.0.6 is installed locally under sdk/wix when absent.
4. Use npm ci. The optimized GLBs and samples are tracked. To regenerate the GLBs only, place the upstream files listed in the credits in sdk/ using the names in windows/optimize.mjs. Run that tool in an isolated Node environment with @gltf-transform/core, extensions and functions 4.2.1 and meshoptimizer 0.24.0.

## Build and verify

```powershell
npm ci
npm test
pwsh -File windows/build.ps1 -Server http://arcade.lan:4802 -Version 4.0.0
pwsh -File windows/web.ps1
pwsh -File windows/verify.ps1 -BuildDir 'windows/out/<version-guid>'
```

For a completely new signing identity only, pass -InitializeSigningKey once. The Windows user RSA key container is NeteamArcadeReleaseV2. Keep that account and a secure backup of the key. Never publish the private key. Increasing the three-part release version and reusing the key is required for automatic upgrades.

The build exports the Godot pack and release template, generated map data, baked normal maps, audio and an isolated practice bundle. The WiX per-user MSI keeps the existing upgrade family and uses an upgrade transaction with rollback. The small setup EXE pins the full package SHA-256, downloads it with a progress bar and launches Windows Installer after verification. The signed release manifest pins the setup EXE. This keeps updates within the earlier client's download limit. The signature is for the app's updater. It does not provide Windows Authenticode publisher verification. Distribute the first installer from a trusted location.

The verification script checks the signature, rejects tampering, tests installation and upgrade with isolated product and component IDs, confirms the installed pack hash, checks downgrade rejection and removes the temporary product.

For a rendering smoke test, copy test/native-smoke.gd to a disposable local directory outside the exported pack. In a temporary copy of the script replace res://../reports/ with an absolute, forward-slash output directory ending in /. Run the staged app/game/Arcade.exe with --resolution 1280x720 --script <absolute-script-path> --log-file <absolute-log-path>. This starts local practice and writes real frame captures and stereo float mix samples. Use a test Windows account. The editor-only native-photo.gd fixture expects exported match snapshots in res://frames.json. Test scripts are excluded from the shipped game.

## Arena animation and replay tests

Use a local development copy after building to populate native/art, native/normal, native/content.json and imported assets. The tests under test/ stay outside the shipped pack. To check camera movement, compare the rig pose with the held grip and export a scripted 8-second demonstration, run the following from the repository root.

```powershell
$god = "$PWD\sdk\godot\Godot_v4.5.1-stable_win64_console.exe"
node test/native-motion.mjs
node test/native-demo.mjs
Copy-Item test/native-motion.gd,test/native-demo.gd,test/native-rig.gd native/
& $god --headless --path native --script native-motion.gd
& $god --headless --path native --script native-rig.gd
& $god --path native --resolution 1280x720 --script native-demo.gd --write-movie ../reports/laser.avi --fixed-fps 60
```

The replay fixtures include strafing, stairs, dash, jumps, pad launches, an attached hook and a fall into the gap. They compare the camera origin with the server reconstruction, excluding live network delay and packet loss. The demo uses deliberately scripted movement and wall shots with scoring disabled. Frame timing from movie export is unsuitable for performance measurements.

## Browser package

Place the same verified template archive at sdk/Godot_v4.5.1-stable_export_templates.tpz or extract templates/web_nothreads_release.zip under sdk/godot. Run windows/web.ps1 in the same checkout. It exports the single-threaded WebGL 2 build and precompresses the engine, game pack and loader. Keep the whole downloads/play directory together. Test with npm run build, npx playwright install chromium and node test/web4.mjs with arguments apex, apex roam, pulse hq and orbit separately on a Windows GPU machine. For the original cockpit, steering wheel, train and jet models, run `blender --background --python windows/studio.py -- native/models` from the repository root with Blender 4.3. To add a real Windows pilot to the Sky Duel browser test, set CROSSPLAY_EXE to the full path of the packaged game/Arcade.exe before running node test/web4.mjs orbit.

The HTTP fallback in windows/web.mjs is specific to the verified Godot 4.5.1 single-thread loader. It supports private IPv4 LAN addresses and the local test name arcade.test in browsers with Web Audio and ScriptProcessor. Web Audio samples play without the AudioWorklet position meter. Use HTTPS for DNS hostnames and when the browser removes ScriptProcessor support. Browser matches wait up to 25 seconds for first frames before starting the countdown.

## Publish

Keep NeteamArcadeSetup.exe, NeteamArcade.msi and release.json together under downloads/. Verify the target LAN origin and build the Docker image locally. Check rooms for active and queued players before replacing the service. Preserve the Compose project name, ports and /data mapping. After deployment, check /health and compare the SHA-256 of both served installers with the verified build. Check the manifest signature against the previous release key. CI exports the browser game automatically. The registry image omits the site-specific Windows files.

Native settings and local practice data use %APPDATA%\Neteam Solutions\Arcade\Native. Server results live in the named SQLite volume. The prior WebView2 data directory is left intact. Browser profiles can issue a one-time code on the LAN download page. A Windows-only v2 identity is not imported automatically.
