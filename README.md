# Neteam Arcade

Three original multiplayer games for the Neteam Solutions LAN. One Docker server hosts Windows and browser players together, with up to nine players per game plus spectators.

## Windows edition

Open the LAN lobby, click **Install for Windows** and run **NeteamArcadeSetup.exe**. The per-user setup adds Desktop and Start menu shortcuts. Use Windows 10/11 x64 with .NET Framework 4.8, the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) and a WebGL 2 capable graphics driver. The game uses the system web renderer and ships local maps, textures, fonts and a practice simulation. **Offline practice** works without a server connection and keeps the last 250 results on this PC.

To keep an existing profile, open **Settings → Link to Windows** in the browser lobby. Leave it open and enter the private code in **Settings → Link browser profile** in Windows within two minutes. This moves the active session and associates the Windows device with the existing server identity. It does not merge two sets of earlier results.

The client checks for updates at startup. **Settings → Check for updates** repeats the check. Accept an update to download, verify, install and relaunch. Keep the current installation in place. The MSI replaces it inside a rollback transaction. Uninstall from Windows Installed apps. The local profile and server history are separate from installed program files.

The installer is specific to a LAN address and release key. See [building and maintaining the Windows release](windows/README.md). A generic Docker image built without the installer serves the browser games only.

![Live match options in Neteam Arcade](docs/live.jpg)

## Get a game going

1. Use a recent desktop browser with hardware acceleration and WebGL 2, a keyboard and a mouse. Click your portrait in the upper right to choose a display name and one of nine office and IT characters. **Save profile** remembers your choice in this browser.
2. Click **Play now** to open a room or **Join room** to join a teammate. **Invite players** copies the lobby link. Use the server's LAN address when inviting from another machine.
3. The first person in the waiting room is the host. Choose a mode in Pulse Arena or Void Shift, pick a map and set the number of computer rivals. **Mixed skill** is the default. Choose **Casual** for a gentler pace or **Competitive** for a challenge. Click **Start match** when everyone is ready.
4. Press **Tab** to see standings, **F** for fullscreen and **M** for sound. Open **Menu** to leave. The round continues for everyone else. Each game has its own room.

### Arriving during a match

- **Join live** puts you in an open seat or replaces a bot. A substitute driver takes over the car’s position in the race. In Relay Siege, if the seat has no life left, you enter at the next round.
- **Watch live** lets you follow the action without using a player seat. Switch players with the arrow keys, number keys 1–9 or the player selector. Use **Join live** to start playing when a seat is available.
- **Join next** holds your place in line. You can watch while waiting. When the match ends, the server offers available seats in order of arrival.

![Following a player in Pulse Arena](docs/watch.jpg)

### Capture the flag

![Capture the flag on Airgap](docs/ctf-gap.jpg)

Select **Capture the flag** in any of the five Pulse Arena maps or three Void Shift sectors. Add another player or at least one bot. Team Cyan and Team Amber each defend one base.

- Touch the opposing flag and bring it to your base. Your flag must be home to score.
- If a carrier gets knocked out, grab the dropped flag to keep the run going. Touch your own dropped flag to return it. Flags left on the ground return automatically after 12 seconds.
- The first team to three captures wins. After four minutes the higher capture count wins. Equal counts give a draw.
- A capture earns five personal points and a return earns one. Tags and knockouts still earn personal points. Team scores count only captures.
- The markers show where to steal, escort or intercept. In flight the radar shows both flags. Look for repair, shield and overcharge pickups at midfield. Gold cores appear only in Core rush.

### Meet the crew

![Nine in-game office and IT characters](docs/lineup.jpg)

[Pick a role](docs/crew.jpg) from Help desk, Developer, Field tech, Project lead, Support, IT director, Analyst, Sysadmin and Operations. The 3D characters in Pulse Arena wear different outfits, hair, headsets and ID badges. A new player starts with an available character. Friends can pick the same one, and bots take the unused roles. All nine have the same movement and hit areas.

### Pulse Arena

![First-person gameplay in Pulse Arena](docs/pulse.jpg)

One hit scores a tag. Pick a mode in the waiting room.

- **Free for all** ends at 20 tags or after 150 seconds.
- **Team tag** splits the room into Cyan and Amber. Respawn after each tag. First team to 35 tags or the leader at three minutes wins.
- **Capture the flag** lets you carry the flag across a jump pad or grapple over a gap. Falling into the void sends the flag home.
- **Relay siege** gives each player one life per round. Attackers hold **E** inside site A or B for three uncontested seconds to upload. Defenders can pause the upload by stepping inside the circle and win if the 60-second clock runs out. Completing an upload earns three individual points. Eliminating the other team also wins the round. Watch a teammate after being tagged. Switch sides every round. First team to three rounds wins.

Team modes need at least two participants, including bots. Look for matching armbands and name colors. Friendly tags are disabled.

Use WASD to move, Space to jump and Shift to dash, including in midair. Glowing pads launch you across gaps or over cover. Right-click a surface to [grapple](docs/grapple.jpg) toward it. Right-click again to release early. Click once to capture the mouse, then aim and click or hold to tag. Esc releases the mouse. In **Settings** or the in-game **Menu**, set sensitivity and turn on **Invert mouse Y** to look up by pulling back. The browser saves these preferences. Hold **Q** to align the NX-27 sight and reduce aim sensitivity. The cyan strip shows recharge. The amber ring marks a valid grapple surface. Steer with A/D while attached or dash to release.

Each arena measures 88 × 88 units.

- [**Airgap**](docs/airgap.jpg) is the default arena. Two rooftop offices face each other across a 28 m gap. Three jump pads on each side launch you across open sky.

- [**Breakwater**](docs/port.jpg) has two loading yards, warehouse lanes, stacked containers and no launch pads. Choosing Relay siege starts here. The host can switch maps.
- **Skybridge** connects two buildings above a ground-level passage. Take any of four staircases, launch onto the bridge from the inner pads or ride a corner pad to a roof.
- **Pulse Plaza** has an open center and eight long-range launch pads.
- [**Ice Station**](docs/ice-station.jpg) has four high towers around a central platform.

![Pulse Arena map selection](docs/ready.jpg)

### Apex Rush

![Apex Rush race in progress](docs/apex.jpg)

Race three laps on circuits 45% longer than in version 1.1. Use W to accelerate, S to brake, A and D to steer, Space to drift and Shift for nitro. Arrow keys work too. Steering follows the circuit with assistance. Counter the outward slide on bends. Drifting recharges nitro faster. Blue strips give an extra boost. The first finish starts a 25-second grace period, with a four-minute maximum per race.

Brake before the tighter corners. Higher speeds now push you farther out, rail scrapes cost more speed and the computer drivers are quicker. Watch for cones, barriers and moving blockers. Line up with a yellow ramp at 62 km/h or faster to jump automatically. Clearing the barrier restores 22% nitro. There are eight obstacle sections on Sunset Coast, six on Neon Run and seven on Glacier Pass.

- **Sunset Coast** is the place to learn the bends, ramps and boost strips.
- **Neon Run** adds eight slalom gates per lap. Follow the green arrows. Each clean pass restores 30% of the nitro tank. Missing a gate costs about half your speed.
- **Glacier Pass** adds tight bends, five gates and five ice patches. Ice briefly reduces your steering response. Watch the distance and direction prompts above the road.

![Glacier Pass ice hazard](docs/pass.jpg)

### Void Shift

![Charged shot and three midfield pickups in Void Shift](docs/charged.jpg)

Point the ship with your mouse. Hold **W** or **↑** to fly toward the pointer and **S** or **↓** to reverse. **A/D** or **←/→** strafe relative to the ship. The white chevron shows the nose direction. Hold left-click to fire and press Shift to dash.

- **Core rush** awards one point for a gold core and three for a knockout. The first to 60 points or the highest score after 150 seconds wins.
- **Capture the flag** uses two team bases. Follow the direction markers and protect your carrier.

![Capture the flag in Outer Belt](docs/ctf-belt.jpg)

Choose **Outer Belt** for scattered cover, **Twin Rift** for parallel lanes or **The Eye** for a ring of rocks around one giant asteroid.

Hold **Space** or **right-click** to charge, then release. A half charge (0.6 s) deals two damage. A full charge (1.2 s) deals three.

Look for three pickups near the center of every flight map. Each appears on the radar and returns 14 seconds after collection.

- **Green repair** restores up to two health points, capped at three.
- **Blue shield** protects your ship for five seconds.
- **Pink overcharge** doubles charging speed and shortens the cooldown for eight seconds.

The field scales once at the start, counting both human pilots and bots. A single ship gets 64 × 40 units, two get 80 × 50, three to five get 96 × 60, and six to nine get 128 × 80 with 15 cores in Core rush. The camera follows your ship. Use the radar to track players and cores beyond the screen.

### Graphics

The waiting room shows an in-engine preview for each map. The browser preloads the selected map’s textures as the room fills. The game uses full-resolution WebP art, precompressed browser bundles, shared mesh buffers, lower detail for distant models and a dashboard that reuses its controls.

High quality adds glow, depth-based contact shading on 3D tracks and arenas, and cinematic color grading on supported hardware. Balanced keeps shadows and reflections at a lower resolution. Performance reduces rendering resolution and skips dynamic shadows, environment reflections and bloom. Change quality in lobby Settings before joining a match. If frame rates stay low, the game automatically lowers render resolution and can disable bloom for the match.

## Run with Docker

Use the bundled `docker-compose.yml`. The main branch workflow publishes `ghcr.io/d1same/neteam-friday-arcade:latest` for Linux AMD64 and ARM64. On hosts that need registry access, sign in to GHCR first.

```sh
docker compose pull
docker compose up -d --wait
```

For a local build from this checkout instead, run the following command.

```sh
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build --wait
```

Open `http://<docker-host>:4802`. To change the host port or set the link copied by Invite players, add these optional values to a local `.env` file before running Compose.

```dotenv
ARCADE_PORT=4802
ARCADE_URL=http://arcade.local:4802
```

Use a hostname or IP that works from your colleagues' machines. Keep the service on a trusted LAN or VPN. There is no account sign-in or internet matchmaking. For a reverse proxy, forward WebSocket upgrades on `/ws`. The health endpoint is `/health`.

### Replacing a previous install

This is a fresh arcade. Stop the prior service using the same port, or choose a different host port for a preview. The Compose project is `neteam-arcade-next` and the new named volume is `standings`. The old arcade's profiles, uploaded photos and JSON results are separate. Keep its container and data if you want a rollback. Run `docker compose stop` on the new project before restarting the previous service on the same port.

### Standings and data

The server simulates all games at 60 ticks per second. It sends 30 snapshots per second for Pulse Arena and Void Shift and 20 for Apex Rush. It owns movement, collisions, hits, timers and scores. For laser tags, the server reconstructs the camera and interpolated players at the time of the displayed frame, checks cover and tests the head, torso and legs. This compensation is limited to 200 ms. Older or invalid views use current positions. Clothing and hair are cosmetic. Watch round-trip latency in ms and local rendering speed in FPS in the match HUD. Try Performance quality if FPS is low. A disconnected player has 12 seconds to return to an active match in the same browser.

The server stores completed matches in `/data/arcade.db` in the Docker volume. Recreating the container keeps standings. Each browser or Windows profile stores its own local device key. A linked device uses the same player ID on the server. Clearing it or moving to another device creates a new identity. Names are display labels and can repeat.

- **LAN matches** require two or more human finishers. **Practice** keeps solo results separate. Bots can win a round but never appear on the cumulative leaderboard.
- Every completed game earns 10 XP. A win against opponents adds 25 XP. A lap earns 10 XP and a tag, relay point or space point earns 2 XP.
- Filter by game, map, Pulse Arena mode, all time or the last seven days. Match history shows the 40 most recent matching rounds. Select an individual circuit for best laps, or an arena or space map for accuracy and streaks.
- Existing results keep their original maps. Matches from before map selection use Pulse Plaza, Sunset Coast and Outer Belt. Prior Pulse Arena matches count as Free for all. Refresh each open tab once after the upgrade so all players have the new maps.

### Development

Use Node.js 24 and npm. Run `npm ci`, `npm run build` and `npm start`. Outside Docker the server uses the local `data` directory by default. Set `PORT` and `DATA_DIR` to override.

`npm test` runs the game, persistence and WebSocket tests. These include nine clients plus a tenth attempting to join a full room. For a browser walkthrough, install Chromium with `npx playwright install chromium`, build the client and run `npm run test:browser`. Set `LEVEL=0`, `1` or `2` to exercise each game’s first, second or third map. Use `LEVEL=3` for Ice Station, `LEVEL=4` for Breakwater, `MODE=teams` or `MODE=relay` to test the new rules, and `FULL_ROOM=1` to fill seats with bots. Set `USE_GPU=1` to test with locally installed Google Chrome and `FULL_RACE=1` to play through a complete race and check the results. Test databases are temporary. Browser captures go in `reports/`.

Run `node test/spectate.mjs` for two-browser checks of watching, queueing and live substitution. Run `node test/flag-browser.mjs` with `ALL_MAPS=1` to test Capture the Flag, spectating and live substitutions across all eight supported maps. Run `node test/performance.mjs` to measure local frame times with eight bots in each game. Use `USE_GPU=1` to run with installed Chrome. Set `ALL_MAPS=1` to benchmark every map, `SAMPLE_MS=3000` for a short sample per map, and `CAPTURE=bench` to save comparison screenshots. Run `node test/covers.mjs` after building to render map artwork into `reports/map-*.webp` for review.

See the [artwork prompts](docs/cover-art.md) and [third-party notices](docs/third-party.md).
