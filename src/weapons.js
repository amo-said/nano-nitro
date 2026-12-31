import * as THREE from 'three';
import { zapVisual } from './effects.js';

// Weapons you can find in the "?" boxes. ammo = uses per pickup, weight = how often it appears.
export const WEAPONS = {
  missile: { icon: '🚀', name: 'Missile', ammo: 1, weight: 3 },
  gun: { icon: '🔫', name: 'Machine gun', ammo: 5, weight: 3 },
  mines: { icon: '💣', name: 'Mines', ammo: 3, weight: 3 },
  oil: { icon: '🛢️', name: 'Oil slick', ammo: 2, weight: 2 },
  hammer: { icon: '🔨', name: 'Hammer', ammo: 3, weight: 2 },
  shield: { icon: '🛡️', name: 'Shield', ammo: 1, weight: 2 },
  boost: { icon: '🔥', name: 'Turbo', ammo: 2, weight: 3 },
  taser: { icon: '⚡', name: 'Taser', ammo: 2, weight: 2 },
  repair: { icon: '🔧', name: 'Repair kit', ammo: 1, weight: 2 },
};

export const PICKUP_SPOTS = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85]; // fractions of the lap
const PICKUP_RESPAWN = 6;
const MAX_HAZARDS = 18;

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const boxTexture = () => canvasTexture(128, 128, (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#ffd166'); grad.addColorStop(1, '#f77f00');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = '#fff'; g.font = 'bold 92px Segoe UI, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('?', w / 2, h / 2 + 4);
});

/**
 * Pickups, projectiles (missiles, bullets), hazards on the road (mines, oil)
 * and short visual effects. Damage is applied through `hooks.hurt`.
 */
export class Arsenal {
  constructor({ scene, track, world, sound, hooks }) {
    this.scene = scene;
    this.track = track;
    this.world = world;
    this.sound = sound;
    this.hooks = hooks; // { hurt(p, dmg, fx), weaponChanged(p) }
    this.pickups = [];
    this.projectiles = [];
    this.hazards = [];
    this.effects = [];
    this.time = 0;

    const boxGeo = new THREE.BoxGeometry(4.5, 4.5, 4.5);
    const boxMat = new THREE.MeshStandardMaterial({ map: boxTexture(), roughness: 0.4, emissive: 0x442200, emissiveIntensity: 0.4 });
    for (const f of PICKUP_SPOTS) {
      const idx = Math.round(f * track.N);
      for (const side of [-8, 0, 8]) {
        const p = track.pointAt(idx, side);
        const y = track.elevAt(idx); // boxes on a bridge sit on the bridge
        const mesh = new THREE.Mesh(boxGeo, boxMat);
        mesh.castShadow = true;
        mesh.position.set(p.x, y + 3.5, p.z);
        scene.add(mesh);
        this.pickups.push({ x: p.x, y, z: p.z, mesh, respawnT: 0, phase: Math.random() * 6 });
      }
    }

    // Shared geometries / materials
    this.geo = {
      missile: new THREE.CylinderGeometry(0.55, 0.55, 3.6, 8),
      nose: new THREE.ConeGeometry(0.55, 1.4, 8),
      bullet: new THREE.BoxGeometry(0.35, 0.35, 1.6),
      mine: new THREE.SphereGeometry(2, 14, 10),
      light: new THREE.SphereGeometry(0.5, 8, 6),
      oil: new THREE.CircleGeometry(1, 24),
      puff: new THREE.SphereGeometry(1, 8, 6),
      ring: new THREE.RingGeometry(0.8, 1, 32),
    };
    this.mat = {
      missile: new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.6, roughness: 0.3 }),
      nose: new THREE.MeshStandardMaterial({ color: 0xd62828 }),
      bullet: new THREE.MeshBasicMaterial({ color: 0xffe066 }),
      mine: new THREE.MeshStandardMaterial({ color: 0x2b2d42, metalness: 0.5, roughness: 0.4 }),
      oil: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.9 }),
    };
  }

  /** Remove everything this arsenal put in the scene (when the track changes). */
  dispose() {
    this.reset();
    for (const b of this.pickups) this.scene.remove(b.mesh);
    this.pickups.length = 0;
  }

  reset() {
    for (const list of [this.projectiles, this.hazards, this.effects]) {
      for (const o of list) this.scene.remove(o.mesh);
      list.length = 0;
    }
    for (const b of this.pickups) { b.respawnT = 0; b.mesh.visible = true; }
  }

  // ---------- pickups ----------
  give(p) {
    const hurt = p.car.health < 100;
    const pool = Object.entries(WEAPONS).filter(([k]) => k !== 'repair' || hurt);
    let total = pool.reduce((s, [, w]) => s + w.weight, 0);
    let r = Math.random() * total;
    let type = pool[0][0];
    for (const [k, w] of pool) { r -= w.weight; if (r <= 0) { type = k; break; } }
    p.weapon = { type, ammo: WEAPONS[type].ammo };
    this.sound.play('pickup');
    this.hooks.picked?.(p, type);
    this.hooks.weaponChanged(p);
  }

  // ---------- firing ----------
  fire(p) {
    const w = p.weapon;
    const car = p.car;
    // Returns true when fired, false with no weapon, null when the car can't fire right now (spinning, falling).
    if (!w) { this.sound.play('empty'); return false; }
    if (car.dead || car.falling || car.spinT > 0) return null;
    const fx = Math.sin(car.h), fz = Math.cos(car.h);
    switch (w.type) {
      case 'missile': {
        const speed = Math.max(0, car.vF) + 115;
        this.addProjectile('missile', p, car.x + fx * 6, car.z + fz * 6, fx * speed, fz * speed, 2.6);
        this.sound.play('missile');
        break;
      }
      case 'gun':
        p.burst = 3; p.burstT = 0;
        break;
      case 'mines':
        this.addHazard('mine', p, car.x - fx * 6.5, car.z - fz * 6.5);
        this.sound.play('drop');
        break;
      case 'oil':
        this.addHazard('oil', p, car.x - fx * 8, car.z - fz * 8);
        this.sound.play('splat');
        break;
      case 'hammer':
        this.swingHammer(p);
        break;
      case 'shield':
        car.shieldT = 6;
        this.sound.play('shield');
        break;
      case 'taser':
        this.zap(p);
        break;
      case 'boost':
        car.boostT = 2.2;
        this.sound.play('boost');
        break;
      case 'repair':
        car.health = Math.min(100, car.health + 50);
        this.sound.play('repair');
        this.hooks.healthChanged(p);
        break;
    }
    w.ammo--;
    if (w.ammo <= 0) p.weapon = null;
    this.hooks.weaponChanged(p);
    return true;
  }

  addProjectile(type, owner, x, z, vx, vz, life) {
    let mesh;
    if (type === 'missile') {
      mesh = new THREE.Group();
      const body = new THREE.Mesh(this.geo.missile, this.mat.missile);
      body.rotation.x = Math.PI / 2;
      const nose = new THREE.Mesh(this.geo.nose, this.mat.nose);
      nose.rotation.x = Math.PI / 2;
      nose.position.z = 2.5;
      mesh.add(body, nose);
      mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    } else {
      mesh = new THREE.Mesh(this.geo.bullet, this.mat.bullet);
    }
    const y = owner.car.y;
    mesh.position.set(x, y + 1.8, z);
    this.scene.add(mesh);
    this.projectiles.push({ type, owner, x, y, z, vx, vz, life, age: 0, mesh, puffT: 0 });
  }

  addHazard(type, owner, x, z) {
    const y = owner.car.ground || 0;
    let mesh;
    if (type === 'mine') {
      mesh = new THREE.Group();
      const m = new THREE.Mesh(this.geo.mine, this.mat.mine);
      m.scale.y = 0.45;
      m.castShadow = true;
      const light = new THREE.Mesh(this.geo.light, new THREE.MeshBasicMaterial({ color: 0xff2222 }));
      light.position.y = 1;
      mesh.add(m, light);
      mesh.userData.light = light;
      mesh.position.set(x, y + 0.4, z);
    } else {
      mesh = new THREE.Mesh(this.geo.oil, this.mat.oil);
      mesh.rotation.x = -Math.PI / 2;
      mesh.scale.setScalar(0.1);
      mesh.position.set(x, y + 0.15, z);
    }
    this.scene.add(mesh);
    this.hazards.push({ type, owner, x, y, z, mesh, age: 0, r: type === 'mine' ? 4.5 : 7.5, life: type === 'mine' ? 40 : 14 });
    while (this.hazards.length > MAX_HAZARDS) this.removeHazard(this.hazards[0]);
  }

  removeHazard(h) {
    this.scene.remove(h.mesh);
    this.hazards.splice(this.hazards.indexOf(h), 1);
  }

  swingHammer(p) {
    const car = p.car;
    const fx = Math.sin(car.h), fz = Math.cos(car.h);
    // Visual: a big mallet slamming down in front of the car
    const g = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 9), new THREE.MeshStandardMaterial({ color: 0x8d5524 }));
    handle.position.z = 4.5;
    const head = new THREE.Mesh(new THREE.BoxGeometry(5, 3.2, 3.2), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.3 }));
    head.position.z = 9;
    g.add(handle, head);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.position.set(car.x, car.y + 4, car.z);
    g.rotation.order = 'YXZ';
    g.rotation.y = car.h;
    this.scene.add(g);
    this.effects.push({
      mesh: g, t: 0, dur: 0.35,
      update: (e, k) => {
        g.position.set(p.car.x, p.car.y + 4, p.car.z);
        g.rotation.y = p.car.h;
        g.rotation.x = -1.3 + Math.min(1, k * 2.2) * 1.55;
      },
    });
    this.sound.play('swing');
    let hit = false;
    for (const q of this.hooks.players()) {
      if (q === p || q.car.dead || q.car.falling) continue;
      const dx = q.car.x - car.x, dz = q.car.z - car.z;
      const d = Math.hypot(dx, dz);
      if (d > 12 || (dx * fx + dz * fz) / (d || 1) < 0.25) continue;
      this.hooks.hurt(q, 25, { kx: fx * 60 + (dx / d) * 15, kz: fz * 60 + (dz / d) * 15, spin: 0.9, hop: 30, by: p });
      hit = true;
    }
    if (hit) setTimeout(() => this.sound.play('hammer'), 90);
  }

  /** Taser: shocks every car close by — a little damage, a short spin and most of their speed gone. */
  zap(p) {
    const car = p.car;
    const R = 34;
    const hit = [];
    for (const q of this.hooks.players()) {
      if (q === p || q.car.dead || q.car.falling) continue;
      if (Math.hypot(q.car.x - car.x, q.car.z - car.z) > R) continue;
      hit.push([q.car.x, q.car.z]);
      this.hooks.hurt(q, 14, { kx: -q.car.vx * 0.7, kz: -q.car.vz * 0.7, spin: 0.6, by: p });
    }
    this.sound.play('zap');
    for (const v of zapVisual(car.x, car.z, R, hit)) {
      this.scene.add(v.mesh);
      this.effects.push({ mesh: v.mesh, t: 0, dur: v.dur, update: (e, k) => v.update(k) });
    }
    this.hooks.fx?.({ k: 'zap', x: Math.round(car.x), z: Math.round(car.z), r: R, v: hit.map(([x, z]) => [Math.round(x), Math.round(z)]) });
  }

  explode(x, z, radius, damage, by, exclude = null) {
    this.sound.play('explosion');
    this.flashEffect(x, z, radius);
    for (const q of this.hooks.players()) {
      if (q === exclude || q.car.dead || q.car.falling) continue;
      const dx = q.car.x - x, dz = q.car.z - z;
      const d = Math.hypot(dx, dz);
      if (d > radius) continue;
      const k = 1 - (d / radius) * 0.6;
      const nx = dx / (d || 1), nz = dz / (d || 1);
      this.hooks.hurt(q, Math.round(damage * k), { kx: nx * 55 * k, kz: nz * 55 * k, spin: 1.1, hop: 45 * k, by });
    }
  }

  // ---------- effects ----------
  flashEffect(x, z, radius) {
    const ball = new THREE.Mesh(this.geo.puff, new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 1 }));
    ball.position.set(x, 2, z);
    this.scene.add(ball);
    this.effects.push({
      mesh: ball, t: 0, dur: 0.5,
      update: (e, k) => {
        ball.scale.setScalar(2 + k * radius);
        ball.material.opacity = 1 - k;
        ball.material.color.setHSL(0.1 - k * 0.1, 1, 0.6 - k * 0.3);
      },
    });
    const ring = new THREE.Mesh(this.geo.ring, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.3, z);
    this.scene.add(ring);
    this.effects.push({
      mesh: ring, t: 0, dur: 0.4,
      update: (e, k) => { ring.scale.setScalar(2 + k * radius * 1.6); ring.material.opacity = 0.8 * (1 - k); },
    });
    for (let i = 0; i < 6; i++) this.puff(x + (Math.random() - 0.5) * 6, z + (Math.random() - 0.5) * 6, 0x555555, 1.2, 3);
  }

  puff(x, z, color = 0xdddddd, dur = 0.6, size = 1.5) {
    const m = new THREE.Mesh(this.geo.puff, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false }));
    m.position.set(x, 2, z);
    this.scene.add(m);
    this.effects.push({
      mesh: m, t: 0, dur,
      update: (e, k) => { m.scale.setScalar(size * (0.5 + k)); m.material.opacity = 0.7 * (1 - k); m.position.y = 2 + k * 4; },
    });
  }

  spark(x, z) {
    this.puff(x, z, 0xffe066, 0.18, 1.2);
  }

  // ---------- per-frame update ----------
  update(dt, active) {
    this.time += dt;
    const players = this.hooks.players();
    const table = this.world.table;

    // Pickup boxes: spin, respawn, collect
    for (const b of this.pickups) {
      if (b.respawnT > 0) {
        b.respawnT -= dt;
        if (b.respawnT <= 0) b.mesh.visible = true;
        continue;
      }
      b.mesh.rotation.y += dt * 1.8;
      b.mesh.rotation.x = 0.4;
      b.mesh.position.y = b.y + 3.5 + Math.sin(this.time * 3 + b.phase) * 0.8;
      if (!active) continue;
      for (const p of players) {
        if (p.weapon || p.r.finished || p.car.dead || p.car.falling || p.car.ghostT > 0) continue;
        if (Math.hypot(p.car.x - b.x, p.car.z - b.z) < 5.5 && Math.abs(p.car.y - b.y) < 6) {
          b.mesh.visible = false;
          b.respawnT = PICKUP_RESPAWN;
          this.give(p);
          break;
        }
      }
    }

    // Machine-gun bursts
    for (const p of players) {
      if (!p.burst) continue;
      p.burstT -= dt;
      if (p.burstT > 0) continue;
      const car = p.car;
      if (car.dead || car.falling) { p.burst = 0; continue; }
      const spread = (Math.random() - 0.5) * 0.08;
      const h = car.h + spread;
      const fx = Math.sin(h), fz = Math.cos(h);
      const speed = Math.max(0, car.vF) + 170;
      this.addProjectile('bullet', p, car.x + fx * 5, car.z + fz * 5, fx * speed, fz * speed, 0.6);
      this.sound.play('gun');
      p.burst--;
      p.burstT = 0.08;
    }

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.age += dt;
      pr.life -= dt;
      if (pr.type === 'missile') this.homeIn(pr, players, dt);
      pr.x += pr.vx * dt;
      pr.z += pr.vz * dt;
      pr.mesh.position.set(pr.x, pr.y + 1.8, pr.z);
      pr.mesh.rotation.y = Math.atan2(pr.vx, pr.vz);
      if (pr.type === 'missile') {
        pr.puffT -= dt;
        if (pr.puffT <= 0) { pr.puffT = 0.03; this.puff(pr.x - pr.vx * 0.02, pr.z - pr.vz * 0.02, 0xeeeeee, 0.5, 1.1); }
      }

      let done = pr.life <= 0 || Math.abs(pr.x - table.cx) > table.hw + 20 || Math.abs(pr.z - table.cz) > table.hd + 20;
      let hitProp = false;
      if (!done) {
        for (const c of this.world.colliders) {
          if (c.maxY != null && pr.y > c.maxY) continue;
          if (Math.hypot(pr.x - c.x, pr.z - c.z) < c.r + 1) { hitProp = true; break; }
        }
      }
      let victim = null;
      if (!done && !hitProp) {
        for (const q of players) {
          if ((q === pr.owner && pr.age < 0.5) || q.car.dead || q.car.falling || q.car.ghostT > 0) continue;
          if (Math.hypot(pr.x - q.car.x, pr.z - q.car.z) < 4 && Math.abs(pr.y - q.car.y) < 6) { victim = q; break; }
        }
      }
      if (pr.type === 'missile' && (victim || hitProp || pr.life <= 0)) {
        this.explode(pr.x, pr.z, 11, 35, pr.owner);
        done = true;
      } else if (pr.type === 'bullet' && victim) {
        const len = Math.hypot(pr.vx, pr.vz) || 1;
        this.hooks.hurt(victim, 5, { kx: (pr.vx / len) * 7, kz: (pr.vz / len) * 7, by: pr.owner, small: true });
        this.spark(pr.x, pr.z);
        this.sound.play('ping');
        done = true;
      } else if (hitProp) {
        this.spark(pr.x, pr.z);
        done = true;
      }
      if (done) {
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Hazards
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      hz.age += dt;
      if (hz.type === 'oil') hz.mesh.scale.setScalar(Math.min(hz.r, 1 + hz.age * 30));
      if (hz.type === 'mine') hz.mesh.userData.light.visible = Math.floor(this.time * (hz.age < 0.7 ? 2 : 6)) % 2 === 0;
      if (hz.age > hz.life) { this.removeHazard(hz); continue; }
      if (!active) continue;
      for (const q of players) {
        const car = q.car;
        if (car.dead || car.falling || car.airborne || q.r.finished) continue;
        if (Math.hypot(car.x - hz.x, car.z - hz.z) > hz.r || Math.abs(car.y - hz.y) > 4) continue;
        if (hz.type === 'mine') {
          if (hz.age < 0.7 || (q === hz.owner && hz.age < 2)) continue;
          this.removeHazard(hz);
          this.explode(hz.x, hz.z, 9, 30, hz.owner);
          break;
        } else if (car.oilT <= 0 && !(q === hz.owner && hz.age < 1.5)) {
          car.oilT = 1.5;
          if (car.shieldT <= 0) { car.spinOut(1.0); this.sound.play('squeal'); }
        }
      }
    }

    // Effects
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.t += dt;
      const k = Math.min(1, e.t / e.dur);
      e.update(e, k);
      if (k >= 1) {
        this.scene.remove(e.mesh);
        this.effects.splice(i, 1);
      }
    }
  }

  homeIn(pr, players, dt) {
    const speed = Math.hypot(pr.vx, pr.vz);
    const fx = pr.vx / speed, fz = pr.vz / speed;
    let best = null, bestD = 160;
    for (const q of players) {
      if (q === pr.owner || q.car.dead || q.car.falling || q.r.finished) continue;
      const dx = q.car.x - pr.x, dz = q.car.z - pr.z;
      const d = Math.hypot(dx, dz);
      if (d < bestD && (dx * fx + dz * fz) / d > 0.55) { best = q; bestD = d; }
    }
    if (!best) return;
    const want = Math.atan2(best.car.x - pr.x, best.car.z - pr.z);
    let cur = Math.atan2(pr.vx, pr.vz);
    let diff = want - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    cur += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
    pr.vx = Math.sin(cur) * speed;
    pr.vz = Math.cos(cur) * speed;
  }
}
