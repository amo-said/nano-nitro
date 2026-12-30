import * as THREE from 'three';
import QRCode from 'qrcode';
import { Track, KITCHEN_TRACK } from './track.js';
import { buildKitchen } from './environment.js';
import { Car } from './car.js';
import { Input } from './input.js';
import { ChaseCamera } from './camera.js';
import { HostNet } from './net/host.js';

const TOTAL_LAPS = 3;
const STEP = 1 / 120;
const OFF_TRACK_LIMIT = 22;   // cm beyond the road edge before a car is put back
const MAX_PLAYERS = 4;
const FINISH_GRACE = 20;      // seconds the others get after the winner finishes
const BEHIND_PENALTY = 1.5;   // seconds frozen after dropping off the back of the screen
const INPUT_TIMEOUT = 1500;   // ms without phone input → treat as released
const COLORS = [
  { hex: 0xe63946, css: '#e63946', name: 'Red' },
  { hex: 0x3a86ff, css: '#3a86ff', name: 'Blue' },
  { hex: 0xffbe0b, css: '#e0a100', name: 'Yellow' },
  { hex: 0x2ec4b6, css: '#22a699', name: 'Green' },
];
const IDLE = { steer: 0, throttle: 0, handbrake: false };

// ---------- Renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd9e7ec);
scene.fog = new THREE.Fog(0xd9e7ec, 450, 1400);

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 1, 3000);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

scene.add(new THREE.HemisphereLight(0xffffff, 0x8a6b4a, 1.3));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);
function shadowArea(size) {
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 10, far: 900 });
  sun.shadow.camera.updateProjectionMatrix();
}

// ---------- World ----------
const track = new Track(KITCHEN_TRACK);
scene.add(track.group);
const world = buildKitchen(scene, track);
const input = new Input();
const chase = new ChaseCamera(camera);
const net = new HostNet();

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

function makeLabel(text, css) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 100;
  const g = c.getContext('2d');
  g.font = 'bold 42px Segoe UI, sans-serif';
  const w = Math.min(248, g.measureText(text).width + 40);
  g.fillStyle = css;
  g.beginPath(); g.roundRect((256 - w) / 2, 4, w, 58, 29); g.fill();
  g.beginPath(); g.moveTo(112, 60); g.lineTo(144, 60); g.lineTo(128, 92); g.fill();
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.fillText(text, 128, 48, 220);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  s.scale.set(17, 6.6, 1);
  s.renderOrder = 10;
  return s;
}

// ---------- Players ----------
const players = [];
const game = { phase: 'lobby', clock: 0, countdown: 0, endAt: null, finishedCount: 0, time: 0, flashT: 0 };
let localCtl = IDLE;

function gridSpot(slot) {
  const idx = track.N - 8 - Math.floor(slot / 2) * 12;
  return { idx, side: slot % 2 ? -6.5 : 6.5 };
}

function resetRaceState(p) {
  const { idx, side } = gridSpot(p.slot);
  const pt = track.pointAt(idx, side);
  p.car.reset(pt.x, pt.z, track.headingAt(idx));
  p.car.ghostT = 0;
  p.r = {
    idx, progress: idx - track.N, lapsDone: 0, lastGoodIdx: idx, lapStart: 0, bestLap: null,
    offTrackT: 0, wrongWayT: 0, offscreenT: 0, penaltyT: 0, finished: false, finishTime: null, place: 0, assisted: false,
  };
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
  const slot = [0, 1, 2, 3].find((s) => !used.has(s));
  const color = COLORS[slot];
  const p = {
    id, slot, color, kind,
    name: name || color.name,
    car: new Car(color.hex),
    connected: true,
    ctl: IDLE, inputAt: 0, lastStatus: '',
  };
  p.label = makeLabel(p.name, color.css);
  scene.add(p.car.group, p.label);
  resetRaceState(p);
  players.push(p);
  players.sort((a, b) => a.slot - b.slot);
  refreshLobby();
  return p;
}

function dropPlayer(p) {
  scene.remove(p.car.group, p.label);
  players.splice(players.indexOf(p), 1);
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
  return { steer: clamp(-d * 2.5, -1, 1), throttle: Math.abs(d) > 0.5 ? throttle * 0.5 : throttle, handbrake: false };
}

// ---------- Network ----------
function sendPhase(p) {
  net.send(p.id, { t: 'phase', phase: game.phase, canStart: canStart(p) });
}
function broadcastPhase() { for (const p of phones()) sendPhase(p); }
function buzz(p, ms) { if (p.kind === 'phone') net.send(p.id, { t: 'buzz', ms }); }

net.on('join', (id, name) => {
  const p = addPlayer(id, name, 'phone');
  if (!p) {
    net.send(id, { t: 'full', reason: players.length >= MAX_PLAYERS ? 'The game is full (4 players).' : 'A race is running. Join after it ends.' });
    setTimeout(() => net.kick(id), 500);
    return;
  }
  net.send(id, { t: 'welcome', slot: p.slot, color: p.color.css, name: p.name });
  p.lastStatus = '';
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
    p.ctl = { steer: clamp(Number(m.s) || 0, -1, 1), throttle: (m.g ? 1 : 0) - (m.b ? 1 : 0), handbrake: !!m.d };
    p.inputAt = performance.now();
  } else if (m.t === 'start' && canStart(p)) {
    startRace();
  }
});

function controllerUrl(code) {
  const u = new URL('controller.html', location.href);
  if (['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) && __LAN_IPS__.length) u.hostname = __LAN_IPS__[0];
  u.search = `?room=${code}`;
  u.hash = '';
  return u.toString();
}

async function openRoom() {
  $('netStatus').textContent = 'Opening room…';
  try {
    const code = await net.start();
    const url = controllerUrl(code);
    $('roomCode').textContent = code;
    $('joinUrl').textContent = url.replace(/\?room=.*/, '');
    $('netStatus').textContent = 'Phones must be on the same Wi-Fi as this screen.';
    await QRCode.toCanvas($('qr'), url, { width: 220, margin: 1 });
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
    const kind = p.kind === 'local' ? 'laptop' : p.kind === 'bot' ? 'bot' : p.connected ? 'phone' : 'disconnected';
    html += `<div class="slot"><span class="dot" style="background:${p.color.css}"></span>${esc(p.name)}<span class="kind">${kind}</span></div>`;
  }
  $('slots').innerHTML = html;
}

function startRace() {
  if (!players.length) return;
  players.filter((p) => p.kind === 'phone' && !p.connected).forEach(dropPlayer);
  if (!players.length) return;
  players.forEach(resetRaceState);
  Object.assign(game, { phase: 'countdown', countdown: 3.5, clock: 0, endAt: null, finishedCount: 0, flashT: 0 });
  const s = gridSpot(0);
  const pt = track.pointAt(s.idx);
  chase.snap(pt.x, pt.z, track.headingAt(s.idx));
  shadowArea(170);
  $('sub').textContent = '';
  showScreens();
  broadcastPhase();
}

function toLobby() {
  players.filter((p) => p.kind === 'phone' && !p.connected).forEach(dropPlayer);
  players.forEach(resetRaceState);
  game.phase = 'lobby';
  shadowArea(420);
  refreshLobby();
  showScreens();
  broadcastPhase();
}

function toResults() {
  game.phase = 'results';
  const order = standings();
  $('resultsTable').innerHTML = '<tr><th>POS</th><th>DRIVER</th><th>TIME</th><th>BEST LAP</th></tr>' +
    order.map((p, i) => `<tr class="${i === 0 ? 'first' : ''}"><td>${ord(i + 1)}</td>` +
      `<td><span class="dot" style="display:inline-block;background:${p.color.css}"></span> ${esc(p.name)}</td>` +
      `<td>${p.r.finished ? fmt(p.r.finishTime) : `DNF (lap ${Math.min(TOTAL_LAPS, p.r.lapsDone + 1)})`}</td>` +
      `<td>${fmt(p.r.bestLap)}</td></tr>`).join('');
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
  return [...players].sort((a, b) => {
    if (a.r.finished && b.r.finished) return a.r.place - b.r.place;
    if (a.r.finished) return -1;
    if (b.r.finished) return 1;
    return b.r.progress - a.r.progress;
  });
}
const leaderOf = (order) => order.find((p) => !p.r.finished) || order[0];

function respawn(p) {
  const { r } = p;
  const pt = track.pointAt(r.lastGoodIdx);
  r.progress += track.delta(r.idx, r.lastGoodIdx);
  r.idx = r.lastGoodIdx;
  p.car.reset(pt.x, pt.z, track.headingAt(r.idx));
  r.offTrackT = 0;
}

/** Dropped off the back of the shared screen: put back just behind the leader, frozen briefly. */
function catchUp(p, leader) {
  const { r } = p;
  const progress = Math.max(r.progress, leader.r.progress - 24);
  const idx = ((progress % track.N) + track.N) % track.N;
  const pt = track.pointAt(idx, p.slot % 2 ? -6 : 6);
  r.progress = progress;
  r.idx = r.lastGoodIdx = idx;
  r.offscreenT = 0;
  r.penaltyT = BEHIND_PENALTY;
  r.assisted = true; // this lap doesn't count as a best lap
  p.car.reset(pt.x, pt.z, track.headingAt(idx));
  p.car.ghostT = BEHIND_PENALTY + 0.6;
  buzz(p, 300);
}

function finish(p) {
  const { r } = p;
  r.finished = true;
  r.finishTime = game.clock;
  r.place = ++game.finishedCount;
  buzz(p, 400);
  if (r.place === 1) {
    flash(`${p.name.toUpperCase()} WINS!`, '', 2.5);
    game.endAt = game.clock + FINISH_GRACE;
  }
  const racing = players.filter((q) => !q.r.finished && (q.kind !== 'phone' || q.connected));
  if (!racing.length) game.endAt = Math.min(game.endAt ?? Infinity, game.clock + 2.5);
}

function stepPlayer(p, dt) {
  const { car, r } = p;
  r.penaltyT = Math.max(0, r.penaltyT - dt);
  const ctl = r.finished ? autopilot(p, 0.55) : r.penaltyT > 0 ? IDLE : controls(p);

  const near = track.nearest(car.x, car.z, r.idx);
  car.step(dt, ctl, near.dist < track.half + 1.5);
  car.collide(world.colliders);

  if (car.falling) {
    if (car.fallT > 1.3) respawn(p);
    return;
  }
  const t = world.table;
  if (Math.abs(car.x - t.cx) > t.hw || Math.abs(car.z - t.cz) > t.hd) {
    car.falling = true;
    car.vy = 10;
    buzz(p, 250);
    return;
  }

  r.progress += track.delta(r.idx, near.idx);
  r.idx = near.idx;
  if (near.dist < track.half) r.lastGoodIdx = near.idx;

  r.offTrackT = near.dist > track.half + OFF_TRACK_LIMIT ? r.offTrackT + dt : 0;
  if (r.offTrackT > 0.8) respawn(p);

  const dot = Math.sin(car.h) * track.tx[near.idx] + Math.cos(car.h) * track.tz[near.idx];
  r.wrongWayT = dot < -0.3 && car.speed > 8 ? r.wrongWayT + dt : 0;

  if (r.finished) return;
  const laps = Math.floor(r.progress / track.N);
  if (laps > r.lapsDone) {
    r.lapsDone = laps;
    const lapTime = game.clock - r.lapStart;
    r.lapStart = game.clock;
    if (!r.assisted && (r.bestLap == null || lapTime < r.bestLap)) r.bestLap = lapTime;
    r.assisted = false;
    if (r.lapsDone >= TOTAL_LAPS) finish(p);
    else if (r.lapsDone === TOTAL_LAPS - 1 && leaderOf(standings()) === p) flash('FINAL LAP', '', 1.6);
  }
}

function simulate(dt) {
  if (game.phase !== 'countdown' && game.phase !== 'race') return;
  if (game.phase === 'countdown') {
    game.countdown -= dt;
    if (game.countdown <= 0) {
      game.phase = 'race';
      flash('GO!', '', 0.8);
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
      if (hit > 25) { buzz(a, 60); buzz(b, 60); }
    }
  }
  if (game.endAt != null && game.clock >= game.endAt) toResults();
}

// ---------- Camera & screen rules ----------
const v3 = new THREE.Vector3();
function updateCamera(dt, order) {
  if (game.phase === 'lobby' || game.phase === 'results') {
    chase.orbit(game.time, world.table.cx, world.table.cz, 430);
    sun.position.set(world.table.cx + 120, 400, world.table.cz + 90);
    sun.target.position.set(world.table.cx, 0, world.table.cz);
    return;
  }
  const leader = leaderOf(order);
  const active = players.filter((p) => !p.r.finished && !p.car.falling);
  let spread = 0;
  for (const p of active) spread = Math.max(spread, Math.hypot(p.car.x - leader.car.x, p.car.z - leader.car.z));
  const zoom = clamp(1 + (spread - 40) / 160, 1, 1.45);
  const ahead = (leader.r.idx + 25) % track.N;
  chase.update(dt, leader.car.x, leader.car.z, leader.car.vx, leader.car.vz, track.headingAt(ahead), zoom);
  sun.position.set(chase.target.x + 80, 220, chase.target.z + 60);
  sun.target.position.copy(chase.target);

  // Anyone who drops off the screen is brought back behind the leader.
  if (game.phase !== 'race' || players.filter((p) => !p.r.finished).length < 2) return;
  camera.updateMatrixWorld();
  for (const p of players) {
    if (p === leader || p.r.finished || p.car.falling || p.r.penaltyT > 0) { p.r.offscreenT = 0; continue; }
    v3.set(p.car.x, 1, p.car.z).project(camera);
    const off = Math.abs(v3.x) > 1.02 || Math.abs(v3.y) > 1.02;
    p.r.offscreenT = off ? p.r.offscreenT + dt : 0;
    if (p.r.offscreenT > 0.35) catchUp(p, leader);
  }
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
      const info = p.r.finished ? 'FIN' : `L${Math.min(TOTAL_LAPS, p.r.lapsDone + 1)}`;
      const out = p.kind === 'phone' && !p.connected ? ' out' : '';
      return `<div class="row${out}"><span class="dot" style="background:${p.color.css}"></span>${i + 1}. ${esc(p.name)}<span class="lapinfo">${info}</span></div>`;
    }).join('');
    const leader = leaderOf(order);
    $('lap').textContent = `${Math.min(TOTAL_LAPS, (leader?.r.lapsDone ?? 0) + 1)}/${TOTAL_LAPS}`;
    $('time').textContent = fmt(game.clock);
  }
}

let statusTimer = 0;
function updatePhones(dt, order) {
  statusTimer -= dt;
  if (statusTimer > 0) return;
  statusTimer = 0.3;
  for (const p of phones()) {
    const pos = order.indexOf(p) + 1;
    let text;
    if (game.phase === 'lobby') text = canStart(p) ? 'Press START when everyone has joined' : 'Waiting for the race to start…';
    else if (game.phase === 'countdown') text = 'Get ready…';
    else if (game.phase === 'results') text = `You finished ${ord(pos)}`;
    else if (p.r.finished) text = `Finished ${ord(p.r.place)}!`;
    else if (p.r.penaltyT > 0) text = 'Too far behind! Back in a moment…';
    else if (p.car.falling) text = 'Oops, you fell off the table!';
    else text = `${ord(pos)} · Lap ${Math.min(TOTAL_LAPS, p.r.lapsDone + 1)}/${TOTAL_LAPS}${p.r.wrongWayT > 1 ? ' · WRONG WAY' : ''}`;
    if (text !== p.lastStatus) {
      p.lastStatus = text;
      net.send(p.id, { t: 'status', text });
    }
  }
}

// ---------- Keyboard (laptop) ----------
function handleKeys() {
  if (game.phase === 'lobby') {
    if (input.pressed('Space') || input.pressed('PadA')) addPlayer('local', 'Laptop', 'local');
    if (input.pressed('Backspace')) { const lp = players.find((p) => p.kind === 'local'); if (lp) dropPlayer(lp); }
    if (input.pressed('Enter')) startRace();
  } else if (game.phase === 'results') {
    if (input.pressed('Enter')) startRace();
    if (input.pressed('Escape')) toLobby();
  } else {
    const lp = players.find((p) => p.kind === 'local');
    if (input.pressed('KeyR') && lp && game.phase === 'race' && !lp.car.falling && !lp.r.finished) respawn(lp);
    if (input.pressed('Escape')) toLobby();
  }
  input.clear();
}

// ---------- Main loop ----------
shadowArea(420);
refreshLobby();
showScreens();
openRoom();
window.__game = { players, game, track, world, addPlayer, startRace, toLobby, net }; // debugging helper

let acc = 0, last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  game.time += dt;

  localCtl = input.read();
  handleKeys();

  if (game.phase === 'countdown' || game.phase === 'race') {
    acc += dt;
    while (acc >= STEP) { simulate(STEP); acc -= STEP; }
  } else {
    acc = 0;
  }

  for (const p of players) {
    p.car.syncMesh(dt);
    p.label.position.set(p.car.x, p.car.y + 11, p.car.z);
    p.label.visible = p.car.group.visible;
  }
  const order = standings();
  updateCamera(dt, order);
  updateHud(dt, order);
  updatePhones(dt, order);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
