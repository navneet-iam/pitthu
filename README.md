# NavtronPlay

The game library is at `/`. Select **Pitthu — Gully Wars** to open the two-team game of Seven Stones at `/pitthu`. The landing page loads independently of the game and its multiplayer client. The local server serves Next.js and Socket.IO on one port. Production can also use [Vercel and Railway](#deploy-on-vercel-and-railway). The practice opponent runs in the browser.

[Watch a practice round with game audio](docs/gameplay.mp4) · [View a four-a-side match](docs/four-a-side.jpg)

## Run

Use Node 20.19 or later. Run `npm ci` and `npm run dev`, then open [localhost](http://localhost:3000). For production, run `npm run build` followed by `npm start`. Set `PORT` to change the default of 3000.

For LAN play, friends open the same server using its LAN address. For internet play, host the Node process behind HTTPS with WebSocket upgrades enabled. The server uses in-memory rooms. Restarting it clears games and sessions. Multiple instances would need shared session routing and room ownership.

## Opening and library

The camera passes through basalt pillars, approaches Asha from behind and moves around her face. Her eyes open at 10.36–11.21 seconds. During a 29.7-second close-up the camera rises from below her eye line. Her smile turns to confusion, betrayal, pain, anger and a cold stare. Three lightning strikes illuminate the valley as daylight gives way to night. After a short pullback the camera enters a 26-second night orbit at 44.31 seconds. The eye, breathing, hair, cloth, particle and fog clocks continue through each orbit. Edit the camera and light cues in [portal/timeline.js](portal/timeline.js).

Refreshing the library restarts the opening from the first frame and returns to the top. Scrolling and returning from a game preserve the previous viewing state. **Skip intro** goes straight to the night scene. **Replay intro** is available after the opening. Reduced-motion users start with a still night view and can replay the intro without lightning. The browser keeps the scene mounted while scrolling and suspends rendering in hidden tabs. If WebGL 2 is unavailable, a still from the scene keeps the library accessible.

- The renderer uses the existing Three.js dependency, GLTFLoader, custom shaders and a cloth solver. Cinzel and Manrope are the new font packages. The [game development skills collection](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) informed the camera, rendering and playtesting work.
- Asha uses the same MakeHuman base as the Pitthu avatars. Her [head model](public/navtron/asha.glb) includes seven eyelid and expression morphs exported in Blender. The hair, eyes, ornaments, clothing and terrain are built in Three.js. The sky, rock textures, skin and music are listed in [asset credits](public/navtron/CREDITS.txt).
- The landing page plays [flight.mp3](public/navtron/flight.mp3) from the public assets folder. On refresh the intro restarts and the music tries to play from 1:10 at the last nonzero volume. If the browser blocks autoplay, a **Sound on** button appears and the first click, tap or keypress starts the score. The music loops back to 1:10. To change the track, replace the file and adjust `cueSeconds` in [Sound.js](portal/Sound.js). Confirm you have permission to distribute the music before publishing.
- To add a game, add an object to [portal/catalog.js](portal/catalog.js) with a unique `id`, `title`, `subtitle`, `description`, `genre`, `players`, `thumbnail`, `artwork`, `route` and `status`. For a local game, create the corresponding Next.js page. Use `coming-soon` until its destination works, then switch to `playable`. The card and its link are rendered automatically.

## Play Pitthu

- Click the guest name to change it. **Play online** joins an open public lobby. **Create room** makes a private five-character code, and others use **Join room**. **Practice vs bot** runs the game against bots in your browser. Use two tabs to try both sides on one machine.
- Gold attacks first. The attacker on serve has ten seconds per try. Running out of tries loses the round. Teammates take turns throwing. Once the tower falls, everyone can move.
- Stone pickup and stacking are automatic by default. Ball pickup is always automatic. Attackers carry one glowing stone at a time back to the centre. Defenders scoop up the ball (or catch it as it reaches them) and throw it at attackers. A direct hit knocks the attacker out and drops their stone; bounces don't count. Attackers win by rebuilding the tower, defenders by knocking out every attacker. Defenders also win if time runs out.
- Every arena has cover. Hide behind low walls and props, duck under benches, barriers and nets, or jump on top of low objects. A ball that hits cover is stopped.

### Arenas

| Arena | Setting | Cover and feel |
| --- | --- | --- |
| Mohalla Gully | Late-afternoon market lane, chai stall, kites | Fruit carts, crates, brick walls, drums; duck under the takht |
| School Ground | Morning on a school playground, two-storey block with a verandah, tricolour on the flag pole | Cycle shed, water cooler, half-buried tyres, desks, painted walls; crawl under the climbing frame |
| Tech Park | Noon in an office courtyard between glass towers, café and car park | Parked cars, vending machines, hedges, planters, coffee counter; duck under the parking boom |
| Sunset Beach | Sand, an animated sea with boats, palms and a promenade | Beached boats, rocks, kulfi and bhel carts; duck under the volleyball net. Sand soaks up bounces |

Each arena has its own light, sky, ground, crowd and background sound: traffic in the gully, a school bell, an office hum, or waves and gulls at the beach.

### Laptop controls

| Key | Action |
| --- | --- |
| Mouse | Look and aim. Click the court to capture the mouse; Esc releases it and opens the menu |
| W A S D / arrows | Move relative to the camera. Left and right strafe without turning the camera |
| Space | With the ball: hold to pull back, release to throw |
| E or the host’s chosen key | In manual mode, press once near a loose stone to pick it up and again at the centre to stack it |
| Right-click | Cancel a throw |
| Shift | Sprint (uses stamina; you're slower while catching your breath) |
| C | Duck: slower, lower and harder to hit. You stay down until there's room to stand |
| F | Jump, standing or running |
| Tab | Hold to see controls and gestures |
| 1–6 | Shout, Wave, Bhangra, Taunt, Clap, Namaste |
| M | Music on or off |
| P | Pause or resume (room host) |

The throw works like a slingshot: the longer you hold Space, the further back the player pulls and the harder the throw. About 1.2 seconds gives full power. Dots trace the arc. A green reticle shows a projected hit at the current power and aim. A moving opponent can still dodge. The landing ring is gold on the tower, red on a player and white on the ground. After a throw, a faint ghost arc stays up so you can adjust the next one.

On touch screens, use the joystick to move, swipe on the open court to look, and use the **Jump**, **Duck** and **Throw** buttons. Hold **Throw** and release it to throw. In manual mode, the **Pick up** or **Stack** button activates when the stone or tower is in reach.

### Rooms and settings

- In a private room, the host (★) picks the arena, the round length (30–180 s), the number of rounds (1–10) and tries to break the tower (1–5). Everyone else sees these settings in the lobby.
- Before starting, the private host can switch **Auto pickup** and **Auto stack** on or off independently under **Stones · All players**. Both start on. The **Stone action key** defaults to E and can be set to an unused key. It applies to whichever stone actions are manual. Players see the room rules before readying up, and the rules stay fixed during play. Changing a lobby setting clears ready votes.
- Practice has its own saved stone controls under **Settings → Practice match**. You can also adjust them in the practice game menu. Bots handle stones automatically.
- The host also sets the teams. New players join the smaller team. Each player row has a button to move them to the other side, and **Shuffle teams** deals everyone out at random. Each team needs one to four players before the match can start. Teams stay as set for rematches.
- Guests press **Ready up**, then the host presses **Start match**.
- During a match, the host can **Pause** for everyone (button or P), and **End match for everyone** from the game menu or the pause screen. Ending the match sends everyone back to the lobby. Public lobbies use the default settings and start when everyone is ready.
- Open **Settings → Controls & audio** to adjust sensitivity, invert Y, game sound, music, hints and camera motion. Set **Camera motion** to zero to disable stride sway, landing bounce, sprint widening and impact shake. The first visit respects the device’s reduced motion preference.
- Use the sliders icon beside **Practice vs bot** to pick an arena, length, rounds, tries, team size and bot skill. Start the match directly from that screen. The browser saves your choices.
- Each match swaps roles every round. Equal scores make a draw, and everyone can vote for a rematch. Practice pauses while the game menu is open.

## Player movement and assets

- Players accelerate, brake and steer according to ground contact. Sand slows acceleration. A running jump carries momentum and allows limited steering in the air. The server and browser share these rules.
- `scene/gait.js` uses the distance travelled to drive a two-segment leg solver. Each shoe contact triggers a spatial sound that varies with surface, speed and crouching. Dirt and sand also show dust and fading footprints. The follow camera uses those contacts for a damped spring and fades the extra motion when aiming.
- `public/players.bin` contains head and hand geometry adapted from [MakeHuman’s CC0 base mesh](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj), released in September 2020 by Data Collection AB, Joel Palmius and Jonas Hauquier. The game adds the skin shading, hair, body, kit and animation locally. To reproduce the 107,186-byte asset, run `python3 scripts/player-parts.py /path/to/base.obj public/players.bin` with source SHA-256 `8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c`. Normal builds use the packaged asset directly.

## Implementation

- `shared/rules.js` contains tuning, movement (sprint stamina, ducking) and ball launch calculations. A player throw is sent as camera yaw, pitch and power. The server caps the power at the charge time it measured itself, so a client can't send a stronger throw than the player actually held. `shared/arena.js` holds the cover layout for each arena, how the ball bounces on each ground, the surfaces players can stand on, and jumping. Each `Game` selects its arena's layout before it steps, so rooms with different arenas share one server process. `shared/game.js` implements the round state machine. Practice runs it locally through React Three Rapier. Network matches run it exclusively on the server.
- `shared/physics.js` integrates ball flight at 60 Hz. Maximum travel per step is 0.4 m horizontally. Each tower break creates seven Rapier bodies. After 90 steps, the authority freezes their ground positions, frees the world and switches them to collectible objects.
- `server/rooms.js` owns team assignment, time, room codes, ready checks, input limits and reconnections. Clients submit directions and charge/release commands. The server measures charge duration, clamps motion, validates possession and resolves hits in simulation order. It does not rewind hits using client timestamps. High latency can still affect dodges.
- The server sends ordered poses at 20 Hz and sends stone state on changes. A full snapshot initializes each join or resume. A tab-local token can restore a disconnected seat within 25 seconds. Matches pause while waiting. Leaving or expiring returns the remaining players to the lobby.
- `client/audio.js` makes every sound with Web Audio, with no audio files. The background music (sitar, tanpura, tabla, bansuri and ghungroo) is rendered once in an `OfflineAudioContext` and then looped. Voices for the gestures use formant synthesis. Game sounds are panned and softened by distance from the listener. The street adds traffic, a rickshaw horn, a bicycle bell, crows and a crowd that cheers.
- `client/` holds controls (Pointer Lock mouse look with a drag fallback), audio, UI, the Socket.IO adapter and a small Zustand store. Per-frame state lives outside React. `scene/` contains the follow camera, local movement prediction with correction, remote interpolation, character poses, pooled effects and procedural street geometry. The static street merges into one vertex-colored mesh. `scene/Sky.js` draws a shader sky with drifting clouds under a low sun that casts shadows. `scene/Life.js` adds instanced spectators, kites, pigeons, a cow, a dog and chai steam. `scene/Cover.js` and `scene/Bazaar.js` add the cover objects, stalls, a chai stall and posters. `scene/places.js` builds the school, tech park and beach surroundings, their ground textures and signs, the waving flag and the sea shader. `scene/themes.js` sets each arena's light, sky, fog, birds, animals and steam. The court uses a generated texture. The menu artwork and prompt are documented in [docs/menu-art.md](docs/menu-art.md).
- The menu lazy-loads the arena when entering a lobby or starting practice. Hidden tabs suspend rendering. DPR adapts to measured frame rate. WebGL 2 is required.

## Deploy on Vercel and Railway

The library and opening are frontend changes. An existing Railway service running the matching Pitthu game code needs no configuration change for this update.

Push this folder to one GitHub repository. Include the root Dockerfile, package-lock.json and shared directory. Use the repository root on both platforms. Avoid committing local environment files.

1. **Railway** — Create a service from the repository. Railway [detects the root Dockerfile](https://docs.railway.com/builds/dockerfiles), which starts the standalone backend. Leave the build and start overrides empty. Use one replica and set the health check path to `/health`. Railway supplies `PORT`.
2. In the service settings, choose **Networking → Public Networking → Generate Domain**. Open the resulting HTTPS URL with `/health` appended and check for `{"ok":true}`. Browser connections stay disabled until step 4. See [Railway domains](https://docs.railway.com/networking/domains/working-with-domains).
3. **Vercel** — Import the same repository with the [Next.js preset](https://vercel.com/docs/frameworks/full-stack/nextjs). Use the root project and `npm run build`. Set the production variable `NEXT_PUBLIC_GAME_SERVER_URL` to the Railway public origin, for example `https://pitthu-production.up.railway.app`. Deploy and copy the stable Vercel production origin. [Next.js embeds this value during the build](https://nextjs.org/docs/app/guides/environment-variables), so redeploy Vercel after any URL change.
4. In Railway service variables set `FRONTEND_ORIGIN` to the exact Vercel production origin, for example `https://pitthu.vercel.app`. Apply the changes and let the service redeploy. To support multiple domains, list the exact origins separated by commas. Include the scheme with no path. Only add preview domains you intend to allow.
5. Open the production frontend in two tabs. Select **Explore games**, open the Pitthu card and check for **Server online** on the game screen. Create a private room in one, join using its code in the other, then ready both players. If it stays on Connecting, check the two origins, the backend health URL and both deployment logs.

The Docker image starts `node server/index.js --backend`. For a manual backend start use `npm run start:server` with `FRONTEND_ORIGIN` set. Leave `NEXT_PUBLIC_GAME_SERVER_URL` unset for single-server local development. A backend redeploy clears all active matches.

## Verification

Run `npm test` to check the catalog, eye opening, night lighting, camera continuity, physics, pickup and rebuild, movement limits, tags and room integration. It also covers jumping onto cover, the ball stopping on cover, room options, slingshot throw aim and its power cap, an aimed throw breaking the tower, ducking under the takht, sprinting until winded, safety behind the wall, and every gesture. It also checks that every arena layout is mirrored and clear of spawns and the tower, that a bot match finishes in every arena without anyone stuck inside cover, that sand bounces lower than tiles, and that the host can move players between teams and pick the arena. The room test uses real Socket.IO connections with shorter timers and covers eight seats, a ninth guest, resume, public matchmaking, synchronized results and rematch.
