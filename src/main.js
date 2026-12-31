import * as THREE from 'three';
import QRCode from 'qrcode';
import { createStage } from './stage.js';
import { TRACKS } from './track.js';
import { Label } from './label.js';
import { COLORS } from './colors.js';
import { Car, CAR } from './car.js';
import { Input } from './input.js';
import { ChaseCamera } from './camera.js';
import { HostNet } from './net/host.js';
import { Sound } from './audio.js';
import { Arsenal, WEAPONS } from './weapons.js';
import { Music } from './music.js';
import { SplitScreen } from './splitscreen.js';
import { Popups } from './effects.js';
import { TouchPad } from './touchpad.js';

const TOTAL_LAPS = 3;
const STEP = 1 / 120;
const OFF_TRACK_LIMIT = 22;   // cm beyond the road edge before a car is put back
const MAX_PLAYERS = 8;
const FINISH_GRACE = 20;      // seconds the others get after the winner finishes
const WRECK_RESPAWN = 1.6;    // seconds before a wrecked car (0 health) comes back
const INPUT_TIMEOUT = 1500;   // ms without phone input → treat as released
const IDLE = { steer: 0, throttle: 0, handbrake: false, fire: false };

// ---------- Renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').appendChild(renderer.domElement);


// ---------- World ----------
const stage = createStage({ trackId: localStorage.getItem('pr-track') || 'breakfast' });
const { scene, sun, shadowArea } = stage;
let track = stage.track;
let world = stage.world;
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 1, 3000);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  split.layout();
});
const input = new Input();
const chase = new ChaseCamera(camera);
const net = new HostNet();
const sound = new Sound();
const music = new Music(sound);
const split = new SplitScreen(renderer, document.getElementById('hud'), track);

/**
 * Race mode: who gets their own view. Every human player; with only bots (testing), all of them.
 * A phone that hosts and plays shows only its own player: the others watch on their own phones.
 */
function viewPlayers() {
  if (touchHost) {
    const me = players.find((p) => p.kind === 'local');
    if (me) return [me];
  }
  const humans = players.filter((p) => p.kind !== 'bot');
  return humans.length ? humans : players;
}
function useSplit(on) {
  if (on) {
    split.setup(viewPlayers());
    for (const v of split.views) v.chase.snap(v.p.car.x, v.p.car.z, v.p.car.h);
    // One shadow pass per frame covering the whole table, shared by all views.
    shadowArea(420);
    sun.position.set(world.table.cx + 120, 400, world.table.cz + 90);
    sun.target.position.set(world.table.cx, 0, world.table.cz);
    renderer.shadowMap.autoUpdate = false;
  } else {
    split.clear();
    renderer.shadowMap.autoUpdate = true;
  }
}

// ---------- Helpers ----------
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ord = (n) => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmt = (t) => {
  if (t == null) return '--';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
};
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}


// ---------- Players ----------
const players = [];
const game = {
  phase: 'lobby', mode: 'race', clock: 0, countdown: 0, endAt: null, finishedCount: 0, time: 0, flashT: 0, beep: 0, bumpMax: 0,
  round: 0, roundOverT: 0, roundWinner: null, gridBase: 0,
};
let localCtl = IDLE;
// Hosting and playing on a phone / tablet: on-screen buttons, one full-screen view.
let touchHost = false;
const touchPad = new TouchPad(document.getElementById('touchPad'));
const isTouch = matchMedia('(pointer: coarse)').matches;
const battle = () => game.mode === 'battle';

/** Starting spot for a grid slot, `base` = the sample the grid lines up behind (the start line for races). */
function gridSpot(slot, base = track.N) {
  const unwrapped = base - 8 - Math.floor(slot / 2) * 12;
  const idx = ((unwrapped % track.N) + track.N) % track.N;
  return { idx, side: slot % 2 ? -6.5 : 6.5, progress: unwrapped - track.N };
}

function resetRaceState(p, base = track.N) {
  const { idx, side, progress } = gridSpot(p.slot, base);
  const pt = track.pointAt(idx, side);
  p.car.reset(pt.x, pt.z, track.headingAt(idx), track.elevAt(idx));
  p.car.ghostT = 0;
  p.car.health = CAR.maxHealth;
  p.weapon = null;
  p.burst = 0;
  p.fireWas = false;
  p.r = {
    idx, progress, lapsDone: 0, lastGoodIdx: idx, lapStart: 0, bestLap: null,
    offTrackT: 0, wrongWayT: 0, offscreenT: 0, catchT: 0, finished: false, finishTime: null, place: 0, assisted: false,
    out: false, // Battle mode: eliminated this round
  };
  healthChanged(p);
  weaponChanged(p);
}

function addPlayer(id, name, kind = 'phone') {
  const existing = players.find((p) => p.id === id);
  if (existing) { // phone reconnecting
    existing.connected = true;
    if (name) existing.name = name;
    refreshLobby();
    return existing;
  }
  if (game.phase !== 'lobby' || players.length >= MAX_PLAYERS) return null;
  const used = new Set(players.map((p) => p.slot));
  const slot = [...Array(MAX_PLAYERS).keys()].find((s) => !used.has(s));
  const color = COLORS[slot];
  const p = {
    id, slot, color, kind,
    name: name || color.name,
    car: new Car(color.hex),
    connected: true,
    ctl: IDLE, inputAt: 0, lastStatus: '', weapon: null, points: 0,
  };
  p.label = new Label(p.name, color.css);
  scene.add(p.car.group, p.label.sprite);
  players.push(p);
  players.sort((a, b) => a.slot - b.slot);
  resetRaceState(p);
  refreshLobby();
  sound.play('join');
  return p;
}

function dropPlayer(p) {
  scene.remove(p.car.group, p.label.sprite);
  players.splice(players.indexOf(p), 1);
  sound.stopEngine(p.id);
  if (p.kind === 'phone') net.kick(p.id);
  refreshLobby();
}

const phones = () => players.filter((p) => p.kind === 'phone' && p.connected);
const canStart = (p) => (game.phase === 'lobby' || game.phase === 'results') && phones()[0] === p;

function controls(p) {
  if (p.kind === 'bot') return autopilot(p, 1);
  if (p.kind === 'local') return localCtl;
  if (!p.connected || performance.now() - p.inputAt > INPUT_TIMEOUT) return IDLE;
  return p.ctl;
}

/** Simple driver that follows the track. Used for finished cars (and test bots). */
function autopilot(p, throttle) {
  const { car, r } = p;
  const pt = track.pointAt(r.idx + 18);
  const d = wrapAngle(Math.atan2(pt.x - car.x, pt.z - car.z) - car.h);
  return { steer: clamp(-d * 2.5, -1, 1), throttle: Math.abs(d) > 0.5 ? throttle * 0.5 : throttle, handbrake: false, fire: false };
}

// ---------- Weapons & damage ----------
const fxQueue = [];
const popups = new Popups(scene);
let arsenal = makeArsenal();
function makeArsenal() {
  const a = new Arsenal({
  scene, track, world, sound,
  hooks: {
    players: () => players,
    hurt: (p, dmg, fx) => hurt(p, dmg, fx),
    weaponChanged: (p) => weaponChanged(p),
    healthChanged: (p) => healthChanged(p),
    fx: (e) => fxQueue.push(e),
    picked: (p, type) => {
      const w = WEAPONS[type];
      popups.show(p.slot, w.icon, w.name, p.color.css);
      fxQueue.push({ k: 'pick', s: p.slot, w: type });
    },
  },
  });
  // Remember explosions so phones that show the race can draw them too.
  const flashEffect = a.flashEffect.bind(a);
  a.flashEffect = (x, z, r) => { fxQueue.push([r1(x), r1(z), r1(r)]); flashEffect(x, z, r); };
  return a;
}

function hurt(p, dmg, fx = {}) {
  const car = p.car;
  if (game.phase !== 'race' || game.roundOverT > 0 || p.r.finished || p.r.out || car.dead || car.falling) return;
  if (car.shieldT > 0) { sound.play('block'); return; }
  car.vx += fx.kx || 0;
  car.vz += fx.kz || 0;
  if (fx.spin) car.spinOut(fx.spin);
  if (fx.hop) car.hop(fx.hop);
  if (!fx.small) car.slideT = Math.max(car.slideT, 0.5);
  car.health = Math.max(0, car.health - dmg);
  healthChanged(p);
  buzz(p, fx.small ? 30 : 220);
  if (car.health <= 0) wreck(p);
}

function wreck(p) {
  const car = p.car;
  car.dead = true;
  car.deadT = 0;
  p.burst = 0;
  arsenal.flashEffect(car.x, car.z, 9);
  sound.play('explosion');
  buzz(p, 600);
  if (battle()) eliminate(p, 'wrecked');
}

// ---------- Battle mode ----------
const POINTS_TO_WIN = 3;
const ROUND_END_TIME = 3;
const SHRINK_AFTER = 45;      // seconds into a round before the camera starts zooming in

const alive = () => players.filter((p) => !p.r.out && (p.kind !== 'phone' || p.connected));

/** Knocked out of this battle round. */
function eliminate(p, why) {
  if (p.r.out || game.roundOverT > 0) return;
  p.r.out = true;
  p.r.outWhy = why;
  p.burst = 0;
  if (!p.car.dead) {
    if (!p.car.falling) arsenal.flashEffect(p.car.x, p.car.z, 7);
    p.car.dead = true;
    p.car.deadT = 0;
  }
  sound.stopEngine(p.id);
  buzz(p, 500);
  flash(`${p.name.toUpperCase()} IS OUT!`, '', 1.2);
  const left = alive();
  if (left.length <= 1) roundOver(left[0] || null);
}

function roundOver(winner) {
  game.roundOverT = ROUND_END_TIME;
  game.roundWinner = winner;
  if (winner) {
    winner.points++;
    flash(`${winner.name.toUpperCase()} WINS THE ROUND!`, `★ ${winner.points} of ${POINTS_TO_WIN}`, ROUND_END_TIME);
  } else {
    flash('DRAW!', 'Nobody survived', ROUND_END_TIME);
  }
  sound.play(winner && winner.points >= POINTS_TO_WIN ? 'finish' : 'lap');
}

function startRound() {
  // The next round starts where the last winner was, MM-style.
  const w = game.roundWinner;
  const base = w ? w.r.idx + 8 : track.N;
  arsenal.reset();
  for (const p of players) resetRaceState(p, base);
  const s = gridSpot(0, base);
  const pt = track.pointAt(s.idx);
  chase.snap(pt.x, pt.z, track.headingAt(s.idx));
  game.round++;
  Object.assign(game, { phase: 'countdown', countdown: 3.5, clock: 0, beep: 0, roundOverT: 0, roundWinner: null, flashT: 0 });
  $('center').textContent = '';
  $('sub').textContent = `ROUND ${game.round}`;
  broadcastPhase();
}

/** Lobby: swap to another track (scenery, pickups and music come with it). */
function loadTrack(id) {
  if (game.phase !== 'lobby') return;
  if (stage.setTrack(id)) {
    track = stage.track;
    world = stage.world;
    arsenal.dispose();
    arsenal = makeArsenal();
    split.track = track;
    split.mapBase = null;
    players.forEach((p) => resetRaceState(p));
    localStorage.setItem('pr-track', stage.trackId);
  }
  $('trackName').textContent = track.def.name;
  $('trackNum').textContent = `${TRACKS.indexOf(track.def) + 1}/${TRACKS.length}`;
  broadcastPhase();
}
// On the results screen, changing the track or mode goes back to the lobby first.
function backToLobby() { if (game.phase === 'results') toLobby(); }
function nextTrack(d) {
  const i = TRACKS.findIndex((t) => t.id === stage.trackId);
  loadTrack(TRACKS[(i + d + TRACKS.length) % TRACKS.length].id);
}

function setMode(mode) {
  game.mode = mode;
  $('modeName').textContent = mode === 'battle' ? 'BATTLE' : 'RACE';
  $('modeInfo').textContent = mode === 'battle'
    ? `Last car standing wins the round · first to ${POINTS_TO_WIN} ★ wins · needs 2+ players`
    : `${TOTAL_LAPS} laps · first across the line wins`;
  $('lobbyMsg').textContent = '';
  broadcastPhase();
}

function healthChanged(p) {
  p.label.draw(p.car.health);
  if (p.kind === 'phone') net.send(p.id, { t: 'health', v: Math.round(p.car.health) });
}

function weaponChanged(p) {
  if (p.kind !== 'phone') return;
  const w = p.weapon;
  net.send(p.id, w ? { t: 'weapon', icon: WEAPONS[w.type].icon, name: WEAPONS[w.type].name, ammo: w.ammo } : { t: 'weapon' });
}

function wantsFire(p, dt) {
  if (p.kind === 'bot') return !!p.weapon && Math.random() < dt * 0.7;
  return !!controls(p).fire;
}

// ---------- Network ----------
function sendPhase(p) {
  const main = phones()[0] === p;
  net.send(p.id, {
    t: 'phase', phase: game.phase, canStart: canStart(p), mode: game.mode, main, vol: main ? sound.vol : null,
    slot: p.slot, roster: players.map((q) => [q.slot, q.name]),
    track: stage.trackId, trackName: track.def.name,
  });
}

// ---------- Race snapshots for phones that show the race themselves ----------
const SNAP_EVERY = 0.05; // 20 per second
let snapTimer = 0;
function r1(v) { return Math.round(v * 10) / 10; }
function r2(v) { return Math.round(v * 100) / 100; }
function sendSnapshots(dt) {
  snapTimer -= dt;
  if (snapTimer > 0) return;
  snapTimer = SNAP_EVERY;
  const fx = fxQueue.splice(0);
  const viewers = phones().filter((p) => p.screen);
  if (!viewers.length || (game.phase !== 'race' && game.phase !== 'countdown')) return;
  const snap = {
    t: 'snap',
    ts: r2(game.time * 1000) / 1000,
    md: game.mode,
    ph: game.phase,
    cam: battle() ? [r1(chase.target.x), r1(chase.target.z), r2(chase.yaw), r2(chase.zoom)] : null,
    c: players.map((p) => {
      const c = p.car;
      const flags = (c.group.visible ? 1 : 0) | (c.falling ? 2 : 0) | (c.flame.visible ? 8 : 0) | (c.shield.visible ? 16 : 0);
      return [p.slot, r1(c.x), r1(c.y), r1(c.z), r2(c.h), r2(c.steer), r1(c.vF), flags, r2(c.tumble), Math.round(c.health), r2(c.yawRate)];
    }),
    pk: arsenal.pickups.map((b) => (b.mesh.visible ? 1 : 0)).join(''),
    pr: arsenal.projectiles.map((q) => [q.type === 'missile' ? 0 : 1, r1(q.x), r1(q.z), r1(q.vx), r1(q.vz), r1(q.y)]),
    hz: arsenal.hazards.map((h) => [h.type === 'mine' ? 0 : 1, r1(h.x), r1(h.z), r2(h.mesh.scale.x), r1(h.y)]),
    fx,
  };
  for (const p of viewers) net.send(p.id, snap);
}

/** Change a volume (music / sfx) by a step, from the laptop keys or the main phone. */
let volToastT = 0;
function changeVolume(kind, d) {
  const v = sound.setVolume(kind, sound.vol[kind] + d);
  if (kind === 'music' && !music.enabled && d > 0) music.toggle();
  volToastT = 2;
  $('soundHint').textContent = `${kind === 'music' ? '🎵 Music' : '🔊 Effects'} ${'▮'.repeat(v)}${'▯'.repeat(10 - v)} ${v * 10}%`;
  const main = phones()[0];
  if (main) sendPhase(main);
}
function broadcastPhase() { for (const p of phones()) sendPhase(p); }
function buzz(p, ms) { if (p.kind === 'phone') net.send(p.id, { t: 'buzz', ms }); }

net.on('join', (id, name) => {
  const p = addPlayer(id, name, 'phone');
  if (!p) {
    net.send(id, { t: 'full', reason: players.length >= MAX_PLAYERS ? `The game is full (${MAX_PLAYERS} players).` : 'A race is running. Join after it ends.' });
    setTimeout(() => net.kick(id), 500);
    return;
  }
  // If the game runs on a phone, nobody else sees a big screen: phones show the race themselves.
  net.send(id, { t: 'welcome', slot: p.slot, color: p.color.css, name: p.name, watch: touchHost });
  p.lastStatus = '';
  healthChanged(p);
  weaponChanged(p);
  broadcastPhase();
});
net.on('leave', (id) => {
  const p = players.find((q) => q.id === id);
  if (!p) return;
  if (game.phase === 'lobby') dropPlayer(p);
  else { p.connected = false; refreshLobby(); }
  broadcastPhase();
});
net.on('message', (id, m) => {
  const p = players.find((q) => q.id === id);
  if (!p) return;
  if (m.t === 'in') {
    // Remember every press, even a tap so quick that it's released before the next frame.
    if (m.f && !p.ctl?.fire) p.fireQueued = performance.now();
    p.ctl = {
      steer: clamp(Number(m.s) || 0, -1, 1),
      throttle: (m.g ? 1 : 0) - (m.b ? 1 : 0),
      handbrake: !!m.d,
      fire: !!m.f,
    };
    p.inputAt = performance.now();
  } else if (m.t === 'start' && canStart(p)) {
    startRace();
  } else if (m.t === 'screen') {
    p.screen = !!m.on;
  } else if (m.t === 'vol' && phones()[0] === p && (m.k === 'music' || m.k === 'sfx')) {
    changeVolume(m.k, m.d > 0 ? 1 : -1);
  } else if (m.t === 'track' && canStart(p)) {
    backToLobby();
    nextTrack(1);
  } else if (m.t === 'mode' && canStart(p)) {
    backToLobby();
    setMode(battle() ? 'race' : 'battle');
  }
});

function controllerUrl(code, invite = false) {
  const u = new URL('controller.html', location.href);
  if (['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) && __LAN_IPS__.length) u.hostname = __LAN_IPS__[0];
  u.search = `?room=${code}${invite ? '&invite=1' : ''}`;
  u.hash = '';
  return u.toString();
}

// ---------- Invite friends who play from their own home ----------
// The invite link opens the phone controller with the room code filled in and the race shown on the phone.
async function inviteFriends() {
  const btn = $('inviteBtn');
  btn.blur();
  if (!net.code) return;
  const url = controllerUrl(net.code, true);
  const text = `Join my Nano Nitro race! Room ${net.code}`;
  const say = (msg) => { $('inviteMsg').textContent = msg; };
  // Phones and tablets: the system share sheet (WhatsApp, Messages…). Laptops: copy the link.
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: 'Nano Nitro', text, url }); say('Invite sent.'); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(`${text}: ${url}`);
    say('Invite link copied! Paste it in WhatsApp, Messages or an email.');
  } catch {
    say(`Send this link to your friends: ${url}`);
  }
}
$('inviteBtn').addEventListener('click', inviteFriends);

// ---------- Play on this device (laptop keyboard, or touch buttons on a phone / tablet) ----------
function playHere() {
  const me = players.find((p) => p.kind === 'local');
  if (me) {
    dropPlayer(me);
    touchHost = false;
    document.body.classList.remove('touch-host');
  } else {
    const name = (localStorage.getItem('pr-name') || '').trim().slice(0, 10) || (isTouch ? 'Host' : 'Laptop');
    touchHost = isTouch;
    if (!addPlayer('local', name, 'local')) { touchHost = false; return; }
    if (isTouch) {
      document.body.classList.add('touch-host');
      goFullscreen();
      keepAwake();
      for (const p of phones()) net.send(p.id, { t: 'watch' });
    }
  }
  $('playHereBtn').textContent = players.some((p) => p.kind === 'local') ? '✖ Stop playing here' : '📱 Play on this device';
  broadcastPhase();
}
function goFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) {
    el.requestFullscreen().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  }
}
let wakeLock = null;
async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* not supported */ }
}
document.addEventListener('visibilitychange', () => { if (touchHost && document.visibilityState === 'visible') keepAwake(); });
$('playHereBtn').addEventListener('click', (e) => { e.currentTarget.blur(); playHere(); });
$('lobbyStartBtn').addEventListener('click', (e) => { e.currentTarget.blur(); if (touchHost) goFullscreen(); startRace(); });
$('againBtn').addEventListener('click', (e) => { e.currentTarget.blur(); startRace(); });
$('toLobbyBtn').addEventListener('click', (e) => { e.currentTarget.blur(); toLobby(); });
// Tap the track / mode pickers
const [trackPick, modePick] = document.querySelectorAll('.mode-pick');
trackPick.addEventListener('click', (e) => {
  const arrows = trackPick.querySelectorAll('.arrow');
  nextTrack(e.target === arrows[0] ? -1 : 1);
});
modePick.addEventListener('click', () => setMode(battle() ? 'race' : 'battle'));
touchPad.onMenu = () => { if (confirm('Stop this race and go back to the lobby?')) toLobby(); };
$('joinOtherBtn').addEventListener('click', (e) => e.currentTarget.blur());

async function openRoom() {
  $('netStatus').textContent = 'Opening room…';
  try {
    const code = await net.start();
    const url = controllerUrl(code);
    $('roomCode').textContent = code;
    $('joinUrl').textContent = url.replace(/\?room=.*/, '');
    $('netStatus').textContent = 'Scan with the phone camera, or open the address above and type the code.';
    $('inviteBtn').disabled = false;
    await QRCode.toCanvas($('qr'), url, { width: 200, margin: 1 });
  } catch (e) {
    $('netStatus').textContent = `Could not open a room (${e.type || e.message}). Is this device online? Retrying…`;
    setTimeout(openRoom, 5000);
  }
}
net.on('error', (e) => console.warn('network:', e.type || e));

// ---------- Phases ----------
function showScreens() {
  $('lobby').classList.toggle('hidden', game.phase !== 'lobby');
  $('results').classList.toggle('hidden', game.phase !== 'results');
  $('hud').classList.toggle('hidden', game.phase === 'lobby' || game.phase === 'results');
}

function refreshLobby() {
  let html = '';
  for (let s = 0; s < MAX_PLAYERS; s++) {
    const p = players.find((q) => q.slot === s);
    if (!p) { html += `<div class="slot empty"><span class="dot" style="background:${COLORS[s].css};opacity:.5"></span>waiting…</div>`; continue; }
    const kind = p.kind === 'local' ? (touchHost ? 'this phone' : 'laptop') : p.kind === 'bot' ? 'bot' : p.connected ? 'phone' : 'offline';
    html += `<div class="slot"><span class="dot" style="background:${p.color.css}"></span>${esc(p.name)}<span class="kind">${kind}</span></div>`;
  }
  $('slots').innerHTML = html;
}

function startRace() {
  players.filter((p) => p.kind === 'phone' && !p.connected).forEach(dropPlayer);
  if (!players.length) return;
  if (battle()) {
    if (players.length < 2) {
      $('lobbyMsg').textContent = 'Battle needs at least 2 players (add a friend, or switch to RACE).';
      if (game.phase === 'results') toLobby();
      return;
    }
    for (const p of players) p.points = 0;
    Object.assign(game, { round: 0, roundWinner: null, endAt: null, finishedCount: 0 });
    useSplit(false);
    shadowArea(170);
    showScreens();
    startRound();
    showScreens();
    return;
  }
  arsenal.reset();
  players.forEach((p) => resetRaceState(p));
  Object.assign(game, { phase: 'countdown', countdown: 3.5, clock: 0, endAt: null, finishedCount: 0, flashT: 0, beep: 0, roundOverT: 0 });
  useSplit(true);
  $('sub').textContent = '';
  showScreens();
  broadcastPhase();
}

function toLobby() {
  players.filter((p) => p.kind === 'phone' && !p.connected).forEach(dropPlayer);
  arsenal.reset();
  players.forEach((p) => resetRaceState(p));
  game.phase = 'lobby';
  game.roundOverT = 0;
  useSplit(false);
  shadowArea(420);
  refreshLobby();
  showScreens();
  broadcastPhase();
}

function toResults() {
  game.phase = 'results';
  const order = standings();
  const dot = (p) => `<td><span class="dot" style="display:inline-block;background:${p.color.css}"></span> ${esc(p.name)}</td>`;
  if (battle()) {
    $('resultsTitle').textContent = `${order[0].name.toUpperCase()} WINS THE BATTLE!`;
    $('resultsTable').innerHTML = '<tr><th>POS</th><th>DRIVER</th><th>ROUNDS WON</th></tr>' +
      order.map((p, i) => `<tr class="${i === 0 ? 'first' : ''}"><td>${ord(i + 1)}</td>${dot(p)}` +
        `<td>${'★'.repeat(p.points)}${'☆'.repeat(Math.max(0, POINTS_TO_WIN - p.points))}</td></tr>`).join('');
  } else {
    $('resultsTitle').textContent = 'RESULTS';
    $('resultsTable').innerHTML = '<tr><th>POS</th><th>DRIVER</th><th>TIME</th><th>BEST LAP</th></tr>' +
      order.map((p, i) => `<tr class="${i === 0 ? 'first' : ''}"><td>${ord(i + 1)}</td>${dot(p)}` +
        `<td>${p.r.finished ? fmt(p.r.finishTime) : `DNF (lap ${Math.min(TOTAL_LAPS, p.r.lapsDone + 1)})`}</td>` +
        `<td>${fmt(p.r.bestLap)}</td></tr>`).join('');
  }
  useSplit(false);
  shadowArea(420);
  showScreens();
  broadcastPhase();
}

function flash(text, sub = '', seconds = 1.2) {
  $('center').textContent = text;
  $('sub').textContent = sub;
  game.flashT = seconds;
}

// ---------- Race rules ----------
function standings() {
  if (battle()) {
    return [...players].sort((a, b) =>
      b.points - a.points || (a.r.out - b.r.out) || b.r.progress - a.r.progress);
  }
  return [...players].sort((a, b) => {
    if (a.r.finished && b.r.finished) return a.r.place - b.r.place;
    if (a.r.finished) return -1;
    if (b.r.finished) return 1;
    return b.r.progress - a.r.progress;
  });
}
/** The car the camera follows: furthest along among those still racing / alive. */
function leaderOf(order) {
  const pool = battle() ? players.filter((p) => !p.r.out) : order.filter((p) => !p.r.finished);
  if (!pool.length) return game.roundWinner || order[0];
  return pool.reduce((a, b) => (b.r.progress > a.r.progress ? b : a));
}

function respawn(p) {
  const { r } = p;
  const pt = track.pointAt(r.lastGoodIdx);
  r.progress += track.delta(r.idx, r.lastGoodIdx);
  r.idx = r.lastGoodIdx;
  p.car.reset(pt.x, pt.z, track.headingAt(r.idx), track.elevAt(r.idx));
  r.offTrackT = 0;
}

function finish(p) {
  const { r } = p;
  r.finished = true;
  r.finishTime = game.clock;
  r.place = ++game.finishedCount;
  p.burst = 0;
  buzz(p, 400);
  if (r.place === 1) {
    flash(`${p.name.toUpperCase()} WINS!`, '', 2.5);
    sound.play('finish');
    game.endAt = game.clock + FINISH_GRACE;
  } else {
    sound.play('lap');
  }
  const racing = players.filter((q) => !q.r.finished && (q.kind !== 'phone' || q.connected));
  if (!racing.length) game.endAt = Math.min(game.endAt ?? Infinity, game.clock + 2.5);
}

function stepPlayer(p, dt) {
  const { car, r } = p;
  if (r.out) return;
  r.catchT = Math.max(0, r.catchT - dt);
  const ctl = r.finished ? autopilot(p, 0.55) : game.roundOverT > 0 ? IDLE : controls(p);

  const near = track.nearest(car.x, car.z, r.idx);
  car.ground = near.dist < track.half + 4 ? track.elevAt(near.idx) : 0;
  car.step(dt, ctl, near.dist < track.half + 1.5);
  if (car.ground > 1.5 && !car.falling && !car.dead) keepOnBridge(car, near.idx);

  if (car.dead) {
    if (car.deadT > WRECK_RESPAWN) {
      respawn(p);
      car.health = CAR.maxHealth;
      healthChanged(p);
    }
    return;
  }
  const impact = car.collide(world.colliders);
  if (impact > 20) game.bumpMax = Math.max(game.bumpMax, impact);

  if (car.falling) {
    if (battle()) { if (car.fallT > 1.0) eliminate(p, 'fell'); }
    else if (car.fallT > 1.3) respawn(p);
    return;
  }
  const t = world.table;
  if (world.ground) {
    // On the floor: walls / fences keep the cars in.
    const lx = t.hw - CAR.radius, lz = t.hd - CAR.radius;
    if (Math.abs(car.x - t.cx) > lx) { car.x = t.cx + Math.sign(car.x - t.cx) * lx; car.vx *= -0.4; }
    if (Math.abs(car.z - t.cz) > lz) { car.z = t.cz + Math.sign(car.z - t.cz) * lz; car.vz *= -0.4; }
  } else if (world.offEdge ? world.offEdge(car.x, car.z) : Math.abs(car.x - t.cx) > t.hw || Math.abs(car.z - t.cz) > t.hd) {
    fall(p, 'table');
    return;
  }
  const pit = !car.airborne && world.inPit(car.x, car.z);
  if (pit) {
    fall(p, 'water');
    car.vx *= 0.3; car.vz *= 0.3; car.vy = 0;
    for (let k = 0; k < 6; k++) arsenal.puff(car.x + (Math.random() - 0.5) * 8, car.z + (Math.random() - 0.5) * 8, 0x7dd3fc, 0.6, 3);
    return;
  }
  stageHazards(p);

  r.progress += track.delta(r.idx, near.idx);
  r.idx = near.idx;
  if (near.dist < track.half) r.lastGoodIdx = near.idx;

  r.offTrackT = near.dist > track.half + OFF_TRACK_LIMIT ? r.offTrackT + dt : 0;
  if (r.offTrackT > 0.8) respawn(p);

  const dot = Math.sin(car.h) * track.tx[near.idx] + Math.cos(car.h) * track.tz[near.idx];
  r.wrongWayT = dot < -0.3 && car.speed > 8 && car.spinT <= 0 ? r.wrongWayT + dt : 0;

  if (r.finished || battle()) return;
  const laps = Math.floor(r.progress / track.N);
  if (laps > r.lapsDone) {
    r.lapsDone = laps;
    const lapTime = game.clock - r.lapStart;
    r.lapStart = game.clock;
    if (!r.assisted && (r.bestLap == null || lapTime < r.bestLap)) r.bestLap = lapTime;
    r.assisted = false;
    if (r.lapsDone >= TOTAL_LAPS) finish(p);
    else if (leaderOf(standings()) === p) {
      sound.play('lap');
      if (r.lapsDone === TOTAL_LAPS - 1) flash('FINAL LAP', '', 1.6);
    }
  }
}

function fall(p, where) {
  const car = p.car;
  car.falling = true;
  car.vy = where === 'water' ? 0 : 10;
  p.fellIn = where;
  p.burst = 0;
  sound.play(where === 'water' ? 'splat' : 'fall');
  buzz(p, 250);
}

/** Bridge rails: a car on the raised part of the road can't drive off the side. */
function keepOnBridge(car, i) {
  const lim = track.half + 1.5 - CAR.radius;
  const side = (car.x - track.px[i]) * track.nx[i] + (car.z - track.pz[i]) * track.nz[i];
  if (Math.abs(side) <= lim) return;
  const push = side - Math.sign(side) * lim;
  car.x -= track.nx[i] * push;
  car.z -= track.nz[i] * push;
  const vs = car.vx * track.nx[i] + car.vz * track.nz[i];
  if (vs * side > 0) { car.vx -= track.nx[i] * vs * 1.4; car.vz -= track.nz[i] * vs * 1.4; }
}

/** Track hazards that switch on and off with the race clock (Science Lab shocks and explosions, slime). */
function stageHazards(p) {
  const car = p.car;
  if (!world.hazards || car.ghostT > 0 || car.airborne) return;
  if (!p.hzHit) p.hzHit = {};
  world.hazards.forEach((hz, k) => {
    const id = hz.at(game.time);
    if (id < 0 || p.hzHit[k] === id) return;
    if (Math.hypot(car.x - hz.x, car.z - hz.z) > hz.r) return;
    p.hzHit[k] = id;
    if (hz.kind === 'zap') { hurt(p, 6, { spin: 0.8 }); sound.play('zap'); }
    else if (hz.kind === 'boom') {
      const d = Math.hypot(car.x - hz.x, car.z - hz.z) || 1;
      hurt(p, 10, { kx: ((car.x - hz.x) / d) * 40, kz: ((car.z - hz.z) / d) * 40, hop: 35, spin: 0.5 });
      sound.play('explosion');
    } else if (hz.kind === 'slime') car.slideT = Math.max(car.slideT, 0.7);
  });
}

function simulate(dt) {
  if (game.phase !== 'countdown' && game.phase !== 'race') return;
  if (game.phase === 'countdown') {
    game.countdown -= dt;
    const n = Math.ceil(game.countdown - 0.5);
    if (n !== game.beep && n > 0 && n <= 3) { game.beep = n; sound.play('beep'); }
    if (game.countdown <= 0) {
      game.phase = 'race';
      flash('GO!', '', 0.8);
      sound.play('go');
      broadcastPhase();
    }
    return;
  }
  game.clock += dt;
  for (const p of players) stepPlayer(p, dt);
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j];
      if (a.r.finished || b.r.finished) continue;
      const hit = Car.bump(a.car, b.car);
      if (hit > 15) game.bumpMax = Math.max(game.bumpMax, hit);
      if (hit > 25) { buzz(a, 60); buzz(b, 60); }
    }
  }
  if (battle()) {
    if (game.roundOverT > 0) {
      game.roundOverT -= dt;
      if (game.roundOverT <= 0) {
        const w = game.roundWinner;
        if (w && w.points >= POINTS_TO_WIN) toResults();
        else startRound();
      }
    } else if (alive().length <= 1) {
      roundOver(alive()[0] || null); // e.g. everyone else disconnected
    }
  } else if (game.endAt != null && game.clock >= game.endAt) {
    toResults();
  }
}

// ---------- Camera & screen rules ----------
const v3 = new THREE.Vector3();
function onScreen(car, margin = 1.02) {
  v3.set(car.x, 1, car.z).project(camera);
  return Math.abs(v3.x) <= margin && Math.abs(v3.y) <= margin;
}

function updateCamera(dt, order) {
  if (game.phase === 'lobby' || game.phase === 'results') {
    chase.orbit(game.time, world.table.cx, world.table.cz, 430);
    sun.position.set(world.table.cx + 120, 400, world.table.cz + 90);
    sun.target.position.set(world.table.cx, 0, world.table.cz);
    return;
  }
  if (split.active) { // Race: everyone has their own camera, nobody gets left behind.
    split.update(dt);
    renderer.shadowMap.needsUpdate = true;
    return;
  }
  const leader = leaderOf(order);
  const active = players.filter((p) => !p.r.finished && !p.car.falling && !p.car.dead);
  let spread = 0;
  for (const p of active) spread = Math.max(spread, Math.hypot(p.car.x - leader.car.x, p.car.z - leader.car.z));
  let zoom = clamp(1 + (spread - 40) / 160, 1, 1.45);
  // Battle: after a while the view slowly closes in, so every round ends.
  if (battle() && game.phase === 'race') {
    const shrink = clamp((game.clock - SHRINK_AFTER) / 60, 0, 1);
    zoom = Math.min(zoom, 1.45 - shrink * 0.75);
  }
  const ahead = (leader.r.idx + 25) % track.N;
  chase.update(dt, leader.car.x, leader.car.z, leader.car.vx, leader.car.vz, track.headingAt(ahead), zoom);
  sun.position.set(chase.target.x + 80, 220, chase.target.z + 60);
  sun.target.position.copy(chase.target);
  camera.updateMatrixWorld();

  // Battle: anyone who drops off the shared screen is out of the round.
  if (!battle() || game.phase !== 'race' || game.roundOverT > 0 || players.filter((p) => !p.r.finished && !p.r.out).length < 2) return;
  for (const p of players) {
    if (p === leader || p.r.finished || p.r.out || p.car.falling || p.car.dead || p.r.catchT > 0) { p.r.offscreenT = 0; continue; }
    p.r.offscreenT = onScreen(p.car) ? 0 : p.r.offscreenT + dt;
    if (p.r.offscreenT > 0.35) eliminate(p, 'behind');
  }
}

function updateSound() {
  if (game.bumpMax > 0) { sound.play('bump', game.bumpMax); game.bumpMax = 0; }
  if (game.phase !== 'race' && game.phase !== 'countdown') { sound.quietEngines(); return; }
  const n = Math.max(1, players.length);
  let skid = 0;
  for (const p of players) {
    const car = p.car;
    const visible = split.active ? split.sees(car) : onScreen(car, 1.1);
    const vol = car.dead || car.falling ? 0 : (visible ? 1 : 0.25) / Math.sqrt(n);
    sound.engine(p.id, car.speed, car.throttle > 0 ? 1 : 0.2, vol);
    if (visible && !car.dead && !car.falling && !car.airborne) {
      skid = Math.max(skid, (Math.abs(car.vS) - 9) / 30, car.spinT > 0 ? 0.8 : 0);
    }
  }
  sound.skid(Math.max(0, skid));
}

// ---------- HUD ----------
function updateHud(dt, order) {
  if (game.phase === 'countdown') {
    const n = Math.ceil(game.countdown - 0.5);
    $('center').textContent = n > 0 ? String(n) : 'GO!';
  } else if (game.phase === 'race' && game.flashT > 0) {
    game.flashT -= dt;
    if (game.flashT <= 0) { $('center').textContent = ''; $('sub').textContent = ''; }
  }
  if (game.phase === 'race' || game.phase === 'countdown') {
    $('standings').innerHTML = order.map((p, i) => {
      const info = battle()
        ? `${'★'.repeat(p.points)}${p.r.out ? ' OUT' : ''}`
        : p.r.finished ? 'FIN' : `L${Math.min(TOTAL_LAPS, p.r.lapsDone + 1)}`;
      const out = (p.kind === 'phone' && !p.connected) || p.r.out ? ' out' : '';
      const icon = p.weapon ? WEAPONS[p.weapon.type].icon : '';
      return `<div class="row${out}"><span class="dot" style="background:${p.color.css}"></span>${battle() ? '' : `${i + 1}. `}${esc(p.name)}` +
        `<span class="weapon">${icon}</span><span class="lapinfo">${info}</span></div>`;
    }).join('');
    if (battle()) {
      $('lapLabel').textContent = 'ROUND';
      $('lap').textContent = String(game.round);
    } else {
      const leader = split.views.length === 1 ? split.views[0].p : leaderOf(order);
      $('lapLabel').textContent = 'LAP';
      $('lap').textContent = `${Math.min(TOTAL_LAPS, (leader?.r.lapsDone ?? 0) + 1)}/${TOTAL_LAPS}`;
    }
    $('time').textContent = fmt(game.clock);
    if (split.active) {
      split.updateHud((p) => ({
        pos: battle() ? '' : p.r.finished ? ord(p.r.place) : ord(order.indexOf(p) + 1),
        name: p.name,
        weapon: p.weapon ? WEAPONS[p.weapon.type].icon : '',
        lap: p.r.finished ? 'FINISHED' : `LAP ${Math.min(TOTAL_LAPS, p.r.lapsDone + 1)}/${TOTAL_LAPS}`,
        msg: p.r.finished ? `${ord(p.r.place)}!`
          : p.car.dead ? 'WRECKED!'
          : p.car.falling ? (p.fellIn === 'water' ? 'SPLASH!' : 'OOPS!')
          : p.r.wrongWayT > 1 ? 'WRONG WAY'
          : p.r.lapsDone === TOTAL_LAPS - 1 && game.clock - p.r.lapStart < 2 ? 'FINAL LAP' : '',
      }));
    }
  }
  if (volToastT > 0) volToastT -= dt;
  else $('soundHint').textContent = sound.muted ? '🔇 Sound off (press M)'
    : !sound.ready ? '🔈 Click or press any key to turn on sound'
    : !music.enabled ? '🎵 Music off (press N)' : '';
}

let statusTimer = 0;
function updatePhones(dt, order) {
  statusTimer -= dt;
  if (statusTimer > 0) return;
  statusTimer = 0.3;
  for (const p of phones()) {
    const pos = order.indexOf(p) + 1;
    let text;
    const stars = '★'.repeat(p.points);
    if (game.phase === 'lobby') text = canStart(p) ? `${battle() ? 'BATTLE' : 'RACE'} · press START when ready` : 'Waiting for the start…';
    else if (game.phase === 'countdown') text = battle() ? `Round ${game.round} · get ready… ${stars}` : 'Get ready…';
    else if (game.phase === 'results') text = battle() ? `You came ${ord(pos)} ${stars}` : `You finished ${ord(pos)}`;
    else if (battle()) {
      if (game.roundOverT > 0) text = game.roundWinner === p ? `You won the round! ${stars}` : 'Round over…';
      else if (p.r.out) text = { fell: p.fellIn === 'water' ? 'Splash! You fell in the water! OUT' : `You fell off the ${world.edgeName}! OUT`, behind: 'Left behind! OUT', wrecked: 'Wrecked! OUT' }[p.r.outWhy] || 'OUT';
      else text = `Round ${game.round} · ${alive().length} left · ${stars || 'no ★ yet'}`;
    }
    else if (p.r.finished) text = `Finished ${ord(p.r.place)}!`;
    else if (p.car.dead) text = 'Wrecked! Back in a moment…';
    else if (p.car.falling) text = p.fellIn === 'water' ? 'Splash! You fell in the water!' : `Oops, you fell off the ${world.edgeName}!`;
    else text = `${ord(pos)} · Lap ${Math.min(TOTAL_LAPS, p.r.lapsDone + 1)}/${TOTAL_LAPS}${p.r.wrongWayT > 1 ? ' · WRONG WAY' : ''}`;
    if (text !== p.lastStatus) {
      p.lastStatus = text;
      net.send(p.id, { t: 'status', text });
    }
  }
}

// ---------- Keyboard (laptop) ----------
function handleKeys() {
  if (input.pressed('KeyM')) sound.toggleMute();
  if (input.pressed('KeyN')) music.toggle();
  if (input.pressed('Equal') || input.pressed('NumpadAdd')) changeVolume('music', 1);
  if (input.pressed('Minus') || input.pressed('NumpadSubtract')) changeVolume('music', -1);
  if (input.pressed('BracketRight')) changeVolume('sfx', 1);
  if (input.pressed('BracketLeft')) changeVolume('sfx', -1);
  if (game.phase === 'lobby') {
    if (input.pressed('ArrowLeft') || input.pressed('ArrowRight') || input.pressed('Tab')) setMode(battle() ? 'race' : 'battle');
    if (input.pressed('ArrowDown') || input.pressed('KeyT')) nextTrack(1);
    if (input.pressed('ArrowUp')) nextTrack(-1);
    if (input.pressed('Space') || input.pressed('PadA')) addPlayer('local', 'Laptop', 'local');
    if (input.pressed('Backspace')) { const lp = players.find((p) => p.kind === 'local'); if (lp) dropPlayer(lp); }
    if (input.pressed('Enter')) startRace();
  } else if (game.phase === 'results') {
    if (input.pressed('Enter')) startRace();
    if (input.pressed('Escape')) toLobby();
    if (input.pressed('ArrowLeft') || input.pressed('ArrowRight') || input.pressed('Tab')) { toLobby(); setMode(battle() ? 'race' : 'battle'); }
    if (input.pressed('ArrowDown') || input.pressed('KeyT')) { toLobby(); nextTrack(1); }
    if (input.pressed('ArrowUp')) { toLobby(); nextTrack(-1); }
  } else {
    const lp = players.find((p) => p.kind === 'local');
    if (input.pressed('KeyR') && lp && game.phase === 'race' && !lp.car.falling && !lp.car.dead && !lp.r.finished) respawn(lp);
    if (input.pressed('Escape')) toLobby();
  }
  input.clear();
}

// ---------- Main loop ----------
shadowArea(420);
refreshLobby();
showScreens();
openRoom();
setMode('race');
loadTrack(stage.trackId);
window.__game = { get arsenal() { return arsenal; }, players, game, stage, loadTrack, nextTrack, addPlayer, startRace, toLobby, net, sound, music, hurt, setMode }; // debugging helper

let acc = 0, last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  game.time += dt;

  localCtl = input.read();
  if (touchHost) {
    const t = touchPad.read();
    localCtl = {
      steer: t.steer || localCtl.steer,
      throttle: t.throttle || localCtl.throttle,
      handbrake: t.handbrake || localCtl.handbrake,
      fire: t.fire || localCtl.fire,
    };
    const racing = game.phase === 'countdown' || game.phase === 'race';
    $('touchPad').classList.toggle('hidden', !racing);
    document.body.classList.toggle('racing', racing);
    const me = players.find((p) => p.kind === 'local');
    if (me) touchPad.setWeapon(me.weapon ? WEAPONS[me.weapon.type].icon : '', me.weapon?.ammo || 0);
    if (!racing) touchPad.release();
  }
  handleKeys();

  if (game.phase === 'countdown' || game.phase === 'race') {
    acc += dt;
    while (acc >= STEP) { simulate(STEP); acc -= STEP; }
  } else {
    acc = 0;
  }

  // Fire on button press (not hold)
  for (const p of players) {
    const canFire = game.phase === 'race' && game.roundOverT <= 0 && !p.r.finished && !p.r.out;
    const fire = canFire && wantsFire(p, dt);
    // A press while the car is spinning waits (up to 1 s) and fires once the car recovers.
    if (!canFire || (p.fireQueued && now - p.fireQueued > 1000)) p.fireQueued = 0;
    if ((fire && !p.fireWas) || p.fireQueued) {
      const r = arsenal.fire(p);
      if (r === null) { if (!p.fireQueued) p.fireQueued = now; }
      else p.fireQueued = 0;
    }
    p.fireWas = fire;
  }
  arsenal.update(dt, game.phase === 'race' && game.roundOverT <= 0);
  music.play(game.phase === 'lobby' || game.phase === 'results' ? 'lobby' : track.def.music, battle());

  // Moving scenery (Garden animals): driven by the race clock so phones match.
  world.update?.(game.time);
  world.updateCovers?.(players.filter((p) => !p.car.dead && !p.r.out).map((p) => p.car), dt);
  popups.update(dt, (slot) => {
    const p = players.find((q) => q.slot === slot);
    return p && p.car.group.visible ? p.car : null;
  });
  for (const p of players) {
    p.car.syncMesh(dt, game.time);
    p.label.sprite.position.set(p.car.x, p.car.y + 12, p.car.z);
    p.label.sprite.visible = p.car.group.visible;
  }
  const order = standings();
  updateCamera(dt, order);
  updateSound();
  updateHud(dt, order);
  updatePhones(dt, order);
  sendSnapshots(dt);

  if (split.active) {
    split.render(scene);
    split.drawMap(players, order);
  } else {
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
