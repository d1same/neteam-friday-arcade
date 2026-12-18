# Windows release operations

Use a Windows build account with Node 24, PowerShell 7, .NET Framework 4.8, a recent .NET SDK and a working NuGet source. Build from a local copy of the repository. Use the same stable LAN origin that players use to open the game. For a first release only, initialize the Windows signing key.

```powershell
npm ci
pwsh -File windows/build.ps1 -Server http://arcade.lan:4802 -Version 2.0.0 -InitializeSigningKey
```

For future releases, increase the three-part version and **omit** `-InitializeSigningKey`. The script uses the current Windows user's RSA key container `NeteamArcadeReleaseV2`. Protect this account and back up the signing key using your organization's secure key backup process before retiring the build machine. Changing the key requires a trusted manual reinstall. Never put private keys in the repository, Docker image or downloads.

The release script pins the WebView2 SDK archive by SHA-256, uses WiX to build a single per-user MSI with an embedded cabinet, then embeds it in a Windows EXE. Package upgrades use one UpgradeCode and remove the old product after InstallInitialize. Windows Installer can roll back failed installation transactions. The setup EXE checks Windows architecture, waits for the previous process during an update and launches the game after success. Local preferences and device identity live in the WebView2 profile under `%LOCALAPPDATA%\Neteam Solutions\Arcade`. Ranked and online practice scores stay in the server's SQLite database.

## Verify and publish

1. Run `npm test`. Optionally pass `-TestClient` to the build to compile the separate hidden QA client in the output directory. It has a temporary profile and never ships in the MSI.
2. Run `pwsh -File windows/verify.ps1 -BuildDir <build-output-directory>` on a test account. This checks the embedded MSI, signed manifest and rejection of altered bytes. It installs two isolated test products in order, checks downgrade rejection and removes them. Their product family, registry, program directory and shortcuts are unique.
3. Publish **both** `downloads/NeteamArcadeSetup.exe` and `downloads/release.json` by rebuilding the local Docker image with `docker compose -f docker-compose.yml -f docker-compose.build.yml build`. These files are intentionally excluded from Git. Preserve the Compose project name and data volume. Wait for rooms to empty, then run `docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --no-build --pull never --wait`. A generic registry image does not include the LAN artifacts.
4. Verify `/health`, the installer SHA-256 against the manifest, and an in-app check. Keep the previous image for rollback. If a shipped client needs a fix, publish a higher version with the same key. Clients reject downgrades.

The updater checks an RSA/SHA-256 signature over the product, version and EXE digest using a public key embedded in the app. Downloads use the configured server only. A mismatch or unavailable server leaves the existing app in place. This is separate from Authenticode. Until your organization signs the installer with a trusted Windows publisher certificate, Windows can warn about the initial EXE. Use a trusted LAN distribution channel and verify the initial hash out of band. If adding Authenticode, sign before generating the signed manifest. Use a trusted private network for game traffic and pairing codes.
