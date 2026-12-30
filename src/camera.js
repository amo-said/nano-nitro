import * as THREE from 'three';

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * High-angle chase camera: sits behind and above the action, turns smoothly
 * with the direction of the track (not the car) so it stays calm while drifting.
 * Zooms out a little to keep a spread-out pack on screen.
 */
export class ChaseCamera {
  constructor(camera) {
    this.cam = camera;
    this.target = new THREE.Vector3();
    this.yaw = 0;
    this.height = 90;
    this.back = 55;
    this.trail = 18; // aim this far behind the leader, so the chasing pack stays on screen
    this.zoom = 1;
    this.ready = false;
  }

  snap(x, z, yaw) {
    this.target.set(x, 0, z);
    this.yaw = yaw;
    this.zoom = 1;
    this.ready = true;
    this.apply();
  }

  update(dt, x, z, vx, vz, trackYaw, zoom = 1) {
    if (!this.ready) return this.snap(x, z, trackYaw);
    this.yaw += wrapAngle(trackYaw - this.yaw) * Math.min(1, 1.8 * dt);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const tx = x + vx * 0.08 - fx * this.trail;
    const tz = z + vz * 0.08 - fz * this.trail;
    const k = Math.min(1, 5 * dt);
    this.target.x += (tx - this.target.x) * k;
    this.target.z += (tz - this.target.z) * k;
    const wanted = zoom * (1 + Math.hypot(vx, vz) * 0.003);
    this.zoom += (wanted - this.zoom) * Math.min(1, 2 * dt);
    this.apply();
  }

  /** Slow orbit over the whole table (lobby / results background). */
  orbit(t, cx, cz, radius) {
    this.ready = false;
    this.cam.position.set(cx + Math.sin(t * 0.08) * radius, radius * 0.75, cz + Math.cos(t * 0.08) * radius);
    this.cam.lookAt(cx, 0, cz);
  }

  apply() {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    this.cam.position.set(
      this.target.x - fx * this.back * this.zoom,
      this.height * this.zoom,
      this.target.z - fz * this.back * this.zoom,
    );
    this.cam.lookAt(this.target);
  }
}
