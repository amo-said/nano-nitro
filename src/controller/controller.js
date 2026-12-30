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

let peer = null;
let conn = null;
let joined = false;
const state = { left: false, right: false, gas: false, brake: false, drift: false };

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

  if (peer) peer.destroy();
  peer = new Peer({ debug: 1 });
  peer.on('open', () => {
    conn = peer.connect(PEER_PREFIX + room, { serialization: 'json', reliable: true });
    const timer = setTimeout(() => {
      if (!conn.open) showJoin('Could not reach the game. Check the code, and that the phone is on the same Wi-Fi.');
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
      break;
    case 'full':
      showJoin(m.reason || 'The game is full or a race is running. Wait for the next one.');
      break;
    case 'phase':
      $('startBtn').classList.toggle('hidden', !m.canStart);
      $('startBtn').textContent = m.phase === 'results' ? 'AGAIN' : 'START';
      if (m.text) $('status').textContent = m.text;
      break;
    case 'status':
      $('status').textContent = m.text;
      break;
    case 'buzz':
      navigator.vibrate?.(m.ms || 150);
      break;
  }
}

function send() {
  if (!conn || !conn.open || !joined) return;
  conn.send({
    t: 'in',
    s: (state.right ? 1 : 0) - (state.left ? 1 : 0),
    g: state.gas ? 1 : 0,
    b: state.brake ? 1 : 0,
    d: state.drift ? 1 : 0,
  });
}
setInterval(send, 200); // keep-alive so the game knows we're still here

// ---------- Multi-touch buttons (slide your thumb between buttons) ----------
const pointers = new Map(); // pointerId -> key
const buttons = [...document.querySelectorAll('.btn')];
function keyAt(x, y) {
  const el = document.elementFromPoint(x, y);
  const b = el && el.closest('.btn');
  return b ? b.dataset.k : null;
}
function recompute() {
  const held = new Set(pointers.values());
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
  if (changed) send();
}
const pad = $('pad');
pad.addEventListener('pointerdown', (e) => {
  if (e.target.closest('#bar')) return;
  e.preventDefault();
  pointers.set(e.pointerId, keyAt(e.clientX, e.clientY));
  recompute();
});
pad.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, keyAt(e.clientX, e.clientY));
  recompute();
});
for (const ev of ['pointerup', 'pointercancel']) {
  pad.addEventListener(ev, (e) => { pointers.delete(e.pointerId); recompute(); });
}
addEventListener('blur', () => { pointers.clear(); recompute(); });
pad.addEventListener('contextmenu', (e) => e.preventDefault());

$('joinBtn').addEventListener('click', connect);
$('startBtn').addEventListener('click', () => conn?.open && conn.send({ t: 'start' }));
for (const id of ['room', 'name']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') connect(); });

function goFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) {
    el.requestFullscreen().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  }
}

// Auto-join if we arrived from the QR code and already have a name saved.
if (params.get('room') && localStorage.getItem('pr-name')) joinMsg('Tap JOIN to play');
