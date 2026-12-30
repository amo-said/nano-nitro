import * as THREE from 'three';
import { ChaseCamera } from './camera.js';

/** Columns × rows for n players: 2 side by side, 3–4 → 2×2, 5–6 → 3×2, 7–8 → 4×2. */
export function gridFor(n) {
  if (n <= 1) return [1, 1];
  if (n === 2) return [2, 1];
  if (n <= 4) return [2, 2];
  if (n <= 6) return [3, 2];
  return [4, 2];
}

/**
 * Race mode: every player gets their own chase camera. On one screen the
 * picture is split into a grid; an empty grid cell shows a mini-map.
 */
export class SplitScreen {
  constructor(renderer, root, track) {
    this.renderer = renderer;
    this.root = root;
    this.track = track;
    this.views = [];
    this.map = document.createElement('canvas');
    this.map.className = 'minimap hidden';
    root.appendChild(this.map);
    this.mapBase = null;
    this.v3 = new THREE.Vector3();
  }

  get active() { return this.views.length > 0; }

  setup(players) {
    this.clear();
    for (const p of players) {
      const cam = new THREE.PerspectiveCamera(50, 1, 1, 3000);
      const chase = new ChaseCamera(cam);
      chase.trail = -4;  // look a little ahead of your own car
      const el = document.createElement('div');
      el.className = 'view-hud';
      el.style.setProperty('--c', p.color.css);
      el.innerHTML = '<div class="vh-top"><span class="vh-pos"></span><span class="vh-name"></span>' +
        '<span class="vh-weapon"></span><span class="vh-lap"></span></div><div class="vh-msg"></div>';
      this.root.appendChild(el);
      this.views.push({ p, cam, chase, el, text: '' });
    }
    this.layout();
  }

  clear() {
    for (const v of this.views) v.el.remove();
    this.views = [];
    this.map.classList.add('hidden');
    this.root.classList.remove('split');
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setSize(innerWidth, innerHeight);
  }

  layout() {
    const n = this.views.length;
    if (!n) return;
    const [cols, rows] = gridFor(n);
    const W = innerWidth, H = innerHeight;
    const w = W / cols, h = H / rows;
    // Fewer pixels per view when there are many views, so the TV stick keeps up.
    this.renderer.setPixelRatio(n >= 5 ? 0.75 : n >= 3 ? 1 : Math.min(devicePixelRatio, 1.5));
    this.renderer.setSize(W, H);
    this.root.classList.toggle('split', n > 1);
    this.views.forEach((v, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      v.rect = { x: c * w, y: r * h, w, h };
      Object.assign(v.el.style, { left: `${v.rect.x}px`, top: `${v.rect.y}px`, width: `${w}px`, height: `${h}px` });
      v.el.classList.toggle('hidden', n === 1);
      v.cam.aspect = w / h;
      v.cam.fov = w / h < 1.2 ? 62 : 50;  // tall views see a bit wider
      v.cam.updateProjectionMatrix();
    });
    if (cols * rows > n) {
      const c = n % cols, r = Math.floor(n / cols);
      Object.assign(this.map.style, { left: `${c * w}px`, top: `${r * h}px`, width: `${w}px`, height: `${h}px` });
      this.map.width = Math.round(w); this.map.height = Math.round(h);
      this.mapBase = null;
      this.map.classList.remove('hidden');
    } else {
      this.map.classList.add('hidden');
    }
  }

  /** Follow each player's own car. */
  update(dt) {
    const t = this.track;
    const zoom = this.views.length >= 3 ? 0.8 : 0.95; // small views: come in closer
    for (const { p, chase } of this.views) {
      const car = p.car;
      chase.update(dt, car.x, car.z, car.vx, car.vz, t.headingAt((p.r.idx + 25) % t.N), zoom);
      chase.cam.updateMatrixWorld();
    }
  }

  /** Is this car visible in any view? (for engine sound volume) */
  sees(car) {
    for (const { cam } of this.views) {
      this.v3.set(car.x, 1, car.z).project(cam);
      if (Math.abs(this.v3.x) <= 1.1 && Math.abs(this.v3.y) <= 1.1) return true;
    }
    return false;
  }

  render(scene) {
    const r = this.renderer, H = innerHeight;
    r.setScissorTest(true);
    for (const v of this.views) {
      const { x, y, w, h } = v.rect;
      r.setViewport(x, H - y - h, w, h);
      r.setScissor(x, H - y - h, w, h);
      r.render(scene, v.cam);
    }
    r.setScissorTest(false);
    r.setViewport(0, 0, innerWidth, innerHeight);
  }

  /** Per-view text: position, name, lap, weapon and a message in the middle. */
  updateHud(info) {
    if (this.views.length < 2) return;
    for (const v of this.views) {
      const d = info(v.p);
      const text = JSON.stringify(d);
      if (text === v.text) continue;
      v.text = text;
      const q = (s) => v.el.querySelector(s);
      q('.vh-pos').textContent = d.pos;
      q('.vh-name').textContent = d.name;
      q('.vh-weapon').textContent = d.weapon;
      q('.vh-lap').textContent = d.lap;
      q('.vh-msg').textContent = d.msg;
    }
  }

  drawMap(players, order = players) {
    if (this.map.classList.contains('hidden')) return;
    const g = this.map.getContext('2d');
    const W = this.map.width, H = this.map.height;
    const t = this.track;
    if (!this.mapBase) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < t.N; i++) {
        const pt = t.pointAt(i);
        minX = Math.min(minX, pt.x); maxX = Math.max(maxX, pt.x);
        minZ = Math.min(minZ, pt.z); maxZ = Math.max(maxZ, pt.z);
      }
      const pad = 0.12;
      const s = Math.min(W / (maxX - minX), H / (maxZ - minZ)) * (1 - pad * 2);
      const ox = (W - (maxX - minX) * s) / 2, oz = (H - (maxZ - minZ) * s) / 2;
      // Seen from the start line's camera direction is not needed: plain top view, x → right, z → down.
      this.toMap = (x, z) => [ox + (x - minX) * s, oz + (z - minZ) * s];
      const base = document.createElement('canvas');
      base.width = W; base.height = H;
      const b = base.getContext('2d');
      b.fillStyle = '#1b2433'; b.fillRect(0, 0, W, H);
      b.lineJoin = 'round';
      const path = () => {
        b.beginPath();
        for (let i = 0; i <= t.N; i++) {
          const pt = t.pointAt(i % t.N);
          const [mx, my] = this.toMap(pt.x, pt.z);
          if (i) b.lineTo(mx, my); else b.moveTo(mx, my);
        }
      };
      b.strokeStyle = '#55627a'; b.lineWidth = Math.max(8, t.half * 2 * s); path(); b.stroke();
      b.strokeStyle = '#2b3547'; b.lineWidth = Math.max(4, t.half * 1.4 * s); path(); b.stroke();
      const start = t.pointAt(0);
      const [sx, sy] = this.toMap(start.x, start.z);
      b.fillStyle = '#fff'; b.fillRect(sx - 3, sy - 8, 6, 16);
      this.mapBase = base;
    }
    g.drawImage(this.mapBase, 0, 0);
    const r = Math.max(5, Math.min(W, H) / 40);
    for (const p of players) {
      if (!p.car.group.visible) continue;
      const [mx, my] = this.toMap(p.car.x, p.car.z);
      g.fillStyle = p.color.css;
      g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.beginPath(); g.arc(mx, my, r, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    // Positions list
    const fs = Math.max(13, Math.min(22, H / 18));
    g.font = `bold ${fs}px Segoe UI, sans-serif`;
    g.textBaseline = 'middle';
    order.forEach((p, i) => {
      const y = 12 + fs * 0.7 + i * fs * 1.3;
      g.fillStyle = p.color.css;
      g.beginPath(); g.arc(16, y, fs * 0.35, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff';
      g.fillText(`${i + 1}. ${p.name}${p.r.finished ? ' ✔' : ''}`, 28, y);
    });
  }
}
