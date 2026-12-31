import Peer from 'peerjs';
import { PEER_PREFIX } from '../net/host.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
$('room').value = (params.get('room') || localStorage.getItem('pr-room') || '').toUpperCase();
$('name').value = localStorage.getItem('pr-name') || '';

let clientId = localStorage.getItem('pr-id');
if (!clientId) {
  clientId = Math.random().toString(36).slice(2) + Date.now().toString(36);
  localStorage.setItem('pr-id', clientId);
}

// ---------- Settings (saved on the phone) ----------
const settings = {
  steer: localStorage.getItem('pr-steer') || 'buttons', // 'buttons' | 'tilt'
  invert: localStorage.getItem('pr-invert') === '1',
  autoGas: localStorage.getItem('pr-autogas') === '1',
  screen: localStorage.getItem('pr-screen') === '1', // show the race on this phone
  combo: localStorage.getItem('pr-combo') !== '0', // drift on top of the arrows, fire on top of gas
  sens: localStorage.getItem('pr-sens') || 'medium', // tilt sensitivity: 'low' | 'medium' | 'high'
};
// Opened from an "Invite friends" link: this player is not in front of the host's screen,
// so show the race on the phone (they can still switch it off in Settings).
const invited = params.get('invite') === '1';
if (invited) {
  settings.screen = true;
  localStorage.setItem('pr-screen', '1');
}
function saveSettings() {
  localStorage.setItem('pr-steer', settings.steer);
  localStorage.setItem('pr-invert', settings.invert ? '1' : '0');
  localStorage.setItem('pr-autogas', settings.autoGas ? '1' : '0');
  localStorage.setItem('pr-screen', settings.screen ? '1' : '0');
  localStorage.setItem('pr-combo', settings.combo ? '1' : '0');
  localStorage.setItem('pr-sens', settings.sens);
}
function applySettings() {
  document.body.classList.toggle('tilt', settings.steer === 'tilt');
  document.body.classList.toggle('autogas', settings.autoGas);
  document.body.classList.toggle('combo', settings.combo);
  $('comboBtn').textContent = `Combo buttons: ${settings.combo ? 'ON' : 'OFF'}`;
  $('comboBtn').classList.toggle('sel', settings.combo);
  for (const b of document.querySelectorAll('[data-sens]')) b.classList.toggle('sel', b.dataset.sens === settings.sens);
  for (const b of document.querySelectorAll('[data-steer]')) b.classList.toggle('sel', b.dataset.steer === settings.steer);
  $('invertBtn').textContent = `Invert tilt: ${settings.invert ? 'ON' : 'OFF'}`;
  $('invertBtn').classList.toggle('sel', settings.invert);
  $('autoGasBtn').textContent = `Auto gas: ${settings.autoGas ? 'ON' : 'OFF'}`;
  $('autoGasBtn').classList.toggle('sel', settings.autoGas);
  // Auto gas + combo: the whole gas button becomes a big FIRE button.
  $('gasLabel').textContent = settings.autoGas ? (settings.combo ? 'FIRE' : 'AUTO') : 'GAS';
  $('screenBtn').textContent = `Race on my phone: ${settings.screen ? 'ON' : 'OFF'}`;
  $('screenBtn').classList.toggle('sel', settings.screen);
  updateScreen();
  if (settings.steer === 'tilt') startTilt();
  send();
}

// ---------- Race on my phone ----------
let viewer = null;
let viewerLoading = null;
let racePhase = 'lobby';
let mySlot = -1;
let roster = [];
let trackId = 'breakfast';
async function getViewer() {
  if (viewer) return viewer;
  viewerLoading ??= import('./viewer.js').then(({ Viewer }) => {
    viewer = new Viewer(document.body);
    viewer.setSelf(mySlot);
    viewer.setRoster(roster);
    viewer.setTrack(trackId);
    return viewer;
  }).catch((e) => {
    viewerLoading = null;
    $('tiltNote').textContent = `This phone can't show the race (${e.message}).`;
    settings.screen = false;
  });
  return viewerLoading;
}
async function updateScreen() {
  if (conn?.open && joined) conn.send({ t: 'screen', on: settings.screen });
  const show = settings.screen && joined && (racePhase === 'countdown' || racePhase === 'race');
  document.body.classList.toggle('race-view', show);
  if (show) (await getViewer())?.setActive(document.body.classList.contains('race-view'));
  else viewer?.setActive(false);
}

// The game runs on another phone (no TV): show the race here.
function watchOnPhone() {
  if (settings.screen) return;
  settings.screen = true;
  saveSettings();
  applySettings();
}

// ---------- Connection ----------
let peer = null;
let conn = null;
let joined = false;
const state = { left: false, right: false, gas: false, brake: false, drift: false, fire: false };

function joinMsg(text) { $('joinMsg').textContent = text; }

function showJoin(message) {
  joined = false;
  document.body.classList.remove('playing');
  $('pad').classList.add('hidden');
  $('join').classList.remove('hidden');
  $('joinBtn').disabled = false;
  joinMsg(message || '');
}

function connect() {
  const room = $('room').value.trim().toUpperCase();
  const name = $('name').value.trim().slice(0, 10);
  if (room.length !== 4) return joinMsg('Enter the 4-letter room code shown on the game screen.');
  localStorage.setItem('pr-room', room);
  localStorage.setItem('pr-name', name);
  $('joinBtn').disabled = true;
  joinMsg('Connecting…');
  goFullscreen();
  keepAwake();
  if (settings.steer === 'tilt') startTilt();

  if (peer) peer.destroy();
  peer = new Peer({ debug: 1 });
  peer.on('open', () => {
    conn = peer.connect(PEER_PREFIX + room, { serialization: 'json', reliable: true });
    const timer = setTimeout(() => {
      if (!conn.open) showJoin('Could not reach the game. Check the code and your internet connection.');
    }, 12000);
    conn.on('open', () => {
      clearTimeout(timer);
      conn.send({ t: 'hello', id: clientId, name });
    });
    conn.on('data', onMessage);
    conn.on('close', () => { if (joined) showJoin('Disconnected from the game. Tap JOIN to reconnect.'); });
  });
  peer.on('error', (e) => {
    showJoin(e.type === 'peer-unavailable'
      ? 'No game found with that code. Check the code on the game screen.'
      : `Connection problem (${e.type}). Tap JOIN to try again.`);
  });
}

function onMessage(m) {
  if (!m || typeof m !== 'object') return;
  switch (m.t) {
    case 'welcome':
      joined = true;
      document.documentElement.style.setProperty('--c', m.color);
      $('who').textContent = m.name;
      $('join').classList.add('hidden');
      $('pad').classList.remove('hidden');
      document.body.classList.add('playing');
      document.activeElement?.blur?.();
      send();
      updateScreen();
      if (m.watch) watchOnPhone();
      break;
    case 'watch':
      watchOnPhone();
      break;
    case 'full':
      showJoin(m.reason || 'The game is full or a race is running. Wait for the next one.');
      break;
    case 'phase':
      $('startBtn').classList.toggle('hidden', !m.canStart);
      $('startBtn').textContent = m.phase === 'results' ? 'AGAIN' : 'START';
      $('modeBtn').classList.toggle('hidden', !m.canStart); // lobby and results
      $('modeBtn').textContent = m.mode === 'battle' ? '⚔ BATTLE' : '🏁 RACE';
      document.body.classList.toggle('main', !!m.main);
      // A race is starting: close the settings sheet so the driver sees the race and buttons.
      if ((m.phase === 'countdown' || m.phase === 'race') && racePhase !== m.phase) {
        $('settings').classList.add('hidden');
      }
      racePhase = m.phase;
      if (m.slot != null) { mySlot = m.slot; viewer?.setSelf(mySlot); }
      if (m.roster) { roster = m.roster; viewer?.setRoster(roster); }
      if (m.track) { trackId = m.track; viewer?.setTrack(trackId); }
      $('trackBtn').classList.toggle('hidden', !m.canStart);
      $('trackBtn').textContent = `🗺 ${m.trackName || 'TRACK'}`;
      updateScreen();
      if (m.vol) { $('volMusic').textContent = m.vol.music; $('volSfx').textContent = m.vol.sfx; }
      break;
    case 'status':
      $('status').textContent = m.text;
      break;
    case 'health': {
      const v = Math.max(0, Math.min(100, m.v));
      $('hpFill').style.width = `${v}%`;
      $('hpFill').style.background = v > 50 ? '#4ade80' : v > 25 ? '#facc15' : '#ef4444';
      break;
    }
    case 'weapon': {
      const fire = document.querySelector('.btn.fire');
      fire.classList.toggle('empty', !m.icon);
      fire.classList.toggle('ready', !!m.icon);
      $('fireIcon').textContent = m.icon || 'FIRE';
      $('fireInfo').textContent = m.icon ? `${m.name}${m.ammo > 1 ? ` ×${m.ammo}` : ''}` : '';
      if (m.icon) navigator.vibrate?.([20, 40, 20]);
      break;
    }
    case 'snap':
      viewer?.push(m);
      break;
    case 'buzz':
      navigator.vibrate?.(m.ms || 150);
      break;
  }
}

// ---------- Sending input ----------
let tiltSteer = 0;
let lastSent = '';
let lastSentAt = 0;
function currentInput() {
  const steer = settings.steer === 'tilt'
    ? Math.round(tiltSteer * 100) / 100
    : (state.right ? 1 : 0) - (state.left ? 1 : 0);
  const gas = settings.autoGas ? !state.brake : state.gas;
  return { t: 'in', s: steer, g: gas ? 1 : 0, b: state.brake ? 1 : 0, d: state.drift ? 1 : 0, f: state.fire ? 1 : 0 };
}
function send(force = true) {
  if (!conn || !conn.open || !joined) return;
  const msg = currentInput();
  const key = JSON.stringify(msg);
  const now = performance.now();
  if (!force && key === lastSent && now - lastSentAt < 200) return;
  conn.send(msg);
  lastSent = key;
  lastSentAt = now;
}
// Tilt needs a steady stream; buttons only send on change (plus a keep-alive).
setInterval(() => send(false), 50);

// ---------- Tilt steering (motion sensor) ----------
let tiltStarted = false;
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
async function startTilt() {
  if (tiltStarted) return;
  try {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      const r = await DeviceMotionEvent.requestPermission();
      if (r !== 'granted') { $('tiltNote').textContent = 'Motion sensor permission was refused, so tilt steering can\'t work.'; return; }
    }
  } catch {
    $('tiltNote').textContent = 'Tap "Tilt phone" again to allow the motion sensor.';
    return;
  }
  tiltStarted = true;
  addEventListener('devicemotion', onMotion);
  setTimeout(() => {
    if (!gotMotion) $('tiltNote').textContent = 'No motion sensor data from this phone. Use the steering buttons instead.';
  }, 2000);
}
let gotMotion = false;
const TILT_FULL = { low: 7, medium: 5.4, high: 4.2 }; // sideways gravity (m/s²) that gives full steering
function onMotion(e) {
  const g = e.accelerationIncludingGravity;
  if (!g || g.y == null) return;
  gotMotion = true;
  $('tiltNote').textContent = '';
  const angle = screen.orientation?.angle ?? window.orientation ?? 90;
  // In landscape, tilting the phone like a steering wheel moves gravity along the long (y) axis.
  let v = angle === 270 || angle === -90 ? -g.y : g.y;
  if (isIOS) v = -v;
  if (settings.invert) v = -v;
  // Full lock at about 45° (low), 33° (medium) or 25° (high).
  const full = TILT_FULL[settings.sens] || TILT_FULL.medium;
  let s = Math.max(-1, Math.min(1, v / full));
  const DEAD = 0.06;                     // small dead zone around straight ahead
  s = Math.abs(s) < DEAD ? 0 : Math.sign(s) * (Math.abs(s) - DEAD) / (1 - DEAD);
  // Gentle curve: small tilts steer a little, so it's easy to hold a line; big tilts still reach full lock.
  if (settings.sens !== 'high') s = Math.sign(s) * Math.abs(s) ** 1.5;
  // Smooth out sensor jitter.
  tiltSteer += (s - tiltSteer) * 0.4;
  if (Math.abs(tiltSteer) < 0.005) tiltSteer = 0;
  const meter = document.querySelector('#tiltMeter span');
  meter.style.left = tiltSteer < 0 ? `${50 + tiltSteer * 50}%` : '50%';
  meter.style.width = `${Math.abs(tiltSteer) * 50}%`;
}

// ---------- Multi-touch buttons (slide your thumb between buttons) ----------
const pointers = new Map(); // pointerId -> { keys, zone }
const buttons = [...document.querySelectorAll('.btn')];
const zones = [...document.querySelectorAll('.zone')];
const NOTHING = { keys: [], zone: null };
// What a finger at (x, y) presses. With combo buttons the top of ◀ ▶ also drifts
// and the top of GAS also fires (with auto gas, all of GAS fires).
function keysAt(x, y) {
  const el = document.elementFromPoint(x, y);
  const b = el && el.closest('.btn');
  if (!b) return NOTHING;
  const k = b.dataset.k;
  if (!settings.combo) return { keys: [k], zone: null };
  if (k === 'gas' && settings.autoGas) return { keys: ['fire'], zone: null };
  const zone = b.querySelector('.zone');
  if (zone && zone.offsetParent && y <= zone.getBoundingClientRect().bottom) return { keys: [k, zone.dataset.zk], zone };
  return { keys: [k], zone: null };
}
function recompute() {
  const held = new Set();
  const litZones = new Set();
  for (const p of pointers.values()) {
    for (const k of p.keys) held.add(k);
    if (p.zone) litZones.add(p.zone);
  }
  for (const code of keysHeld) held.add(KEYMAP[code]);
  let changed = false;
  for (const k of Object.keys(state)) {
    const on = held.has(k);
    if (state[k] !== on) {
      if (on) navigator.vibrate?.(8);
      state[k] = on;
      changed = true;
    }
  }
  for (const b of buttons) b.classList.toggle('on', state[b.dataset.k]);
  for (const z of zones) z.classList.toggle('on', litZones.has(z));
  // With auto gas + combo, GAS is a fire button: light it when firing.
  if (settings.combo && settings.autoGas) document.querySelector('.btn.gas').classList.toggle('on', state.fire);
  if (changed) send();
}
const pad = $('pad');
pad.addEventListener('pointerdown', (e) => {
  if (e.target.closest('#bar')) return;
  e.preventDefault();
  pointers.set(e.pointerId, keysAt(e.clientX, e.clientY));
  recompute();
});
pad.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, keysAt(e.clientX, e.clientY));
  recompute();
});
for (const ev of ['pointerup', 'pointercancel']) {
  pad.addEventListener(ev, (e) => { pointers.delete(e.pointerId); recompute(); });
}
addEventListener('blur', () => { pointers.clear(); recompute(); });
pad.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- Buttons ----------
$('joinBtn').addEventListener('click', connect);
$('startBtn').addEventListener('click', () => conn?.open && conn.send({ t: 'start' }));
$('modeBtn').addEventListener('click', () => conn?.open && conn.send({ t: 'mode' }));
$('trackBtn').addEventListener('click', () => conn?.open && conn.send({ t: 'track' }));
for (const b of document.querySelectorAll('[data-vol]')) {
  b.addEventListener('click', () => conn?.open && conn.send({ t: 'vol', k: b.dataset.vol, d: Number(b.dataset.d) }));
}

// ---------- Keyboard (play from a computer's browser) ----------
const KEYMAP = {
  AudioVolumeDown: 'drift', AudioVolumeUp: 'fire', VolumeDown: 'drift', VolumeUp: 'fire',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake',
  Space: 'drift', KeyF: 'fire', ShiftLeft: 'fire', ShiftRight: 'fire', KeyE: 'fire',
};
const keysHeld = new Set();
function onKey(e, down) {
  const code = KEYMAP[e.code] ? e.code : KEYMAP[e.key] ? e.key : e.code;
  const k = KEYMAP[code];
  if (!k || !joined || e.target.tagName === 'INPUT') return;
  e.preventDefault();
  // Don't let Space/Enter re-press a button you clicked earlier (START, MODE, ⚙).
  if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
  if (down) keysHeld.add(code); else keysHeld.delete(code);
  recompute();
}
addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && joined && !$('startBtn').classList.contains('hidden')) return $('startBtn').click();
  onKey(e, true);
});
addEventListener('keyup', (e) => onKey(e, false));
addEventListener('blur', () => { keysHeld.clear(); recompute(); });
for (const id of ['room', 'name']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') connect(); });
$('gearBtn').addEventListener('click', () => { pointers.clear(); recompute(); $('settings').classList.remove('hidden'); });
$('closeSettings').addEventListener('click', () => $('settings').classList.add('hidden'));
for (const b of document.querySelectorAll('[data-steer]')) {
  b.addEventListener('click', () => { settings.steer = b.dataset.steer; saveSettings(); applySettings(); });
}
$('invertBtn').addEventListener('click', () => { settings.invert = !settings.invert; saveSettings(); applySettings(); });
$('screenBtn').addEventListener('click', () => { settings.screen = !settings.screen; saveSettings(); applySettings(); });
$('comboBtn').addEventListener('click', () => { settings.combo = !settings.combo; saveSettings(); applySettings(); });
for (const b of document.querySelectorAll('[data-sens]')) {
  b.addEventListener('click', () => { settings.sens = b.dataset.sens; saveSettings(); applySettings(); });
}
$('autoGasBtn').addEventListener('click', () => { settings.autoGas = !settings.autoGas; saveSettings(); applySettings(); });

function goFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) {
    el.requestFullscreen().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  }
}

// Keep the phone screen from dimming while playing.
let wakeLock = null;
async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* not supported */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && joined && (!wakeLock || wakeLock.released)) keepAwake();
});

applySettings();
if (invited) joinMsg(`You're invited! ${localStorage.getItem('pr-name') ? 'Tap' : 'Type your name and tap'} JOIN. The race shows on your phone.`);
else if (params.get('room') && localStorage.getItem('pr-name')) joinMsg('Tap JOIN to play');
