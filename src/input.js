// Keyboard + gamepad input for a single local player.
export class Input {
  constructor() {
    this.keys = new Set();
    this.justPressed = new Set();
    this.padPrev = [];
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.justPressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }

  clear() { this.justPressed.clear(); }

  /** True once per key press. */
  pressed(code) {
    const p = this.justPressed.has(code);
    this.justPressed.delete(code);
    return p;
  }

  read() {
    const k = this.keys;
    let steer = 0, throttle = 0, handbrake = false;
    if (k.has('ArrowLeft') || k.has('KeyA')) steer -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) steer += 1;
    if (k.has('ArrowUp') || k.has('KeyW')) throttle += 1;
    if (k.has('ArrowDown') || k.has('KeyS')) throttle -= 1;
    if (k.has('Space')) handbrake = true;
    let fire = k.has('KeyF') || k.has('KeyE') || k.has('ShiftLeft') || k.has('ShiftRight');

    // Standard-mapping gamepad: left stick / d-pad steer, RT or A accelerate, LT or X brake, B drift.
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      const b = (i) => gp.buttons[i] || { pressed: false, value: 0 };
      const ax = gp.axes[0] || 0;
      if (Math.abs(ax) > 0.15) steer = ax;
      if (b(14).pressed) steer = -1;
      if (b(15).pressed) steer = 1;
      const gas = Math.max(b(7).value, b(0).pressed ? 1 : 0);
      const brake = Math.max(b(6).value, b(2).pressed ? 1 : 0);
      if (gas > 0.05 || brake > 0.05) throttle = gas - brake;
      if (b(1).pressed) handbrake = true;
      if (b(5).pressed || b(4).pressed) fire = true;
      // Map Start → Enter and Y → R (reset) as one-shot presses
      const prev = this.padPrev[gp.index] || [];
      if (b(9).pressed && !prev[9]) this.justPressed.add('Enter');
      if (b(3).pressed && !prev[3]) this.justPressed.add('KeyR');
      if (b(0).pressed && !prev[0]) this.justPressed.add('PadA');
      if (b(8).pressed && !prev[8]) this.justPressed.add('Escape');
      this.padPrev[gp.index] = gp.buttons.map((x) => x.pressed);
    }
    return { steer: Math.max(-1, Math.min(1, steer)), throttle, handbrake, fire };
  }
}
