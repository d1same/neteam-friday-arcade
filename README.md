# Neteam Arcade

Three original multiplayer games for the Neteam Solutions LAN. Host one Docker container, open the lobby in a desktop browser and play with up to nine people per game. Artwork, fonts, sounds and game code run locally after installation.

![Neteam Arcade lobby](docs/lobby.jpg)

## Get a game going

1. Use a recent desktop browser with hardware acceleration and WebGL 2, a keyboard and a mouse. Click the alien avatar to set a display name and color.
2. Click **Play now** to open a room or **Join room** to join a teammate. **Invite players** copies the lobby link. Use the server's LAN address when inviting from another machine.
3. The first person in the room is the host. Choose a map and the number of computer rivals, wait for your teammates and click **Start match**. Computer rivals make room for people automatically.
4. Press **Tab** to see standings, **F** for fullscreen and **M** for sound. Open **Menu** to leave. The round continues for everyone else. Each game has its own room. Players arriving mid-round wait until the next start.

### Pulse Arena

![First-person gameplay in Pulse Arena](docs/pulse.jpg)

One hit scores a tag. Reach 20 tags or lead when the 150-second clock expires. Use WASD to move, Space to jump and Shift to dash, including in midair. The eight glowing pads launch you over cover. Click once to capture the mouse, then aim and click or hold to tag. Esc releases the mouse. In **Settings** or the in-game **Menu**, set sensitivity and turn on **Invert mouse Y** to look up by pulling back. The browser saves these preferences. The cyan dial on the glove refills between shots.

- **Skybridge** connects two buildings above a ground-level passage. Take any of four staircases, launch onto the bridge from the inner pads or ride a corner pad to a roof.
- **Pulse Plaza** has an open center and eight long-range launch pads.
- [**Ice Station**](docs/ice-station.jpg) has four high towers around a central platform.

![Pulse Arena map selection](docs/ready.jpg)

### Apex Rush

![Apex Rush race in progress](docs/apex.jpg)

Race three laps. Use W to accelerate, S to brake, A and D to steer, Space to drift and Shift for nitro. Arrow keys work too. Steering follows the circuit with assistance. Counter the outward slide on bends. Drifting recharges nitro faster. Blue strips give an extra boost. The first finish starts a 25-second grace period, with a four-minute maximum per race.

- **Sunset Coast** is the place to learn the bends and boost strips.
- **Neon Run** adds eight slalom gates per lap. Follow the green arrows. Each clean pass restores 30% of the nitro tank. Missing a gate costs about half your speed.
- **Glacier Pass** adds tight bends, five gates and five ice patches. Ice briefly reduces your steering response. Watch the distance and direction prompts above the road.

![Glacier Pass ice hazard](docs/pass.jpg)

### Void Shift

![Ships competing for energy cores in Void Shift](docs/orbit.jpg)

Use WASD to fly, aim with the mouse, hold click to fire and press Shift to dash. Avoid asteroids and keep moving. A gold core earns one point and a knockout earns three. First to 60 points or highest score after 150 seconds wins. Choose **Outer Belt** for scattered cover, **Twin Rift** for parallel lanes or **The Eye** for a ring of rocks around one giant asteroid.

### Graphics

High quality adds a glow around bright lights and lasers on supported hardware. Balanced keeps shadows and reflections at a lower resolution. Performance reduces rendering resolution and skips dynamic shadows, environment reflections and bloom. Change quality in lobby Settings before joining a match.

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

The server simulates the games at 60 ticks per second and sends snapshots 20 times per second. It owns movement, collisions, hits, timers and scores. For laser tags it retains up to 200 ms of target positions and checks cover. A disconnected player has 12 seconds to return to an active match in the same browser.

The server stores completed matches in `/data/arcade.db` in the Docker volume. Recreating the container keeps standings. A profile is tied to this browser's local storage for this hostname and port. Clearing it or moving to another device creates a new identity. Names are display labels and can repeat.

- **LAN matches** require two or more human finishers. **Practice** keeps solo results separate. Bots can win a round but never appear on the cumulative leaderboard.
- Every completed game earns 10 XP. A win against opponents adds 25 XP. A lap earns 10 XP and a tag or space point earns 2 XP.
- Filter by game, map, all time or the last seven days. Match history shows the 40 most recent matching rounds. Select an individual circuit for best laps, or an arena or space map for accuracy and streaks.
- Version 1.1 automatically assigns previous matches to Pulse Plaza, Sunset Coast and Outer Belt. Refresh each open tab once after the upgrade so all players have the new maps.

### Development

Use Node.js 24 and npm. Run `npm ci`, `npm run build` and `npm start`. Outside Docker the server uses the local `data` directory by default. Set `PORT` and `DATA_DIR` to override.

`npm test` runs the game, persistence and WebSocket tests. These include nine clients plus a tenth attempting to join a full room. For a browser walkthrough, install Chromium with `npx playwright install chromium`, build the client and run `npm run test:browser`. Set `LEVEL=0`, `1` or `2` to exercise each game’s first, second or third map. Set `USE_GPU=1` to test with locally installed Google Chrome and `FULL_RACE=1` to play through a complete race and check the results. Test databases are temporary. Browser captures go in `reports/`.

See the [artwork prompts](docs/cover-art.md) and [third-party notices](docs/third-party.md).
