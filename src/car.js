import * as THREE from 'three';

// Arcade handling. Units: cm and seconds (the car is ~7 cm long).
export const CAR = {
  maxSpeed: 72,
  offRoadMax: 38,
  accel: 62,
  brake: 130,
  reverseMax: 24,
  coast: 14,
  steerRate: 2.8,
  gripRoad: 9,
  gripOffRoad: 5,
  gripDrift: 2.0,
  radius: 3.4,
  restitution: 0.45,
  gravity: 220,
};

export class Car {
  constructor(color = 0xe63946) {
    this.group = new THREE.Group();
    this.buildMesh(color);
    this.reset(0, 0, 0);
  }

  buildMesh(color) {
    const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.4, metalness: 0.2 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.1, metalness: 0.6 });
    const tyre = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 });
    const rim = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.8, roughness: 0.3 });
    const light = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffe680, emissiveIntensity: 0.8 });
    const tail = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xaa0000, emissiveIntensity: 0.6 });

    this.body = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.3, 7), paint);
    chassis.position.y = 1.35;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.8, 1.6), paint);
    nose.position.set(0, 1.0, 3.9);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.2, 3.0), glass);
    cabin.position.set(0, 2.55, -0.5);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.25, 2.6), paint);
    roof.position.set(0, 3.25, -0.6);
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.25, 0.9), dark);
    spoiler.position.set(0, 2.9, -3.2);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.9, 0.4), dark);
      post.position.set(s * 1.4, 2.4, -3.2);
      this.body.add(post);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 0.2), light);
      hl.position.set(s * 1.2, 1.35, 3.55);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.2), tail);
      tl.position.set(s * 1.2, 1.45, -3.55);
      this.body.add(hl, tl);
    }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 7.02), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    stripe.position.y = 2.03;
    this.body.add(chassis, nose, cabin, roof, spoiler, stripe);

    this.wheels = [];
    this.frontPivots = [];
    const wheelGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.8, 14);
    const rimGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.82, 8);
    for (const [x, z, front] of [[-1.9, 2.3, true], [1.9, 2.3, true], [-1.9, -2.3, false], [1.9, -2.3, false]]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.95, z);
      const spin = new THREE.Group();
      const w = new THREE.Mesh(wheelGeo, tyre);
      w.rotation.z = Math.PI / 2;
      const r = new THREE.Mesh(rimGeo, rim);
      r.rotation.z = Math.PI / 2;
      spin.add(w, r);
      pivot.add(spin);
      this.group.add(pivot);
      this.wheels.push(spin);
      if (front) this.frontPivots.push(pivot);
    }
    this.group.add(this.body);
    this.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }

  reset(x, z, heading) {
    this.x = x; this.z = z; this.y = 0;
    this.vx = 0; this.vz = 0; this.vy = 0;
    this.h = heading;
    this.steer = 0;
    this.yawRate = 0;
    this.vF = 0; this.vS = 0;
    this.falling = false;
    this.fallT = 0;
    this.tumble = 0;
    this.ghostT = 1.2; // brief blink after (re)spawning
  }

  get speed() { return Math.hypot(this.vx, this.vz); }

  /** One physics step. ctl = { throttle -1..1, steer -1..1 (+ = right), handbrake } */
  step(dt, ctl, onRoad) {
    this.ghostT = Math.max(0, this.ghostT - dt);
    if (this.falling) {
      this.fallT += dt;
      this.vy -= CAR.gravity * dt;
      this.y += this.vy * dt;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      this.tumble += dt * 4;
      return;
    }

    const sh = Math.sin(this.h), ch = Math.cos(this.h);
    let vF = this.vx * sh + this.vz * ch;
    let vS = this.vx * ch - this.vz * sh;

    this.steer += (ctl.steer - this.steer) * Math.min(1, 12 * dt);

    const max = onRoad ? CAR.maxSpeed : CAR.offRoadMax;
    const t = ctl.throttle;
    if (t > 0) {
      if (vF < -1) vF += CAR.brake * t * dt;
      else vF += CAR.accel * t * dt * (1 - 0.55 * Math.max(0, vF) / CAR.maxSpeed);
    } else if (t < 0) {
      if (vF > 1) vF += CAR.brake * t * dt;
      else vF = Math.max(-CAR.reverseMax, vF + CAR.accel * 0.6 * t * dt);
    } else {
      const c = CAR.coast * dt;
      vF = Math.abs(vF) <= c ? 0 : vF - Math.sign(vF) * c;
    }
    if (vF > max) vF -= (vF - max) * Math.min(1, 2.5 * dt);
    if (ctl.handbrake) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 18 * dt);

    const grip = ctl.handbrake ? CAR.gripDrift : onRoad ? CAR.gripRoad : CAR.gripOffRoad;
    vS *= Math.exp(-grip * dt);

    const sp = Math.abs(vF);
    const steerFactor = Math.min(1, sp / 10) * (1 - 0.3 * Math.min(1, sp / CAR.maxSpeed));
    const dir = vF < -0.5 ? -1 : 1;
    this.yawRate = -this.steer * CAR.steerRate * steerFactor * dir * (ctl.handbrake ? 1.35 : 1);
    this.h += this.yawRate * dt;

    this.vx = vF * sh + vS * ch;
    this.vz = vF * ch - vS * sh;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.vF = vF;
    this.vS = vS;
  }

  /** Push the car out of round obstacles and bounce. Returns impact speed (0 if none). */
  collide(colliders) {
    if (this.falling) return 0;
    let impact = 0;
    for (const c of colliders) {
      const dx = this.x - c.x, dz = this.z - c.z;
      const min = c.r + CAR.radius;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.001;
      const nx = dx / d, nz = dz / d;
      this.x = c.x + nx * min;
      this.z = c.z + nz * min;
      const vn = this.vx * nx + this.vz * nz;
      if (vn < 0) {
        this.vx -= (1 + CAR.restitution) * vn * nx;
        this.vz -= (1 + CAR.restitution) * vn * nz;
        this.vx *= 0.85; this.vz *= 0.85;
        impact = Math.max(impact, -vn);
      }
    }
    return impact;
  }

  /** Bump two cars apart (equal mass). Returns impact speed (0 if they don't touch). */
  static bump(a, b) {
    if (a.falling || b.falling || a.ghostT > 0 || b.ghostT > 0) return 0;
    const dx = a.x - b.x, dz = a.z - b.z;
    const min = CAR.radius * 2;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) return 0;
    const d = Math.sqrt(d2) || 0.001;
    const nx = dx / d, nz = dz / d;
    const push = (min - d) / 2;
    a.x += nx * push; a.z += nz * push;
    b.x -= nx * push; b.z -= nz * push;
    const vrel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    if (vrel >= 0) return 0;
    const j = (-(1 + 0.6) * vrel) / 2;
    a.vx += j * nx; a.vz += j * nz;
    b.vx -= j * nx; b.vz -= j * nz;
    return -vrel;
  }

  syncMesh(dt) {
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.h;
    for (const p of this.frontPivots) p.rotation.y = -this.steer * 0.45;
    for (const w of this.wheels) w.rotation.x += (this.vF * dt) / 0.95;
    // Lean into corners and squat when accelerating
    const roll = THREE.MathUtils.clamp(this.yawRate * this.vF * 0.0025, -0.12, 0.12);
    this.body.rotation.z += (roll - this.body.rotation.z) * Math.min(1, 10 * dt);
    if (this.falling) {
      this.group.rotation.x = this.tumble;
      this.group.rotation.z = this.tumble * 0.6;
    } else {
      this.group.rotation.x = 0;
      this.group.rotation.z = 0;
    }
    this.group.visible = this.ghostT <= 0 || Math.floor(this.ghostT * 12) % 2 === 0;
  }
}
