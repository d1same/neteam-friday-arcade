# Neteam Arcade 3

A Windows x64 game client for the Neteam Solutions LAN. The native Godot application renders the games, handles input and mixes the audio. A Node 24 server in Docker runs the authoritative simulation and keeps the SQLite standings. Each game supports up to nine players plus spectators.

## Install and play

Visit your LAN server from a Windows 10 or 11 PC with .NET Framework 4.8 and an OpenGL 3.3 driver. Run **Install for Windows** while connected to the LAN. The alternative **Offline MSI** contains all game files. Setup creates Desktop and Start menu shortcuts. You can uninstall from Windows Installed apps.

Version 2 users can accept the update offered at startup. Leave the old installation in place. For subsequent releases the app checks at launch or under **Settings → Check for updates**. The installer is tied to a specific server address and release key.

The web page only serves downloads and account linking. To transfer a browser profile, use **Link my old player** in the original browser on the original LAN address, then enter the code in **Settings** in the Windows app within two minutes. To link a second native installation, use **Get code for another PC** on the first. Codes move access to the existing identity and do not merge separate histories. The old Windows WebView profile is separate. Version 3 starts a new native profile unless linked.

In **Settings** choose your name and character, aim sensitivity, vertical inversion, volume and quality. Adaptive changes rendering scale with measured frame rate. Economy uses a lower internal resolution. High adds multisampling. Press F for full screen, M to mute, Tab for scores or Esc for match options.

## Play with colleagues

**Enter room** creates or joins a waiting room. The first player picks the map, mode and bot settings and starts the match. Use **Join live** to take a seat in progress, **Watch** for a spectator view, or **Next** to queue. Spectators can use the arrow keys to switch players. An interrupted connection has a 12-second grace period in live matches.

| Game | Controls | Maps |
| --- | --- | --- |
| Pulse Arena | WASD, mouse aim, left click fire, right click grapple, Q sight, Space jump, Shift dash, E upload | Airgap, Skybridge, Pulse Plaza, Ice Station, Breakwater |
| Apex Rush | W accelerate, S brake, A/D steer, Space drift, Shift nitro | Three circuits with gates, barriers, slicks and jump ramps |
| Void Shift | Mouse aim, W/S forward and reverse, A/D strafe, left click fire, Space hold and release charge, Shift dash | Outer Belt, Twin Rift, The Eye |

Pulse supports free-for-all, team tag, capture the flag and relay siege. Void supports core rush and capture the flag. Use **Standings** to switch between seven days and all time, by game and ranking category. **Offline practice** starts a local simulation restricted to loopback with its own database.

## Run the LAN service

Use a dedicated Docker project name and keep the matching standings volume. Set ARCADE_PORT in .env if the default host port 4802 is in use. Keep player activity clear before restarting.

```sh
npm ci
npm run build
npm test
docker compose -f docker-compose.yml -f docker-compose.build.yml up --build -d
```

Build the Windows release first to include downloads. [Windows build and release guide](windows/README.md). Generic GHCR builds omit LAN-specific binaries. Avoid replacing the LAN image with a generic image unless you also mount your downloads. Keep the server on the trusted office network. Use HTTPS with a trusted certificate if deploying behind a reverse proxy. Back up /data before changing the deployment. Never remove the standings volume during updates.

The native scene and UI code is in native/. The old client/ renderer is retained for reference only. Only the steering test reference enters the Docker build stage. No browser gameplay code ships in the server or installer. See [native asset credits](docs/native-credits.txt).
