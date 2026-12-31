/**
 * On-screen buttons for playing on the device that hosts the game (a phone or tablet).
 * Same layout as the phone controller with combo buttons: the top half of ◀ ▶ also drifts,
 * the top third of GAS also fires. The middle of the screen stays free to watch the race.
 */
export class TouchPad {
  constructor(root) {
    this.root = root;
    root.innerHTML = `
      <div class="tp-btn tp-left" data-k="left"><div class="tp-zone" data-zk="drift">DRIFT</div>◀</div>
      <div class="tp-btn tp-right" data-k="right"><div class="tp-zone" data-zk="drift">DRIFT</div>▶</div>
      <div class="tp-btn tp-fire" data-k="fire"><span class="tp-icon">FIRE</span></div>
      <div class="tp-btn tp-brake" data-k="brake">BRAKE</div>
      <div class="tp-btn tp-gas" data-k="gas"><div class="tp-zone tp-firezone" data-zk="fire">+ FIRE</div>GAS</div>
      <button class="tp-menu" aria-label="Back to the lobby">⏸</button>`;
    this.state = { left: false, right: false, gas: false, brake: false, drift: false, fire: false };
    this.pointers = new Map();
    this.buttons = [...root.querySelectorAll('.tp-btn')];
    this.zones = [...root.querySelectorAll('.tp-zone')];
    this.icon = root.querySelector('.tp-icon');
    this.onMenu = null;
    root.querySelector('.tp-menu').addEventListener('click', () => this.onMenu?.());

    const at = (x, y) => {
      const el = document.elementFromPoint(x, y);
      const b = el && el.closest('.tp-btn');
      if (!b) return { keys: [], zone: null };
      const zone = b.querySelector('.tp-zone');
      if (zone && y <= zone.getBoundingClientRect().bottom) return { keys: [b.dataset.k, zone.dataset.zk], zone };
      return { keys: [b.dataset.k], zone: null };
    };
    const update = () => {
      const held = new Set(), lit = new Set();
      for (const p of this.pointers.values()) { p.keys.forEach((k) => held.add(k)); if (p.zone) lit.add(p.zone); }
      for (const k of Object.keys(this.state)) {
        const on = held.has(k);
        if (on && !this.state[k]) navigator.vibrate?.(8);
        this.state[k] = on;
      }
      for (const b of this.buttons) b.classList.toggle('on', this.state[b.dataset.k]);
      for (const z of this.zones) z.classList.toggle('on', lit.has(z));
    };
    root.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.tp-menu')) return;
      e.preventDefault();
      this.pointers.set(e.pointerId, at(e.clientX, e.clientY));
      update();
    });
    root.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, at(e.clientX, e.clientY));
      update();
    });
    for (const ev of ['pointerup', 'pointercancel']) root.addEventListener(ev, (e) => { this.pointers.delete(e.pointerId); update(); });
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('blur', () => { this.pointers.clear(); update(); });
    this.release = () => { this.pointers.clear(); update(); };
  }

  /** Controls in the same shape as the keyboard input. */
  read() {
    const s = this.state;
    return {
      steer: (s.right ? 1 : 0) - (s.left ? 1 : 0),
      throttle: (s.gas ? 1 : 0) - (s.brake ? 1 : 0),
      handbrake: s.drift,
      fire: s.fire,
    };
  }

  /** Show the weapon you're holding on the FIRE button. */
  setWeapon(icon, ammo) {
    const text = icon ? `${icon}${ammo > 1 ? ` ×${ammo}` : ''}` : 'FIRE';
    if (this.icon.textContent !== text) this.icon.textContent = text;
    this.root.querySelector('.tp-fire').classList.toggle('empty', !icon);
  }
}
