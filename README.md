# PITTHU – Gully Wars

A two-team game of Seven Stones. The local server serves Next.js and Socket.IO on one port. Production can also use [Vercel and Railway](#deploy-on-vercel-and-railway). The practice opponent runs in the browser.

## Run

Use Node 20.19 or later. Run `npm ci` and `npm run dev`, then open [localhost](http://localhost:3000). For production, run `npm run build` followed by `npm start`. Set `PORT` to change the default of 3000.

For LAN play, friends open the same server using its LAN address. For internet play, host the Node process behind HTTPS with WebSocket upgrades enabled. The server uses in-memory rooms. Restarting it clears games and sessions. Multiple instances would need shared session routing and room ownership.

## Play

- Click the guest name to change it. **Play online** joins an open public lobby. **Create room** makes a private five-character code, and others use **Join room**. **Practice vs bot** runs the game against bots in your browser. Use two tabs to try both sides on one machine.
- Gold attacks first. The attacker on serve has ten seconds per try. Running out of tries loses the round. Teammates take turns throwing. Once the tower falls, everyone can move.
- Stones and the ball are picked up automatically: just walk over them. Attackers carry one glowing stone at a time back to the centre. Defenders scoop up the ball (or catch it as it reaches them) and throw it at attackers. A direct hit knocks the attacker out and drops their stone; bounces don't count. Attackers win by rebuilding the tower, defenders by knocking out every attacker. Defenders also win if time runs out.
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
| Right-click | Cancel a throw |
| Shift | Sprint (uses stamina; you're slower while catching your breath) |
| C | Duck: slower, lower and harder to hit. You stay down until there's room to stand |
| F | Jump, standing or running |
| 1–6 | Shout, Wave, Bhangra, Taunt, Clap, Namaste |
| M | Music on or off |
| P | Pause or resume (room host) |

The throw works like a slingshot: the longer you hold Space, the further back the player pulls and the harder the throw. About 1.2 seconds gives full power. Dotted dots trace the arc. The landing ring is gold on the tower, red on a player and white on the ground. After a throw, a faint ghost arc stays up so you can adjust the next one.

On touch screens, use the joystick to move, swipe on the open court to look, and use the **Jump**, **Duck** and **Throw** buttons. Hold **Throw** and release it to throw.

### Rooms and settings

- In a private room, the host (★) picks the arena, the round length (30–180 s), the number of rounds (1–10) and tries to break the tower (1–5). Everyone else sees these settings in the lobby.
- The host also sets the teams. New players join the smaller team. Each player row has a button to move them to the other side, and **Shuffle teams** deals everyone out at random. Each team needs one to four players before the match can start. Teams stay as set for rematches.
- Guests press **Ready up**, then the host presses **Start match**.
- During a match, the host can **Pause** for everyone (button or P), and **End match for everyone** from the game menu or the pause screen. Ending the match sends everyone back to the lobby. Public lobbies use the default settings and start when everyone is ready.
- In **Settings**: mouse sensitivity, invert Y, music, and for practice, the arena, team size (1–4 per side) and bot skill (easy, normal, hard). Changing the practice arena restarts the practice match. These are saved in the browser.
- Each match swaps roles every round. Equal scores make a draw, and everyone can vote for a rematch. Practice pauses while the game menu is open.

## Implementation

- `shared/rules.js` contains tuning, movement (sprint stamina, ducking) and ball launch calculations. A player throw is sent as camera yaw, pitch and power. The server caps the power at the charge time it measured itself, so a client can't send a stronger throw than the player actually held. `shared/arena.js` holds the cover layout for each arena, how the ball bounces on each ground, the surfaces players can stand on, and jumping. Each `Game` selects its arena's layout before it steps, so rooms with different arenas share one server process. `shared/game.js` implements the round state machine. Practice runs it locally through React Three Rapier. Network matches run it exclusively on the server.
- `shared/physics.js` integrates ball flight at 60 Hz. Maximum travel per step is 0.4 m horizontally. Each tower break creates seven Rapier bodies. After 90 steps, the authority freezes their ground positions, frees the world and switches them to collectible objects.
- `server/rooms.js` owns team assignment, time, room codes, ready checks, input limits and reconnections. Clients submit directions and charge/release commands. The server measures charge duration, clamps motion, validates possession and resolves hits in simulation order. It does not rewind hits using client timestamps. High latency can still affect dodges.
- The server sends ordered poses at 20 Hz and sends stone state on changes. A full snapshot initializes each join or resume. A tab-local token can restore a disconnected seat within 25 seconds. Matches pause while waiting. Leaving or expiring returns the remaining players to the lobby.
- `client/audio.js` makes every sound with Web Audio, with no audio files. The background music (sitar, tanpura, tabla, bansuri and ghungroo) is rendered once in an `OfflineAudioContext` and then looped. Voices for the gestures use formant synthesis. Game sounds are panned and softened by distance from the listener. The street adds traffic, a rickshaw horn, a bicycle bell, crows and a crowd that cheers.
- `client/` holds controls (Pointer Lock mouse look with a drag fallback), audio, UI, the Socket.IO adapter and a small Zustand store. Per-frame state lives outside React. `scene/` contains the follow camera, local movement prediction with correction, remote interpolation, character poses, pooled effects and procedural street geometry. The static street merges into one vertex-colored mesh. `scene/Sky.js` draws a shader sky with drifting clouds under a low sun that casts shadows. `scene/Life.js` adds instanced spectators, kites, pigeons, a cow, a dog and chai steam. `scene/Cover.js` and `scene/Bazaar.js` add the cover objects, stalls, a chai stall and posters. `scene/places.js` builds the school, tech park and beach surroundings, their ground textures and signs, the waving flag and the sea shader. `scene/themes.js` sets each arena's light, sky, fog, birds, animals and steam. The court uses a generated texture. The menu artwork and prompt are documented in [docs/menu-art.md](docs/menu-art.md).
- The menu lazy-loads the arena when entering a lobby or starting practice. Hidden tabs suspend rendering. DPR adapts to measured frame rate. WebGL 2 is required.

## Deploy on Vercel and Railway

Push this folder to one GitHub repository. Include the root Dockerfile, package-lock.json and shared directory. Use the repository root on both platforms. Avoid committing local environment files.

1. **Railway** — Create a service from the repository. Railway [detects the root Dockerfile](https://docs.railway.com/builds/dockerfiles), which starts the standalone backend. Leave the build and start overrides empty. Use one replica and set the health check path to `/health`. Railway supplies `PORT`.
2. In the service settings, choose **Networking → Public Networking → Generate Domain**. Open the resulting HTTPS URL with `/health` appended and check for `{"ok":true}`. Browser connections stay disabled until step 4. See [Railway domains](https://docs.railway.com/networking/domains/working-with-domains).
3. **Vercel** — Import the same repository with the [Next.js preset](https://vercel.com/docs/frameworks/full-stack/nextjs). Use the root project and `npm run build`. Set the production variable `NEXT_PUBLIC_GAME_SERVER_URL` to the Railway public origin, for example `https://pitthu-production.up.railway.app`. Deploy and copy the stable Vercel production origin. [Next.js embeds this value during the build](https://nextjs.org/docs/app/guides/environment-variables), so redeploy Vercel after any URL change.
4. In Railway service variables set `FRONTEND_ORIGIN` to the exact Vercel production origin, for example `https://pitthu.vercel.app`. Apply the changes and let the service redeploy. To support multiple domains, list the exact origins separated by commas. Include the scheme with no path. Only add preview domains you intend to allow.
5. Open the production frontend in two tabs and check for **Server online**. Create a private room in one, join using its code in the other, then ready both players. If it stays on Connecting, check the two origins, the backend health URL and both deployment logs.

The Docker image starts `node server/index.js --backend`. For a manual backend start use `npm run start:server` with `FRONTEND_ORIGIN` set. Leave `NEXT_PUBLIC_GAME_SERVER_URL` unset for single-server local development. A backend redeploy clears all active matches.

## Verification

Run `npm test` for physics, pickup and rebuild, movement limits, tags and room integration. It also covers jumping onto cover, the ball stopping on cover, room options, slingshot throw aim and its power cap, an aimed throw breaking the tower, ducking under the takht, sprinting until winded, safety behind the wall, and every gesture. It also checks that every arena layout is mirrored and clear of spawns and the tower, that a bot match finishes in every arena without anyone stuck inside cover, that sand bounces lower than tiles, and that the host can move players between teams and pick the arena. The room test uses real Socket.IO connections with shorter timers and covers eight seats, a ninth guest, resume, public matchmaking, synchronized results and rematch.
