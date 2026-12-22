# Neteam Arcade 8.2.3

A shared browser and Windows x64 game client for the Neteam Solutions LAN. The native Godot application renders the games, handles input and mixes the audio. A Node 24 server in Docker runs the authoritative simulation and keeps the SQLite standings. Each game supports up to nine players plus spectators.

Browser and server 8.2.3 remain compatible with Windows 8.2.0. The browser prepares common shooting effects during loading. A disconnected player can reconnect without holding up the countdown. Released actions expire before respawn, and Breach Ops follows a living teammate after a knockout when one is available.

## Install and play

Use browser or Windows version 8.2 with the four-game server. On the homepage, look for **Waiting** and **Live** badges to find colleagues. The page suggests the busiest room with a free seat or remembers your last selection on this browser. Solo browser games started with **Play now** have a one-second countdown after the map appears. Group starts and custom rooms keep three seconds.

Pick a game and choose **Play now**. You start a casual match with bots when the room is empty. Friends can join while you play. Full games open in spectator mode. If someone is setting up a match, you join their waiting room.

Choose **Game room** on the landing page or **Room** inside the client to wait for colleagues. Press **Start match** when ready. Use **Customize** for maps, modes, bot settings and tournaments.

Visit **/play/** in a WebGL 2 browser. Enable hardware acceleration. Click inside the game to aim and press F to go fullscreen. A refresh checks for updates. The first load fetches about 37 MB compressed for the engine and game files. The browser fetches covers and room previews on demand. The browser and Windows clients use the same maps, rooms and standings. Offline practice requires Windows.

For the native app visit your LAN server from a Windows 10 or 11 PC with .NET Framework 4.8 and an OpenGL 3.3 driver. Run **Install for Windows** while connected to the LAN. The alternative **Offline MSI** contains all game files. Setup creates Desktop and Start menu shortcuts. You can uninstall from Windows Installed apps.

Update all players and spectators to 8.2.0 before the next LAN session. Older clients can still access the update and profile linking screens. Accept the update offered at startup. Leave the old installation in place. For subsequent releases the app checks at launch or under **Settings → Check for updates**. The installer is tied to a specific server address and release key.

To transfer a legacy browser profile, use **Link my old player** in the original browser on the original LAN address, then enter the code in **Settings → All settings** in the Windows app within two minutes. To link a second native installation, use **Get link code** on the first. Codes move access to the existing identity and do not merge separate histories. The old Windows WebView profile is separate. Version 3 starts a new native profile unless linked.

In **Settings** choose your name and character, aim sensitivity, vertical inversion, volume and quality. Adaptive changes rendering scale with measured frame rate. Fast is the default. Browser 8.2.3 keeps the HUD at display resolution and starts the 3D scene at up to 1080p on Fast or 1440p on Balanced. Adaptive waits for sustained slow frames and restores detail when the frame rate recovers. F3 shows the current 3D scale. It uses simpler scenery and skips dynamic shadows, reflections, HD materials and optional effects. Select Balanced or higher to use the HD pack. Choose All settings for avatar, linking, Ultra and advanced controls. Hold Tab for performance numbers during play or press F3 to toggle them. High adds multisampling. The Windows game opens fullscreen by default starting in 3.2.1. Press F or use the Full Screen setting to switch modes and save that choice for the next launch. Press M to mute, Tab for scores or Esc for match options.

## Friday Cup

In **Pulse Arena**, the host can start **Customize → Friday Cup**. Choose Original (eight rounds), Lunch Break (four rounds), Squad Mix (six rounds) or Custom Cup (choose 2–12 rounds in order, including repeats). Everyone in the room travels through the tournament together. The regular Apex and Void rooms stay open independently. After each round players have 12 seconds to vote between two locations. Ties use the first location. Scoring awards nine points for first, eight for second and so on, plus three for a win. Bots affect finishing position but only people appear in Cup standings. A single player gets at least one bot and counts as practice. Select **Recent winners** in Standings to switch to Cup champions.

The Original sequence is Laser Madness, Battle Racing, Prop Hunt, Team Dogfight, Infected, Demolition, Capture the Flag and Last Employee. Each round has a 90-second cap. The server saves each completed round and the final podium. Emptying the room cancels an unfinished Cup.

## What to try in version 8

The four rooms are Pulse Arena, Apex Rush, Void Shift and Breach Ops. Select the location in a waiting room to vote. Players get one vote each and the host's choice wins ties when it is a leading option.

* **Pulse Arena** adds Bounty Hunt, Revenge and Department Wars. The server remembers each player's home department. A fourth member fills an open slot elsewhere for that round. In the air, use the right mouse button to grapple, S to slow the reel, A/D to steer and Space to launch. Run alongside walls, jump away or hold W and Space at a ledge. Alternate short bursts on weapons 2 and 9 with time to cool down. The last eligible tag is replayed in slow motion.
* **Apex Rush** awards double drift points when two nearby drivers slide together. On two-lap Street GP and Battle Racing mountain circuits, the bridge closes after lap one and the outside boost opens. Hit orange posts and they break away, slowing an unshielded car. Find paint and body kits in **Settings → Crew & Garage → Cars & Aircraft → Paint & Body Kits**.
* **Void Shift** adds cooperative Bombing Run in Cloud City. Use E to drop a payload. Fly together to recharge and slow down at a repair deck to restore damaged components. C changes the camera.
* **HD materials and characters** are an optional 22 MB LAN download under **Settings → Graphics**. Toggle the library before entering a match. Each device or browser profile stores its own copy. Windows prepares scene assets in a background thread and browsers stagger loads in the waiting room.
* **My Career** under Standings includes department standings, monthly champions, earned badges and a ranked Pulse aim report. The report starts at version 8 and excludes practice, Range and Roof. Champions use completed UTC months. The office records on **/admin** include display names. The precision record requires at least 20 shots in one ranked round.
* **Arcade TV** at **/play/#tv** follows a live game without taking a seat. Between games it rotates standings and an available local highlight. Press Esc to return to the home page.
* **Recovery** stores a checkpoint of active matches in the standings volume every four seconds. After a restart within four minutes, reconnect using the same player profile within 30 seconds. It restores active rounds, including a Cup in progress. Spectators, waiting lists and the break between rounds are temporary.

* **Pulse Arena** adds Snipers Only, Juggernaut, Attack & Defend and Shooting Range. The range runs for a minute without bots. Switch weapons with 1–9.
* **Apex Rush** adds Battle Royale, Stunt Competition and Police Pursuit. Watch for the train and use the sides of the bridge when its center is closed. Complete Street GP from the start to save a personal best ghost for the same map on this device.
* **Void Shift** adds Rescue Flight and Sky Campaign. Fly through a gold rescue ring, then slow down below 24 m/s near the green landing circle. The campaign moves from rescue to attacking a command ship. Change aircraft under **Settings → Crew & Garage → Cars & Aircraft**.
* **Graphics** has switches for shadows, wet materials, environmental details and adaptive resolution. Start on Fast for integrated graphics. The controls apply to the next match.
* **Spectating and replays**. Press B to cycle the camera between leaders and carriers. Left or Right returns to manual camera control. Last Reel on the lobby screen plays up to three short highlights saved locally from a qualifying match. Hidden-role rounds are excluded. Replays contain player display names. They stay on the device.
* **Team voice**. Use Esc in a team or cooperative match to opt in. A trusted HTTPS origin with WebSocket support is required. Hold V in the browser to speak. The Windows client opens a companion page on that same HTTPS server. Keep the companion focused when talking. Release V to mute. The server relays live audio to teammates only. The feature is unavailable on plain HTTP and in offline practice.
* **Server status**. Open `/admin` for the read-only LAN dashboard. It shows aggregate player counts, time left, event loop delay and skipped network frames. It also lists ranked records and champions by display name.

## Breach Ops

Take turns attacking and defending two uplinks. The first squad to three rounds wins. Eliminate the opposing squad or hold E near A or B for three uncontested seconds as an attacker. Defenders win at timeout. You have one life per round and follow a surviving teammate when out. Breakwater, Mega Data Center and Warehouse use grounded movement in this game.

Select the Vektor rifle, Swift SMG, Bison shotgun or Sentinel marksman rifle with **1–4**. Each gun has a separate magazine. Press **R** to reload early or let the empty magazine reload automatically. Right click aims down sights. Changing guns interrupts the reload. Historical standings remain in the same database.

## More ways to play

* **Pulse Arena** has 18 modes and 17 locations. Try Arsenal in Downtown Manhattan. Use 1–9 for Photon, Thunderbolt, Prism, Black Hole, Pulse Scatter, Gravity Hammer, Solar Cannon, Railgun and Dual Lasers. Inspect with I. Right-click a visible opponent at close range to pull them. A dash can break the tether. Press Space again in the air for a second jump. Hold Ctrl to slide or crouch. Jump at a low ledge to vault. Run into a wall while airborne to slow your fall and jump away. Steer across a grapple with A/D. Hold G to wave. In Prop Hunt, hiders can press E to change their disguise.
* **Apex Rush** has 13 modes and 16 locations. Select Street GP, Battle Racing, Drift King or Elimination for the nine banked circuits. The green line cuts a corner. Battle Racing adds passing traffic and rotating EMP, rocket, oil, magnet, cloak, jump, tow cable, swap, barrier and tire pickups. For free steering pick Street GP, Battle Racing, Police Chase, Demolition, Drift King, Elimination or Briefcase. Follow the amber gate and the radar. W/S drive and reverse, A/D steer, Shift boosts and Space drifts. Use E on a Battle Racing pickup. Select one of seven vehicle builds in **Settings → Crew & Garage**. Weight affects turning and acceleration in the street modes.
* **Void Shift** has 18 modes and 8 sectors. Protect your flight deck in Carrier Assault, run two laps through the gorge in Canyon Run, clear five Survival waves, push the ball into the opposite goal in Air Soccer, dodge impacts in Meteor Escape or hunt the shield nodes in Alien Invasion. Team Dogfight, Air Superiority, Cargo Escort, Air Race, Mothership and Raid use the same full-flight controls as Sky Duel. Press Q to break missile lock, E to reflect shots and C for cockpit view. Hull repairs start after ten seconds without taking damage. In Raid all players fight a single automated Sentinel.
* **Standings → My Career** shows ranked records, trophies, weekly goals, Employee of the Week by seven-day XP and head-to-head results for up to eight frequent opponents. The monthly board starts on the first day of each UTC month.
* **Settings** offers a pixel avatar editor, a three-second showroom benchmark, four quality levels, wheel and spoiler options, lighting and a custom plate alongside nine office roles, gear, headwear and color accents. Music and announcer cues have separate switches.
* **Hosts** choose a mode first. The location picker shows compatible maps. In one-life modes, some late entrants have to wait for the next round. Ranked scores still require at least two human players.

## Play with colleagues

**Enter room** creates or joins a waiting room. The first player picks the map, mode and bot settings and starts the match. Use **Join live** to take a seat in progress, **Watch** for a spectator view, or **Next** to queue. Spectators can use the arrow keys to switch players. An interrupted connection has a 12-second grace period in live matches.

| Game | Controls | Maps |
| --- | --- | --- |
| Pulse Arena | WASD, mouse aim, left click fire, right click grapple, Q sight, Space jump, Shift dash, E upload | Twin Towers, Skybridge, Pulse Plaza, Ice Station, Breakwater, Neteam HQ |
| Apex Rush | W accelerate, S brake, A/D steer, Space drift, Shift nitro, E or click to use a gadget, C camera | Sunset Coast and Midnight District |
| Void Shift | Mouse aim, W/S forward and reverse, A/D strafe, left click fire, Space hold and release charge, Shift dash, E reflect, right click locked missile and C camera in Sky Duel | Outer Belt and The Eye |
| Breach Ops | WASD move, Ctrl crouch, 1–4 guns, left click fire, right click aim, R reload, E upload | Breakwater, Mega Data Center and Warehouse |

Glacier Pass and Twin Rift have been retired. Their match records remain in the standings.

Pulse supports free-for-all, team tag, capture the flag and relay siege. Pulse cover, laser shots and grapples share the same rounded boundaries.

**Circuit Clash** is the default Apex race. Pick one glowing capsule at a time. Each driver has their own choice of three at eight places per lap. Release Space after a sustained steering drift to boost, or stay close behind another car for a slipstream boost. Classic keeps the original race rules.

| Gadget | Effect |
| --- | --- |
| Seeker | Chases the closest rival up to 175 m ahead. Dodge by changing lanes in the last half second. Converts to Surge without a target. |
| Shield | Clears ice and guards against ice for up to five seconds. A roadblock, mine or seeker consumes it. |
| Surge | Adds nitro and a speed burst. A gap over 80 m to an active driver ahead extends the burst. |
| Trap | Drops a mine for eight seconds. Change lanes or jump over it. |
| Leap | Jumps ahead with a burst of speed. Keep steering through the cyan gates. |

**Free drive** opens a separate grid in Midnight District for ten minutes of unranked driving with traffic. W/S drive forward and reverse, A/D turn, Space drifts and Shift boosts.

**Sky Duel** is the default Void Shift mode. Fly in three dimensions, lock missiles onto visible targets, reflect incoming shots and collect repair, guard and overdrive. Ten knockouts win. A full charge takes 1.2 seconds at normal power and deals five damage.

**Flux Run** uses the top-down view. Hold the ring alone for a full second to gain one point. Rivals interrupt progress. Every ten seconds the ring takes three seconds to travel to the next pocket. Cores score one point and knockouts score three. A fully charged impact sends a shockwave out six metres, pushing nearby rivals and dealing one hull damage. First to 60 wins, or highest score at time. Core Rush and Capture the Flag remain available. In all three modes, tap E to return incoming bolts for 0.45 seconds, with a five-second cooldown.

Use **Standings** to switch between seven days, the current month and all time, by game and ranking category. **Offline practice** starts a local simulation restricted to loopback with its own database.

## Run the LAN service

Use a dedicated Docker project name and keep the matching standings volume. Set ARCADE_PORT in .env if the default host port 4802 is in use. Keep player activity clear before restarting.

```sh
npm ci
npm run build
npm test
docker compose -f docker-compose.yml -f docker-compose.build.yml up --build -d
```

The published GHCR image includes the full browser game. In the existing Compose project, run `docker compose pull arcade` and `docker compose up -d --no-deps arcade` when rooms are empty. Visit `/play/`. Keep the existing /data volume. Remove stale mounts masking /app/downloads/play. Browser clients automatically connect to their own server's address and port.

For a local source build, export the client before building the container. Run `npm ci` and `bash windows/web-linux.sh` on Linux x64 with curl and unzip, or follow the [Windows build and release guide](windows/README.md). Windows installers are site-specific and excluded from the published image. Sites with the Windows updater can mount their signed installer, MSI and release.json individually under /app/downloads or use the local combined build. Keep the server on the trusted office network. Use HTTPS with a trusted certificate if deploying behind a reverse proxy. Back up /data before changing the deployment. Never remove the standings volume during updates.

The native scene and UI code is in native/. The old client/ renderer is retained for reference only. Only the steering test reference enters the Docker build stage. The browser build is served from downloads/play/. See [native asset credits](docs/native-credits.txt).

## Check maps and late joins

After generating the native content and importing the assets, run these commands from the repository root with Godot 4.5.1 on the path.

```sh
node test/native-map-audit.mjs
godot --headless --path native --script "$PWD/test/native-map-audit.gd" --quit-after 240
```

The first command simulates each selectable mode and map with one, four and nine seats, then adds a player mid-match. The second loads representative scenes for every game, map and mode, alternating Fast and Balanced. It checks the camera and departed seats. Look for the final “Map audit complete” count matching the generated scene count and check the log for script errors. Fixtures and the test profile stay under `reports/`.
