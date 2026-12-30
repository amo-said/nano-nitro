// Visual effects shared by the game host and phones that show the race.
import * as THREE from 'three';

/**
 * Taser zap: an electric ring around the attacker and crackling bolts to every car it hit.
 * Returns effects as { mesh, dur, update(k) } (k goes 0 → 1); the caller adds the meshes.
 */
export function zapVisual(x, z, radius, victims) {
  const out = [];
  const blue = 0x7dd3fc;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40),
    new THREE.MeshBasicMaterial({ color: blue, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.6, z);
  out.push({ mesh: ring, dur: 0.45, update: (k) => { ring.scale.setScalar(4 + k * radius); ring.material.opacity = 0.9 * (1 - k); } });

  const glow = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, depthWrite: false }));
  glow.position.set(x, 3, z);
  out.push({ mesh: glow, dur: 0.3, update: (k) => { glow.scale.setScalar(4 + k * 6); glow.material.opacity = 1 - k; } });

  for (const [vx, vz] of victims) {
    const bolt = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, depthWrite: false });
    // Jagged line from the attacker to the victim, made of thin boxes so it shows on a TV.
    const pts = [];
    const steps = 7;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const j = i === 0 || i === steps ? 0 : 3.5;
      pts.push(new THREE.Vector3(x + (vx - x) * f + (Math.random() - 0.5) * j, 3 + Math.random() * 2, z + (vz - z) * f + (Math.random() - 0.5) * j));
    }
    for (let i = 0; i < steps; i++) {
      const a = pts[i], b = pts[i + 1];
      const len = a.distanceTo(b);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, len), mat);
      seg.position.copy(a).add(b).multiplyScalar(0.5);
      seg.lookAt(b);
      bolt.add(seg);
    }
    const spark = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mat);
    spark.position.set(vx, 3, vz);
    bolt.add(spark);
    out.push({
      mesh: bolt, dur: 0.5,
      update: (k) => {
        bolt.visible = k < 0.15 || Math.random() > 0.35; // crackle
        mat.opacity = 1 - k * 0.8;
        spark.scale.setScalar(2 + Math.sin(k * 40) * 1.2);
      },
    });
  }
  return out;
}

/** "You got: 🚀 Missile" bubbles that float above a car for a moment after a pickup. */
export class Popups {
  constructor(scene) {
    this.scene = scene;
    this.items = new Map(); // key -> { sprite, t }
  }

  show(key, icon, name, css) {
    this.hide(key);
    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const g = c.getContext('2d');
    g.font = 'bold 64px Segoe UI, Apple Color Emoji, Noto Color Emoji, sans-serif';
    const text = `${icon} ${name}`;
    const w = Math.min(500, g.measureText(text).width + 60);
    g.fillStyle = 'rgba(15,18,25,0.85)';
    g.beginPath(); g.roundRect((512 - w) / 2, 20, w, 110, 55); g.fill();
    g.lineWidth = 8; g.strokeStyle = css; g.stroke();
    g.fillStyle = '#ffd166';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 78, 460);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sprite.renderOrder = 11;
    sprite.scale.set(30, 9.4, 1);
    this.scene.add(sprite);
    this.items.set(key, { sprite, t: 0 });
  }

  hide(key) {
    const it = this.items.get(key);
    if (!it) return;
    this.scene.remove(it.sprite);
    it.sprite.material.map.dispose();
    it.sprite.material.dispose();
    this.items.delete(key);
  }

  /** where(key) → {x, y, z} of the car, or null if it's gone. */
  update(dt, where) {
    for (const [key, it] of this.items) {
      it.t += dt;
      const pos = where(key);
      if (!pos || it.t > 2) { this.hide(key); continue; }
      const rise = Math.min(1, it.t / 0.25);
      it.sprite.position.set(pos.x, pos.y + 16 + rise * 6, pos.z);
      it.sprite.scale.set(30 * (0.6 + rise * 0.4), 9.4 * (0.6 + rise * 0.4), 1);
      it.sprite.material.opacity = it.t > 1.5 ? 1 - (it.t - 1.5) / 0.5 : 1;
    }
  }

  clear() { for (const key of [...this.items.keys()]) this.hide(key); }
}
