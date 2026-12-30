import * as THREE from 'three';

const FLOOR_Y = -140;

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function woodTexture(base = '#b5824e', planks = true) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const y = Math.random() * h;
      g.strokeStyle = `rgba(${90 + Math.random() * 40},${50 + Math.random() * 25},20,${0.08 + Math.random() * 0.15})`;
      g.lineWidth = 1 + Math.random() * 3;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 3);
      g.stroke();
    }
    if (planks) {
      g.fillStyle = 'rgba(60,30,10,0.55)';
      for (let y = 0; y < h; y += 128) g.fillRect(0, y, w, 3);
    }
  });
}

function speckleTexture(base, dots, n = 3000, size = 3) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      g.fillStyle = dots[Math.floor(Math.random() * dots.length)];
      g.fillRect(Math.random() * w, Math.random() * h, size * Math.random() + 1, size * Math.random() + 1);
    }
  });
}

function workbenchTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#9c7a52'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      const y = Math.random() * h;
      g.strokeStyle = `rgba(70,45,20,${0.06 + Math.random() * 0.12})`;
      g.lineWidth = 1 + Math.random() * 4;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.015 + i) * 5);
      g.stroke();
    }
    // oil stains, scorch marks, pencil lines
    for (let i = 0; i < 14; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 10 + Math.random() * 40;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(30,20,10,0.35)'); gr.addColorStop(1, 'rgba(30,20,10,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(40,40,60,0.35)'; g.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) { g.beginPath(); const y = Math.random() * h; g.moveTo(Math.random() * w, y); g.lineTo(Math.random() * w, y + (Math.random() - 0.5) * 40); g.stroke(); }
  });
}

function floorTexture() {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#e8e2d6'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#7d8a99'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
  });
}

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });

function shadows(obj) {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return obj;
}

// ---------- Props: each returns { mesh, r } where r is the collision radius ----------
const PROPS = {
  cup(rand) {
    const g = new THREE.Group();
    const colors = [0xe76f51, 0x2a9d8f, 0xf4a261, 0x457b9d, 0xffffff];
    const m = std(colors[Math.floor(rand() * colors.length)]);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 3.8, 9, 20, 1, true), m);
    body.material.side = THREE.DoubleSide;
    body.position.y = 4.5;
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(3.8, 20), m);
    bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.2;
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(4.2, 20), std(0x4a2c17));
    coffee.rotation.x = -Math.PI / 2; coffee.position.y = 7.5;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.6, 8, 16), m);
    handle.position.set(5, 4.5, 0);
    g.add(body, bottom, coffee, handle);
    g.rotation.y = rand() * Math.PI * 2;
    return { mesh: g, r: 5 };
  },
  plate(rand) {
    const g = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(10, 8, 1.2, 28), std(0xf8f8f8, { roughness: 0.3 }));
    plate.position.y = 0.6;
    g.add(plate);
    if (rand() < 0.6) {
      const toast = new THREE.Mesh(new THREE.BoxGeometry(8, 1.2, 8), std(0xd4a15a));
      toast.position.y = 1.8; toast.rotation.y = rand() * 3;
      g.add(toast);
    }
    return { mesh: g, r: 9.5 };
  },
  apple() {
    const g = new THREE.Group();
    const a = new THREE.Mesh(new THREE.SphereGeometry(4, 18, 14), std(0xc1121f, { roughness: 0.35 }));
    a.scale.y = 0.9; a.position.y = 3.6;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 2), std(0x5a3e1b));
    stem.position.y = 8;
    g.add(a, stem);
    return { mesh: g, r: 4 };
  },
  cerealBox(rand) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(11, 18, 4),
      std([0xffb703, 0x8ecae6, 0xfb8500][Math.floor(rand() * 3)]));
    box.position.y = 9;
    g.add(box);
    g.rotation.y = rand() * Math.PI;
    return { mesh: g, r: 6 };
  },
  milk() {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(7, 14, 7), std(0xf1f5f9));
    box.position.y = 7;
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 5, 3, 4), std(0x1d4ed8));
    roof.position.y = 15.5; roof.rotation.y = Math.PI / 4;
    const band = new THREE.Mesh(new THREE.BoxGeometry(7.1, 3, 7.1), std(0x1d4ed8));
    band.position.y = 8;
    g.add(box, roof, band);
    return { mesh: g, r: 5 };
  },
  sugar(rand) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 2.5), std(0xffffff, { roughness: 0.9 }));
      c.position.set((rand() - 0.5) * 4, 1.25, (rand() - 0.5) * 4);
      c.rotation.y = rand() * 3;
      g.add(c);
    }
    return { mesh: g, r: 3 };
  },
};
const EDGE_PROPS = ['cup', 'cup', 'plate', 'apple', 'cerealBox', 'milk', 'sugar', 'apple'];

function bowl() {
  const g = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector2(6 + Math.sin((i / 10) * Math.PI / 2) * 14, i * 1.2));
  const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), std(0x9bd0e8, { side: THREE.DoubleSide, roughness: 0.3 }));
  const milk = new THREE.Mesh(new THREE.CircleGeometry(18.5, 32), std(0xfdfcf7));
  milk.rotation.x = -Math.PI / 2; milk.position.y = 10;
  g.add(b, milk);
  const ringMat = std(0xe9a23b);
  for (let i = 0; i < 40; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.45, 6, 12), ringMat);
    const a = Math.random() * Math.PI * 2, d = Math.random() * 15;
    r.position.set(Math.cos(a) * d, 10.3, Math.sin(a) * d);
    r.rotation.x = Math.PI / 2;
    g.add(r);
  }
  return { mesh: g, r: 20 };
}

function toaster() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(30, 18, 16), std(0xc0c4cc, { metalness: 0.7, roughness: 0.25 }));
  body.position.y = 9;
  g.add(body);
  for (const x of [-6, 6]) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 3), std(0x111111));
    slot.position.set(x, 18.1, 0);
    const toast = new THREE.Mesh(new THREE.BoxGeometry(9, 6, 1.5), std(0xd4a15a));
    toast.position.set(x, 19, 0);
    g.add(slot, toast);
  }
  g.rotation.y = 0.4;
  return { mesh: g, r: 18 };
}

function jamJar() {
  const g = new THREE.Group();
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 12, 20), std(0x9d0208, { roughness: 0.2, transparent: true, opacity: 0.85 }));
  jar.position.y = 6;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(6.3, 6.3, 2, 20), std(0xf4f1de));
  lid.position.y = 13;
  g.add(jar, lid);
  return { mesh: g, r: 6.5 };
}


// ---------- Study Desk props ----------
const DESK_PROPS = {
  eraser(rand) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(8, 3, 4.5), std([0xf9a8d4, 0x93c5fd, 0xfde68a][Math.floor(rand() * 3)], { roughness: 0.9 }));
    b.position.y = 1.5;
    const band = new THREE.Mesh(new THREE.BoxGeometry(3, 3.1, 4.6), std(0x1e3a8a));
    band.position.set(2, 1.5, 0);
    g.add(b, band);
    g.rotation.y = rand() * Math.PI;
    return { mesh: g, r: 4.5 };
  },
  pencilCup(rand) {
    const g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 10, 16), std(0x334155, { metalness: 0.5, roughness: 0.4 }));
    cup.position.y = 5;
    g.add(cup);
    const cols = [0xef4444, 0x22c55e, 0x3b82f6, 0xeab308, 0xa855f7];
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 16, 6), std(cols[i]));
      p.position.set((rand() - 0.5) * 4, 11, (rand() - 0.5) * 4);
      p.rotation.set((rand() - 0.5) * 0.4, 0, (rand() - 0.5) * 0.4);
      g.add(p);
    }
    return { mesh: g, r: 5 };
  },
  stickyNotes(rand) {
    const g = new THREE.Group();
    const c = [0xfde047, 0xf9a8d4, 0x86efac][Math.floor(rand() * 3)];
    const pad = new THREE.Mesh(new THREE.BoxGeometry(8, 2, 8), std(c, { roughness: 0.95 }));
    pad.position.y = 1;
    g.add(pad);
    g.rotation.y = rand() * Math.PI;
    return { mesh: g, r: 5.5 };
  },
  sharpener(rand) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 3), std(0x64748b, { metalness: 0.8, roughness: 0.3 }));
    b.position.y = 1.5;
    g.add(b);
    g.rotation.y = rand() * Math.PI;
    return { mesh: g, r: 3 };
  },
  glue() {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 9, 14), std(0xf8fafc));
    b.position.y = 4.5;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 3, 14), std(0x7c3aed));
    cap.position.y = 10;
    g.add(b, cap);
    return { mesh: g, r: 2.5 };
  },
  mug: (rand) => PROPS.cup(rand),
};
const DESK_EDGE = ['eraser', 'pencilCup', 'stickyNotes', 'sharpener', 'glue', 'eraser', 'mug', 'stickyNotes'];

function bookStack(rand) {
  const g = new THREE.Group();
  const cols = [0xb91c1c, 0x1d4ed8, 0x15803d, 0x7e22ce, 0xc2410c];
  let y = 0;
  for (let i = 0; i < 4; i++) {
    const w = 30 - i * 2 + rand() * 4, d = 22 - i + rand() * 3, h = 4 + rand() * 2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(cols[i % cols.length], { roughness: 0.8 }));
    const pages = new THREE.Mesh(new THREE.BoxGeometry(w - 1.5, h - 1, d + 0.2), std(0xf5f5f4));
    b.position.y = y + h / 2; pages.position.y = y + h / 2; pages.position.x = 0.9;
    b.rotation.y = pages.rotation.y = (rand() - 0.5) * 0.4;
    g.add(b, pages);
    y += h;
  }
  return { mesh: g, r: 19 };
}
function deskLamp() {
  const g = new THREE.Group();
  const metal = std(0x0f766e, { metalness: 0.5, roughness: 0.35 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(9, 10, 2.5, 24), metal);
  base.position.y = 1.25;
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 30, 8), metal);
  arm1.position.set(0, 15, 0); arm1.rotation.z = 0.35;
  const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 24, 8), metal);
  arm2.position.set(-9, 33, 0); arm2.rotation.z = -1.0;
  const shade = new THREE.Mesh(new THREE.ConeGeometry(7, 10, 20, 1, true), std(0x0f766e, { side: THREE.DoubleSide }));
  shade.position.set(-19, 36, 0); shade.rotation.z = 0.6;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(2.5, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff7d6 }));
  bulb.position.set(-21, 33, 0);
  g.add(base, arm1, arm2, shade, bulb);
  g.rotation.y = 0.8;
  return { mesh: g, r: 11 };
}
function globe() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(6, 8, 3, 20), std(0x78350f));
  base.position.y = 1.5;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 8, 8), std(0xca8a04, { metalness: 0.7 }));
  stem.position.y = 6;
  const tex = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#2563eb'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#16a34a';
    for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(Math.random() * w, 20 + Math.random() * (h - 40), 10 + Math.random() * 28, 6 + Math.random() * 18, Math.random() * 3, 0, Math.PI * 2); c.fill(); }
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(11, 28, 20), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
  ball.position.y = 21; ball.rotation.z = 0.4;
  g.add(base, stem, ball);
  return { mesh: g, r: 11 };
}
function laptop() {
  const g = new THREE.Group();
  const shell = std(0x9ca3af, { metalness: 0.7, roughness: 0.3 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(36, 2, 24), shell);
  base.position.y = 1;
  const keys = new THREE.Mesh(new THREE.BoxGeometry(30, 0.3, 12), std(0x1f2937));
  keys.position.set(0, 2.1, 2);
  const lid = new THREE.Group();
  const back = new THREE.Mesh(new THREE.BoxGeometry(36, 24, 1.2), shell);
  back.position.y = 12;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(32, 20), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  screen.position.set(0, 12, 0.7);
  lid.add(back, screen);
  lid.position.set(0, 2, -12); // hinge at the back edge
  lid.rotation.x = -0.3;        // leaning back a little
  g.add(base, keys, lid);
  g.rotation.y = -0.5;
  return { mesh: g, r: 22 };
}

// ---------- Workshop Bench props ----------
const steel = (c = 0x9ca3af) => std(c, { metalness: 0.8, roughness: 0.3 });
const WORK_PROPS = {
  nut(rand) {
    const g = new THREE.Group();
    const n = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 2.4, 6), steel());
    n.position.y = 1.2; n.rotation.y = rand() * 3;
    g.add(n);
    return { mesh: g, r: 3.4 };
  },
  bolt(rand) {
    const g = new THREE.Group();
    const head = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 2, 6), steel(0x6b7280));
    head.position.y = 1;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 9, 10), steel(0x6b7280));
    shaft.position.y = 6.5;
    g.add(head, shaft);
    g.rotation.y = rand() * 3;
    return { mesh: g, r: 2.6 };
  },
  spool(rand) {
    const g = new THREE.Group();
    const c = [0xdc2626, 0x2563eb, 0x16a34a][Math.floor(rand() * 3)];
    const core = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 6, 18), std(c, { metalness: 0.4 }));
    core.position.y = 4;
    for (const y of [0.6, 7.4]) {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 1.2, 18), std(0x111827));
      rim.position.y = y; g.add(rim);
    }
    g.add(core);
    return { mesh: g, r: 5 };
  },
  tape(rand) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(7, 7, 4), std(0xfacc15, { roughness: 0.4 }));
    b.position.y = 3.5;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 2.4), steel(0xfde047));
    blade.position.set(5.5, 0.4, 0);
    g.add(b, blade);
    g.rotation.y = rand() * Math.PI * 2;
    return { mesh: g, r: 5 };
  },
  smallCan(rand) {
    const g = new THREE.Group();
    const c = [0x0ea5e9, 0xf97316, 0x22c55e][Math.floor(rand() * 3)];
    const can = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 8, 18), steel(0xd1d5db));
    can.position.y = 4;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(4.05, 4.05, 5, 18, 1, true), std(c));
    label.position.y = 4;
    g.add(can, label);
    return { mesh: g, r: 4.5 };
  },
  block(rand) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(9, 4, 5), std(0xd6b98c, { roughness: 0.9 }));
    b.position.y = 2;
    g.add(b);
    g.rotation.y = rand() * Math.PI;
    return { mesh: g, r: 5 };
  },
};
const WORK_EDGE = ['nut', 'bolt', 'spool', 'tape', 'smallCan', 'block', 'nut', 'bolt'];

function toolbox() {
  const g = new THREE.Group();
  const red = std(0xb91c1c, { metalness: 0.4, roughness: 0.4 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(36, 16, 18), red);
  box.position.y = 8;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(37, 3, 19), std(0x991b1b, { metalness: 0.4, roughness: 0.4 }));
  lid.position.y = 17.5;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(7, 0.9, 8, 20, Math.PI), steel(0x111827));
  handle.position.y = 19;
  g.add(box, lid, handle);
  for (const x of [-10, 10]) {
    const latch = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 0.8), steel());
    latch.position.set(x, 15, 9.3); g.add(latch);
  }
  g.rotation.y = 0.3;
  return { mesh: g, r: 20 };
}
function paintCan() {
  const g = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 20, 28), steel(0xd1d5db));
  can.position.y = 10;
  const label = new THREE.Mesh(new THREE.CylinderGeometry(10.05, 10.05, 12, 28, 1, true), std(0x0284c7));
  label.position.y = 10;
  const drip = new THREE.Mesh(new THREE.CylinderGeometry(10.1, 10.1, 3, 28, 1, true), std(0x0284c7));
  drip.position.y = 19;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.8, 28), steel(0x9ca3af));
  lid.position.y = 20.4;
  g.add(can, label, drip, lid);
  return { mesh: g, r: 11 };
}
function vice() {
  const g = new THREE.Group();
  const iron = std(0x1e3a8a, { metalness: 0.5, roughness: 0.5 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(16, 4, 14), iron);
  base.position.y = 2;
  const jawA = new THREE.Mesh(new THREE.BoxGeometry(14, 10, 4), iron);
  jawA.position.set(0, 9, -4);
  const jawB = new THREE.Mesh(new THREE.BoxGeometry(14, 10, 4), iron);
  jawB.position.set(0, 9, 4);
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 20, 10), steel());
  screw.rotation.x = Math.PI / 2; screw.position.set(0, 7, 12);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 16, 8), steel());
  bar.rotation.z = Math.PI / 2; bar.position.set(0, 7, 21);
  g.add(base, jawA, jawB, screw, bar);
  g.rotation.y = -0.6;
  return { mesh: g, r: 14 };
}
function drill() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(24, 9, 8), std(0x16a34a, { roughness: 0.5 }));
  body.position.set(0, 13, 0);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(6, 14, 7), std(0x111827));
  grip.position.set(-5, 6, 0);
  const battery = new THREE.Mesh(new THREE.BoxGeometry(12, 4, 10), std(0x111827));
  battery.position.set(-5, 2, 0);
  const chuck = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3, 5, 14), steel());
  chuck.rotation.z = Math.PI / 2; chuck.position.set(14, 13, 0);
  const bit = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 9, 8), steel(0xe5e7eb));
  bit.rotation.z = Math.PI / 2; bit.position.set(21, 13, 0);
  g.add(body, grip, battery, chuck, bit);
  g.rotation.y = 1.1;
  return { mesh: g, r: 14 };
}

// ---------- Themes ----------
const THEME = {
  breakfast: {
    sky: 0xd9e7ec,
    surface: () => woodTexture(),
    legs: 0x6b4423,
    floor: () => floorTexture(),
    floorRepeat: 40,
    bigs: [bowl, toaster, jamJar, bowl, jamJar],
    edge: EDGE_PROPS, props: PROPS,
    scatter: { geo: () => new THREE.TorusGeometry(1, 0.45, 6, 12), mat: () => std(0xe9a23b), count: 220, rot: true, y: 0.45 },
  },
  desk: {
    sky: 0xe4e7f0,
    surface: () => woodTexture('#d9b98b', false),
    legs: 0x475569,
    floor: () => speckleTexture('#3b4a6b', ['#334155', '#475569', '#1e293b'], 6000, 2),
    floorRepeat: 30,
    bigs: [bookStack, laptop, deskLamp, globe, bookStack],
    edge: DESK_EDGE, props: DESK_PROPS,
    scatter: { geo: () => new THREE.TorusGeometry(1.3, 0.18, 4, 14), mat: () => steel(0xcbd5e1), count: 140, rot: true, y: 0.2, scale: [1.7, 1, 0.8] },
  },
  workshop: {
    sky: 0xcfd6da,
    surface: () => workbenchTexture(),
    legs: 0x374151,
    floor: () => speckleTexture('#8f9499', ['#7b8085', '#a3a8ad', '#6b7075'], 5000, 3),
    floorRepeat: 25,
    bigs: [toolbox, paintCan, vice, drill, paintCan],
    edge: WORK_EDGE, props: WORK_PROPS,
    scatter: { geo: () => new THREE.CylinderGeometry(0.9, 0.9, 0.8, 6), mat: () => steel(0xa1a1aa), count: 180, rot: false, y: 0.4 },
  },
};

/**
 * Builds the table/desk/bench, the floor far below and the props for the track's theme.
 * Everything goes into one group so the track can be swapped.
 * Returns { group, colliders: [{x,z,r}], table: {cx, cz, hw, hd}, floorY, sky }.
 */
export function buildScenery(track) {
  const theme = THEME[track.def.scene] || THEME.breakfast;
  const group = new THREE.Group();
  const scene = group; // props are added to the group
  const rand = rng(1234);
  const colliders = [];
  const { minX, maxX, minZ, maxZ } = track.bounds;
  // Keep the table edge close to the outer corners, so cars can be knocked off it.
  const margin = track.half + 16;
  const table = {
    cx: (minX + maxX) / 2,
    cz: (minZ + maxZ) / 2,
    hw: (maxX - minX) / 2 + margin,
    hd: (maxZ - minZ) / 2 + margin,
  };

  // Table top
  const wood = theme.surface();
  wood.repeat.set(table.hw / 120, table.hd / 120);
  const woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.7 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(table.hw * 2, 8, table.hd * 2), woodMat);
  top.position.set(table.cx, -4, table.cz);
  top.receiveShadow = true;
  scene.add(top);
  const legMat = new THREE.MeshStandardMaterial({ color: theme.legs, roughness: 0.6, metalness: track.def.scene === 'breakfast' ? 0 : 0.5 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(16, -FLOOR_Y - 8, 16), legMat);
    leg.position.set(table.cx + sx * (table.hw - 20), (FLOOR_Y - 8) / 2, table.cz + sz * (table.hd - 20));
    scene.add(leg);
  }

  // Floor
  const ft = theme.floor();
  ft.repeat.set(theme.floorRepeat, theme.floorRepeat);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.8 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(table.cx, FLOOR_Y, table.cz);
  floor.receiveShadow = true;
  scene.add(floor);

  const place = (prop, x, z) => {
    prop.mesh.position.set(x, 0, z);
    shadows(prop.mesh);
    scene.add(prop.mesh);
    colliders.push({ x, z, r: prop.r });
  };
  const free = (x, z, r, gap) => {
    if (Math.abs(x - table.cx) > table.hw - r - 4 || Math.abs(z - table.cz) > table.hd - r - 4) return false;
    if (track.clearance(x, z) < track.half + r + gap) return false;
    return colliders.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + r + 2);
  };

  // Big centrepieces in the open spaces
  for (const make of theme.bigs) {
    const prop = make(rand);
    for (let tries = 0; tries < 300; tries++) {
      const x = table.cx + (rand() - 0.5) * table.hw * 2;
      const z = table.cz + (rand() - 0.5) * table.hd * 2;
      if (free(x, z, prop.r, 10)) { place(prop, x, z); break; }
    }
  }

  // Props lining the track edges
  for (let i = 0; i < track.N; i += 14) {
    if (i < 30 || i > track.N - 30) continue; // keep the start area clear
    for (const side of [-1, 1]) {
      if (rand() > 0.6) continue;
      const kind = theme.edge[Math.floor(rand() * theme.edge.length)];
      const prop = theme.props[kind](rand);
      const off = track.half + 4 + prop.r + rand() * 6;
      const p = track.pointAt(i, side * off);
      if (free(p.x, p.z, prop.r, 3)) place(prop, p.x, p.z);
    }
  }

  // Small loose bits scattered on the surface (decoration only)
  const sc = theme.scatter;
  const bits = new THREE.InstancedMesh(sc.geo(), sc.mat(), sc.count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const scale = new THREE.Vector3(...(sc.scale || [1, 1, 1]));
  let n = 0;
  for (let tries = 0; tries < 2000 && n < sc.count; tries++) {
    const x = table.cx + (rand() - 0.5) * table.hw * 2;
    const z = table.cz + (rand() - 0.5) * table.hd * 2;
    if (track.clearance(x, z) < track.half + 5) continue;
    e.set(sc.rot ? Math.PI / 2 : 0, sc.rot ? 0 : rand() * 3, sc.rot ? rand() * 3 : 0);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, sc.y, z), q, scale);
    bits.setMatrixAt(n++, m);
  }
  bits.count = n;
  bits.castShadow = true;
  scene.add(bits);

  return { group, colliders, table, floorY: FLOOR_Y, sky: theme.sky };
}
