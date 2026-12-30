import * as THREE from 'three';

/** Name tag with a health bar that floats above each car. */
export class Label {
  constructor(text, css) {
    this.text = text;
    this.css = css;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256; this.canvas.height = 128;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, depthTest: false }));
    this.sprite.scale.set(17, 8.5, 1);
    this.sprite.renderOrder = 10;
    this.health = -1;
    this.draw(100);
  }

  draw(health) {
    health = Math.round(health);
    if (health === this.health) return;
    this.health = health;
    const g = this.canvas.getContext('2d');
    g.clearRect(0, 0, 256, 128);
    g.font = 'bold 42px Segoe UI, sans-serif';
    const w = Math.min(248, g.measureText(this.text).width + 40);
    g.fillStyle = this.css;
    g.beginPath(); g.roundRect((256 - w) / 2, 4, w, 58, 29); g.fill();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.fillText(this.text, 128, 48, 220);
    // health bar
    g.fillStyle = 'rgba(0,0,0,0.6)';
    g.beginPath(); g.roundRect(58, 68, 140, 16, 8); g.fill();
    g.fillStyle = health > 50 ? '#4ade80' : health > 25 ? '#facc15' : '#ef4444';
    if (health > 0) { g.beginPath(); g.roundRect(60, 70, 136 * (health / 100), 12, 6); g.fill(); }
    // pointer
    g.fillStyle = this.css;
    g.beginPath(); g.moveTo(114, 90); g.lineTo(142, 90); g.lineTo(128, 122); g.fill();
    this.tex.needsUpdate = true;
  }
}
