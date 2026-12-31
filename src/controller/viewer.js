// Draws the race on a phone from the snapshots the game host sends ~20 times a second.
// Race mode: the camera follows your own car. Battle mode: the same shared camera as the TV.
// Loaded only when "Race on my phone" is switched on, so plain controllers stay light.
import * as THREE from 'three';
import { createStage } from '../stage.js';
import { Car } from '../car.js';
import { Label } from '../label.js';
import { COLORS } from '../colors.js';
import { ChaseCamera } from '../camera.js';
import { PICKUP_SPOTS, boxTexture, WEAPONS } from '../weapons.js';
import { zapVisual, Popups } from '../effects.js';

const DELAY = 0.12; // seconds we stay behind the host, so there are always two snapshots to blend between

const lerp = (a, b, k) => a + (b - a) * k;
function lerpAngle(a, b, k) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
}

export class Viewer {
  constructor(parent) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
    this.renderer.shadowMap.enabled = true;
    this.canvas = this.renderer.domElement;
    this.canvas.id = 'view3d';
    parent.prepend(this.canvas);

    this.stage = createStage({ shadowSize: 1024 });
    this.scene = this.stage.scene;
    // Fixed sun over the whole table: the shadow map never has to follow a camera.
    this.stage.shadowArea(420);
    this.boxGeo = new THREE.BoxGeometry(4.5, 4.5, 4.5);
    this.boxMat = new THREE.MeshStandardMaterial({ map: boxTexture(), roughness: 0.4, emissive: 0x442200, emissiveIntensity: 0.4 });
    this.pickups = [];
    this.cars = new Map(); // slot -> { car, label, idx }
    this.setTrack(this.stage.trackId, true);

    this.camera = new THREE.PerspectiveCamera(55, 1, 1, 3000);
    this.chase = new ChaseCamera(this.camera);
    this.chase.trail = -4;

    this.self = -1;
    this.names = new Map();
    this.snaps = [];
    this.offset = null;
    this.lastFx = 0;
    this.active = false;
    this.time = 0;


    // Pools for missiles / bullets / mines / oil
    const missile = () => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 3.6, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.6, roughness: 0.3 }));
      body.rotation.x = Math.PI / 2;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0xd62828 }));
      nose.rotation.x = Math.PI / 2;
      nose.position.z = 2.5;
      g.add(body, nose);
      return g;
    };
    const bullet = () => new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 1.6), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
    const mine = () => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(new THREE.SphereGeometry(2, 14, 10), new THREE.MeshStandardMaterial({ color: 0x2b2d42, metalness: 0.5, roughness: 0.4 }));
      m.scale.y = 0.45;
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
      light.position.y = 1;
      g.add(m, light);
      return g;
    };
    const oil = () => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.9 }));
      m.rotation.x = -Math.PI / 2;
      return m;
    };
    this.pools = { pr: [[], []], hz: [[], []] };
    this.makers = { pr: [missile, bullet], hz: [mine, oil] };
    this.effects = [];
    this.popups = new Popups(this.scene);
    this.puffGeo = new THREE.SphereGeometry(1, 8, 6);

    addEventListener('resize', () => this.resize());
    this.resize();
    const loop = (now) => { this.frame(now / 1000); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  get track() { return this.stage.track; }

  /** Same track as the game host: scenery plus pickup boxes in the host's order. */
  setTrack(id, force = false) {
    if (!this.stage.setTrack(id) && !force) return;
    for (const m of this.pickups) this.scene.remove(m);
    this.pickups = [];
    for (const f of PICKUP_SPOTS) {
      const idx = Math.round(f * this.track.N);
      for (const side of [-8, 0, 8]) {
        const p = this.track.pointAt(idx, side);
        const m = new THREE.Mesh(this.boxGeo, this.boxMat);
        m.userData.y = this.track.elevAt(idx);
        m.position.set(p.x, m.userData.y + 3.5, p.z);
        this.scene.add(m);
        this.pickups.push(m);
      }
    }
    const t = this.stage.world.table;
    this.stage.sun.position.set(t.cx + 120, 400, t.cz + 90);
    this.stage.sun.target.position.set(t.cx, 0, t.cz);
    for (const e of this.cars.values()) e.idx = 0;
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setActive(on) {
    this.active = on;
    this.canvas.style.display = on ? 'block' : 'none';
    if (!on) { this.snaps.length = 0; this.chase.ready = false; }
  }

  setSelf(slot) { this.self = slot; }

  setRoster(list) {
    for (const [slot, name] of list) this.names.set(slot, name);
  }

  push(snap) {
    const now = performance.now() / 1000;
    const off = snap.ts - now;
    // Track the fastest-arriving snapshot; drift slowly so a lag spike doesn't stick.
    this.offset = this.offset == null || snap.ts < (this.snaps.at(-1)?.ts ?? 0) - 1 ? off : Math.max(off, this.offset - 0.002);
    this.snaps.push(snap);
    while (this.snaps.length > 12) this.snaps.shift();
  }

  carFor(slot) {
    let e = this.cars.get(slot);
    if (!e) {
      const color = COLORS[slot] || COLORS[0];
      const car = new Car(color.hex);
      const label = new Label(this.names.get(slot) || color.name, color.css);
      this.scene.add(car.group, label.sprite);
      e = { car, label, idx: 0, seen: 0 };
      this.cars.set(slot, e);
    }
    return e;
  }

  frame(now) {
    const dt = Math.min(0.1, now - (this.lastNow ?? now));
    this.lastNow = now;
    if (!this.active || this.snaps.length === 0) return;
    this.time += dt;
    const rt = now + this.offset - DELAY;

    // The two snapshots around the render time
    let a = this.snaps[0], b = a;
    for (let i = 0; i < this.snaps.length; i++) {
      if (this.snaps[i].ts <= rt) a = this.snaps[i];
      if (this.snaps[i].ts >= rt) { b = this.snaps[i]; break; }
      b = this.snaps[i];
    }
    const span = b.ts - a.ts;
    const k = span > 0 ? Math.min(1, Math.max(0, (rt - a.ts) / span)) : 1;

    // Cars
    const before = new Map(a.c.map((c) => [c[0], c]));
    const frameId = b.ts;
    let me = null;
    for (const cb of b.c) {
      const ca = before.get(cb[0]) || cb;
      const e = this.carFor(cb[0]);
      const car = e.car;
      e.seen = frameId;
      const jump = Math.hypot(cb[1] - ca[1], cb[3] - ca[3]) > 40; // respawned: don't slide across the table
      const kk = jump ? 1 : k;
      car.x = lerp(ca[1], cb[1], kk);
      car.y = lerp(ca[2], cb[2], kk);
      car.z = lerp(ca[3], cb[3], kk);
      car.h = lerpAngle(ca[4], cb[4], kk);
      car.steer = cb[5];
      car.vF = cb[6];
      car.yawRate = cb[10];
      const f = cb[7];
      car.dead = !(f & 1);
      car.ghostT = 0;
      car.falling = !!(f & 2);
      car.tumble = cb[8];
      car.boostT = f & 8 ? 1 : 0;
      car.shieldT = f & 16 ? 2 : 0;
      car.ground = car.falling ? 0 : car.y; // the host already placed it on the road (or a bridge)
      car.syncMesh(dt, this.time);
      e.label.draw(cb[9]);
      e.label.sprite.position.set(car.x, car.y + 12, car.z);
      e.label.sprite.visible = car.group.visible;
      if (span > 0 && !jump) { e.vx = (cb[1] - ca[1]) / span; e.vz = (cb[3] - ca[3]) / span; }
      if (cb[0] === this.self) me = e;
    }
    for (const [slot, e] of this.cars) {
      if (e.seen !== frameId) { this.scene.remove(e.car.group, e.label.sprite); this.cars.delete(slot); }
    }

    this.stage.world.update?.(rt); // Garden animals, lab hazards… same clock as the host
    this.stage.world.updateCovers?.([...this.cars.values()].filter((e) => !e.car.dead).map((e) => e.car), dt);

    // Pickups
    for (let i = 0; i < this.pickups.length; i++) {
      const m = this.pickups[i];
      m.visible = b.pk[i] === '1';
      m.rotation.y = this.time * 1.5 + i;
      m.position.y = m.userData.y + 3.5 + Math.sin(this.time * 3 + i) * 0.6;
    }

    // Projectiles move fast: place them from the older snapshot plus their speed.
    const ahead = Math.max(0, rt - a.ts);
    this.place('pr', a.pr, (m, [, x, z, vx, vz, y = 0]) => {
      m.position.set(x + vx * ahead, y + 1.8, z + vz * ahead);
      m.rotation.y = Math.atan2(vx, vz);
    });
    this.place('hz', b.hz, (m, [type, x, z, s, y = 0]) => {
      m.position.set(x, y + (type === 0 ? 0.4 : 0.15), z);
      if (type === 1) m.scale.setScalar(s);
    });

    // Explosions from every snapshot we've now reached
    for (const s of this.snaps) {
      if (s.ts > rt || s.ts <= this.lastFx) continue;
      this.lastFx = s.ts;
      for (const f of s.fx || []) {
        if (Array.isArray(f)) this.boom(f[0], f[1], f[2]);
        else if (f.k === 'zap') {
          for (const v of zapVisual(f.x, f.z, f.r, f.v)) {
            this.scene.add(v.mesh);
            this.effects.push({ mesh: v.mesh, t: 0, dur: v.dur, update: v.update });
          }
        } else if (f.k === 'pick' && WEAPONS[f.w]) {
          const w = WEAPONS[f.w];
          this.popups.show(f.s, w.icon, w.name, (COLORS[f.s] || COLORS[0]).css);
        }
      }
    }
    this.effects = this.effects.filter((e) => {
      e.t += dt;
      const kk = e.t / e.dur;
      if (kk >= 1) { this.scene.remove(e.mesh); return false; }
      e.update(kk);
      return true;
    });

    this.popups.update(dt, (slot) => {
      const e = this.cars.get(slot);
      return e && e.car.group.visible ? e.car : null;
    });

    // Camera
    if (b.cam) { // Battle: the shared camera
      const ca = a.cam || b.cam;
      this.chase.target.set(lerp(ca[0], b.cam[0], k), 0, lerp(ca[1], b.cam[1], k));
      this.chase.yaw = lerpAngle(ca[2], b.cam[2], k);
      this.chase.zoom = lerp(ca[3], b.cam[3], k);
      this.chase.trail = 18;
      this.chase.ready = true;
      this.chase.apply();
    } else if (me) { // Race: your own car
      this.chase.trail = -4;
      const car = me.car;
      me.idx = this.track.nearest(car.x, car.z, me.idx).idx;
      const yaw = this.track.headingAt((me.idx + 25) % this.track.N);
      if (!this.chase.ready) this.chase.snap(car.x, car.z, yaw);
      this.chase.update(dt, car.x, car.z, me.vx || 0, me.vz || 0, yaw, 0.9);
    }
    this.renderer.render(this.scene, this.camera);
  }

  /** Show a list of objects, reusing meshes from the pool for their type. */
  place(kind, list, apply) {
    const used = [0, 0];
    for (const item of list || []) {
      const type = item[0];
      const pool = this.pools[kind][type];
      let m = pool[used[type]];
      if (!m) { m = this.makers[kind][type](); pool.push(m); this.scene.add(m); }
      m.visible = true;
      apply(m, item);
      used[type]++;
    }
    for (const type of [0, 1]) {
      const pool = this.pools[kind][type];
      for (let i = used[type]; i < pool.length; i++) pool[i].visible = false;
    }
  }

  boom(x, z, radius) {
    const ball = new THREE.Mesh(this.puffGeo, new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true }));
    ball.position.set(x, 2, z);
    this.scene.add(ball);
    this.effects.push({
      mesh: ball, t: 0, dur: 0.5,
      update: (k) => {
        ball.scale.setScalar(2 + k * radius);
        ball.material.opacity = 1 - k;
        ball.material.color.setHSL(0.1 - k * 0.1, 1, 0.6 - k * 0.3);
      },
    });
  }
}
