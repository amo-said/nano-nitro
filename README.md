# Pocket Rockets

*Tiny Cars, Big Troubles!*

Tiny cars racing across a breakfast table, 1–4 players on one shared screen.
Phones are the controllers (nothing to install). Browser game built with Three.js + Vite.

## Play online
Open **https://amo-said.github.io/pocket-rockets/** on the laptop or TV, then scan the QR code with your phones.

To publish a new version after changes: `npm run deploy`.

## Run it on the laptop (development)
1. Double-click **Start Game.bat** (or run `npm run dev`). The game opens in your browser.
2. Friends scan the QR code with their phone camera (same Wi-Fi as the laptop), type a name and tap JOIN.
3. The first phone gets a **START** button. Or press **Enter** on the laptop.

Close the black console window to stop the game.

**If phones can't open the page:** the first time, Windows may ask whether Node.js may accept
connections on private networks. Allow it. A company laptop may block this. In that case,
see "Hosting online" (coming in a later step).

## Controls
**Phone:** ◀ ▶ steer · GAS · BRAKE (also reverse) · DRIFT. You can slide your thumb between ◀ and ▶.

**Laptop keyboard / gamepad** (press Space or gamepad A in the lobby to join):

| Action | Keyboard | Gamepad |
|---|---|---|
| Accelerate | ↑ / W | RT or A |
| Brake / reverse | ↓ / S | LT or X |
| Steer | ← → / A D | Left stick / D-pad |
| Drift (handbrake) | Space | B |
| Reset car to track | R | Y |
| Start race / race again | Enter | Start |
| Back to lobby | Esc | Back |
| Leave (lobby) | Backspace | |

## Race rules
- 3 laps, and the camera follows the leader.
- Fall off the table, or drive too far from the road, and you're put back on the track.
- Drop off the back of the screen and you're brought back behind the leader, frozen for 1.5 s.
- After the winner finishes, the others have 20 s to finish.

## Code map
- `src/main.js`: players, lobby, race rules, camera rules, HUD
- `src/net/host.js`: room code and phone connections (WebRTC via PeerJS)
- `controller.html`, `src/controller/`: the phone controller page
- `src/car.js`: car model and arcade handling (tuning values in `CAR`)
- `src/track.js`: track shape (`KITCHEN_TRACK.points`), road and start line
- `src/environment.js`: table, floor and breakfast props
- `src/camera.js`: chase camera
- `src/input.js`: keyboard and gamepad
