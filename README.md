# Nano Nitro

*Tiny Cars, Big Troubles!*

Tiny cars racing and fighting across tables, counters and gardens: 1–8 players, 8 tracks, Race and Battle modes.
Phones are the controllers (nothing to install). Browser game built with Three.js + Vite.

## Play online
Open **https://amo-said.github.io/nano-nitro/** on the laptop or TV, then scan the QR code with your phones.
Click or press any key on the game screen to turn the sound on (browsers require this). **M** mutes.

To publish a new version after changes: `npm run deploy`.

## Fire TV app (APK)
A small Android app that opens the online game full screen, with its own icon on the Fire TV home screen, the screen kept awake and sound on from the start.

Install on the Fire TV Stick:
1. Install the **Downloader** app from the Amazon Appstore.
2. Settings → My Fire TV → Developer options → **Install unknown apps** → Downloader → On.
3. In Downloader, type the code **2840269** (or the full link below) and install:
   `https://github.com/amo-said/nano-nitro/releases/download/tv/nano-nitro.apk`

The app runs on every Fire TV Stick (Android 5.1 and newer). It is a small full-screen web viewer that loads the live site, so game updates (`npm run deploy`) need no new APK.
GitHub builds the APK itself (`.github/workflows/android.yml`) when anything in `android/` changes, or by hand from the Actions tab.
Signing: repo secrets `NN_KEYSTORE_BASE64` and `NN_KEYSTORE_PASSWORD` hold the key kept locally in `android-signing/` (never committed; keep a backup). Without them the build uses a throw-away key, and a newer APK will then only install after uninstalling the old one.

## Run it on the laptop (development)
1. Double-click **Start Game.bat** (or run `npm run dev`). The game opens in your browser.
2. Phones need to reach the laptop on the same Wi-Fi. A company laptop's firewall may block this, so use the online version instead.
3. The first phone gets a **START** button. Or press **Enter** on the laptop.

## Controls
**Phone:** after a race, the first player's phone shows AGAIN (same race), TRACK and MODE (pick another and go back to the lobby).

**Phone:** ◀ ▶ steer · GAS · BRAKE (also reverse) · DRIFT · FIRE. You can slide your thumb between buttons.
Tap ⚙ for settings:
- **Tilt phone:** steer by tilting the phone like a steering wheel. FIRE and DRIFT move to the left thumb.
- **Tilt sensitivity:** Low, Medium (default) or High. Lower levels need a bigger tilt and steer gently near the middle, which makes the car easier to keep straight.
- **Invert tilt:** use this if tilting steers the wrong way on your phone.
- **Combo buttons** (ON by default): the top half of ◀ ▶ also drifts, so you can slide your thumb up to drift into a corner. The top third of GAS also fires. The separate FIRE button stays. With Auto gas, the whole GAS button becomes a big FIRE button.
- **Auto gas:** the car accelerates by itself, and BRAKE slows it down.

**Laptop keyboard / gamepad** (press Space or gamepad A in the lobby to join):

| Action | Keyboard | Gamepad |
|---|---|---|
| Accelerate | ↑ / W | RT or A |
| Brake / reverse | ↓ / S | LT or X |
| Steer | ← → / A D | Left stick / D-pad |
| Drift (handbrake) | Space | B |
| Fire weapon | F / E / Shift | RB or LB |
| Reset car to track | R | Y |
| Start race / race again | Enter | Start |
| Back to lobby | Esc | Back |
| Change track / mode (lobby or results) | ↑ ↓ / ← → | |
| Mute sound | M | |
| Leave (lobby) | Backspace | |

## Weapons
Drive through a **?** box to get a weapon (one at a time), then press FIRE. The weapon's name pops up above your car the moment you pick it up (on the TV and on phones).

| | Weapon | What it does |
|---|---|---|
| 🚀 | Missile | Homes in on a car ahead and explodes: 35 damage and a spin-out |
| 🔫 | Machine gun | 5 bursts of 3 bullets, small hits and knock-back |
| 💣 | Mines | 3 mines dropped behind you, which explode when driven over |
| 🛢️ | Oil slick | 2 puddles behind you that make cars spin out |
| 🔨 | Hammer | 3 big whacks in front of you: knock cars flying (off the table!) |
| 🛡️ | Shield | 6 s of no damage, and you shove other cars harder |
| 🔥 | Turbo | 2 speed boosts |
| ⚡ | Taser | 2 shocks that zap every car close to you: 14 damage and a short stun |
| 🔧 | Repair kit | +50 health (only appears when you're damaged) |

## Tracks
| Track | Scenery | Music |
|---|---|---|
| Breakfast Table | cereal bowls, toaster, mugs, jam | bouncy funk |
| Study Desk | a book fallen open across the road: drive through the tunnel; a paper plane circles overhead | laid-back lo-fi |
| Bathroom | the road runs on the rim of a big bath: fall inside and you splash in the water, fall outside and you drop to the floor; the wall tap pours a waterfall into the bath over the road | bubbly and playful |
| Pool Table | a figure 8 with a wooden bridge where the road crosses itself (rails keep you on it) | smooth lounge |
| Picnic Blanket | on the grass, no edge to fall off: basket, watermelon, cake, cooler, beach ball, sun hat, frisbee, cheese… with trees all around | sunny and bright |
| Kids' Bedroom | a real room with walls, window and posters; the road goes under the bed | toy-box xylophone |
| Science Lab | Tesla coils zap the road now and then (they glow just before), unstable flasks shake and blow up, a slippery slime puddle, spills and bubbling beakers | quirky synth |
| Garden | on the grass inside a fence, with trees and a pond next to the road (drive in and you sink) — plus **moving animals**: snails cross the road, frogs hop, ladybugs fly circles (all of them block cars) | light folk |

Pick the track in the lobby: **↑/↓** on the laptop, or the **🗺 TRACK** button on the first phone. The game remembers the last one.
To add a track: a new entry in `TRACKS` (`src/track.js`), a theme in `THEME` (`src/environment.js`) and in `THEMES` (`src/music.js`).

## Race rules
- 3 laps. Every player has their own camera, so nobody is left behind: real positions, real times.
- On the TV/laptop the screen is split: 2 players side by side, 3–4 in a 2×2 grid, 5–6 in 3×2, 7–8 in 4×2. A free grid cell shows a mini-map with positions.
- Bump other cars hard to shove them. Push them off the table edge!
- Health reaches 0: your car is wrecked and comes back where it was after 1.6 s.
- Fall off the table or the bath, splash into water, or drive too far from the road, and you're put back on the track where you left it.
- After the winner finishes, the others have 20 s to finish.

## Battle mode
Choose it in the lobby: **←/→** on the laptop, or the **MODE** button on the first phone. It needs 2+ players.
- Last car standing wins the round and gets a ★. The first to 3 ★ wins the battle.
- You're **out** for the round if you fall off the table or into water, get left off the screen, or your health reaches 0.
- After 45 s the camera starts to close in, so every round ends.
- The next round starts where the last winner was.

## Music
Every track has its own background tune (made in code, in `src/music.js`), plus a calmer lobby tune. Battle plays a faster, heavier version. Music always starts on. **N** turns it off or on, **−/+** change the music volume, **[ / ]** change the sound-effects volume, and **M** mutes everything. The first phone that joined also gets music and effects volume buttons in its ⚙ settings.

## Race on your own phone
On the phone, tap ⚙ and switch **Race on my phone** ON. During a race the phone then shows the 3D view behind see-through buttons:
your own camera in Race mode, the shared camera in Battle mode. The TV/laptop still runs the game and shows everyone.
The game host sends the race to those phones 20 times a second (`sendSnapshots` in `src/main.js`, drawn by `src/controller/viewer.js`).

## Host and play on a phone (no TV or laptop)
1. Open https://amo-said.github.io/nano-nitro/ on one phone or tablet and turn it sideways.
2. Tap **📱 Play on this device**. That phone becomes the host and a player: it goes full screen and stays awake.
3. Friends join as usual (QR code, room code or **📨 Invite friends**). Their phones show the race automatically.
4. Tap the track and mode boxes to change them, then tap **▶ START**.
5. During the race the host phone shows its own view with on-screen buttons (same layout as the controller: the top of ◀ ▶ also drifts, the top of GAS also fires). **⏸** goes back to the lobby. At the end, tap **▶ Race again** or **🏠 Lobby**.

The host phone runs the whole game, so keep the page open and in front: if it locks or switches app, the race pauses for everyone. Code: `src/touchpad.js` and `playHere()` in `src/main.js`.

## Playing with friends at their own homes
1. Open the game on your laptop or TV (it is the host: keep that page open and in front).
2. Click **📨 Invite friends** in the lobby. On a laptop the invite link is copied: paste it in WhatsApp, Messages or an email. On a phone or tablet the share menu opens.
3. Friends tap the link, type their name and tap JOIN. The invite link turns **Race on my phone** on, so they see the race on their own phone.
4. Anyone who opened the main game link by mistake can tap **🎮 Join a friend's game** to get to the join page (`controller.html`) and type the room code.

## Playing from another computer
Open the join address on any computer and type the room code. The controller page works with the keyboard: **←/→** or **A/D** steer, **↑/W** gas, **↓/S** brake, **Space** drift, **F/Shift** fire, **Enter** start.

## Code map
- `src/main.js`: players, lobby, race rules, damage, camera rules, HUD
- `src/weapons.js`: pickups, weapons, projectiles, mines/oil, explosions
- `src/audio.js`: all sound effects (synthesized, no sound files)
- `src/music.js`: background music themes (one per track: add a theme to `THEMES` and set `music` on the track)
- `src/net/host.js`: room code and phone connections (WebRTC via PeerJS)
- `controller.html`, `src/controller/`: the phone controller page (buttons, tilt, settings)
- `src/car.js`: car model and arcade handling (tuning values in `CAR`)
- `src/track.js`: the tracks (`TRACKS`: shape, kerb colours, music), road and start line
- `src/environment.js`: tables, rooms, the bath, fences, props and special scenery for each track (tunnels, pond, lab hazards, garden animals)
- `src/stage.js`: scene, lights, track and table (shared by the host and phone views)
- `src/effects.js`: Taser spark effect and the weapon pop-up above a car
- `src/camera.js`: chase camera
- `src/splitscreen.js`: Race split screen (one camera per player, grid layout, mini-map)
- `src/input.js`: keyboard and gamepad
