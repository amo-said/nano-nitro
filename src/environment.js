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

// ======================================================================
// Bathroom Counter
// ======================================================================
const glossy = (c, extra = {}) => std(c, { roughness: 0.25, ...extra });
const BATH_PROPS = {
  soap(rand) {
    const g = new THREE.Group();
    const s = new THREE.Mesh(new THREE.BoxGeometry(8, 3, 5), glossy([0xfbcfe8, 0xbbf7d0, 0xfef08a][Math.floor(rand() * 3)]));
    s.position.y = 1.5; s.scale.set(1, 1, 1);
    g.add(s);
    g.rotation.y = rand() * Math.PI;
    return { mesh: g, r: 4.5 };
  },
  duck(rand) {
    const g = new THREE.Group();
    const yellow = glossy(0xfacc15);
    const body = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 12), yellow);
    body.scale.set(1.2, 0.8, 1); body.position.y = 3.2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(2.4, 14, 10), yellow);
    head.position.set(2.8, 7, 0);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 10), glossy(0xf97316));
    beak.rotation.z = -Math.PI / 2; beak.position.set(5.4, 6.8, 0);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), std(0x111111));
    eye.position.set(4.2, 7.8, 1.2);
    const eye2 = eye.clone(); eye2.position.z = -1.2;
    g.add(body, head, beak, eye, eye2);
    g.rotation.y = rand() * Math.PI * 2;
    return { mesh: g, r: 5 };
  },
  brushCup(rand) {
    const g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.8, 8, 16), glossy(0x7dd3fc, { transparent: true, opacity: 0.8 }));
    cup.position.y = 4;
    g.add(cup);
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 14, 6), glossy([0x22c55e, 0xec4899][i]));
      b.position.set(i ? 1 : -1, 9, 0); b.rotation.z = i ? -0.25 : 0.25;
      g.add(b);
    }
    return { mesh: g, r: 3.6 };
  },
  shampoo(rand) {
    const g = new THREE.Group();
    const c = [0x60a5fa, 0xf472b6, 0x34d399][Math.floor(rand() * 3)];
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, 14, 16), glossy(c));
    bottle.position.y = 7;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 3, 12), glossy(0xffffff));
    cap.position.y = 15.5;
    g.add(bottle, cap);
    return { mesh: g, r: 3.8 };
  },
  toothpaste(rand) {
    const g = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.BoxGeometry(12, 2.2, 3.5), glossy(0xffffff));
    tube.position.y = 1.1;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(4, 2.3, 3.6), glossy(0xdc2626));
    stripe.position.set(-2, 1.1, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2, 10), glossy(0x2563eb));
    cap.rotation.z = Math.PI / 2; cap.position.set(7, 1.1, 0);
    g.add(tube, stripe, cap);
    g.rotation.y = rand() * Math.PI;
    return { mesh: g, r: 5 };
  },
  sponge(rand) {
    const g = new THREE.Group();
    const s = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 5.5), std(0xfde047, { roughness: 1 }));
    s.position.y = 2;
    const green = new THREE.Mesh(new THREE.BoxGeometry(8, 1.2, 5.5), std(0x16a34a, { roughness: 1 }));
    green.position.y = 4.6;
    g.add(s, green);
    g.rotation.y = rand() * Math.PI;
    return { mesh: g, r: 4.8 };
  },
};
const BATH_EDGE = ['soap', 'duck', 'brushCup', 'shampoo', 'toothpaste', 'sponge', 'duck', 'soap'];

function sinkBasin() {
  const g = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector2(4 + Math.sin((i / 10) * Math.PI / 2) * 16, i * 0.9));
  const bowlM = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), glossy(0xffffff, { side: THREE.DoubleSide }));
  const water = new THREE.Mesh(new THREE.CircleGeometry(15, 32), glossy(0x7dd3fc, { transparent: true, opacity: 0.7 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 5;
  const tapBase = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2, 10, 12), steel(0xe5e7eb));
  tapBase.position.set(0, 5, -18);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 10, 10), steel(0xe5e7eb));
  spout.rotation.x = Math.PI / 2; spout.position.set(0, 10, -14);
  g.add(bowlM, water, tapBase, spout);
  return { mesh: g, r: 21 };
}
function towelStack() {
  const g = new THREE.Group();
  const cols = [0x93c5fd, 0xffffff, 0xf9a8d4];
  for (let i = 0; i < 3; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(26, 4.5, 16), std(cols[i], { roughness: 1 }));
    t.position.y = 2.25 + i * 4.5;
    t.rotation.y = (i - 1) * 0.06;
    g.add(t);
  }
  g.rotation.y = 0.5;
  return { mesh: g, r: 15 };
}
function bigDuck(rand) {
  const d = BATH_PROPS.duck(rand);
  d.mesh.scale.setScalar(2.6);
  d.r = 12;
  return d;
}
function tissueBox() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(22, 10, 12), std(0x5eead4));
  b.position.y = 5;
  const tissue = new THREE.Mesh(new THREE.ConeGeometry(4, 6, 6), std(0xffffff, { roughness: 1 }));
  tissue.position.y = 12;
  g.add(b, tissue);
  g.rotation.y = -0.7;
  return { mesh: g, r: 12 };
}

// ======================================================================
// Pool Table
// ======================================================================
const BALL_COLORS = [0xfacc15, 0x1d4ed8, 0xdc2626, 0x7c3aed, 0xf97316, 0x15803d, 0x7f1d1d, 0x111111];
function ballMesh(color, r = 3) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), glossy(color, { roughness: 0.15 }));
  m.position.y = r;
  return m;
}
const POOL_PROPS = {
  ball(rand) {
    const g = new THREE.Group();
    g.add(ballMesh(BALL_COLORS[Math.floor(rand() * BALL_COLORS.length)]));
    return { mesh: g, r: 3 };
  },
  cueBall() {
    const g = new THREE.Group();
    g.add(ballMesh(0xfafafa));
    return { mesh: g, r: 3 };
  },
  chalk() {
    const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), std(0x38bdf8, { roughness: 1 }));
    c.position.y = 1.5;
    g.add(c);
    return { mesh: g, r: 2.5 };
  },
};
const POOL_EDGE = ['ball', 'ball', 'ball', 'cueBall', 'chalk', 'ball'];
function rack() {
  const g = new THREE.Group();
  const wood = std(0x78350f);
  for (let k = 0; k < 3; k++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(32, 2.5, 1.5), wood);
    const a = (k / 3) * Math.PI * 2;
    bar.position.set(Math.cos(a + Math.PI / 2) * 9.2, 1.25, Math.sin(a + Math.PI / 2) * 9.2);
    bar.rotation.y = -a;
    g.add(bar);
  }
  // 15 balls in a triangle
  let n = 0;
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i <= row; i++) {
      const b = ballMesh(n === 4 ? 0x111111 : BALL_COLORS[n % 7], 3);
      b.position.x = (i - row / 2) * 6.1;
      b.position.z = (row - 2) * 5.3;
      g.add(b);
      n++;
    }
  }
  g.rotation.y = 0.4;
  return { mesh: g, r: 17 };
}
function ballCluster(rand) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const b = ballMesh(BALL_COLORS[Math.floor(rand() * BALL_COLORS.length)]);
    b.position.x = (rand() - 0.5) * 10; b.position.z = (rand() - 0.5) * 10;
    g.add(b);
  }
  return { mesh: g, r: 9 };
}
function eightBall() {
  const g = new THREE.Group();
  const b = ballMesh(0x111111, 10);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(4, 20), std(0xffffff));
  spot.position.set(0, 10, 9.2); spot.lookAt(0, 10, 30);
  g.add(b, spot);
  return { mesh: g, r: 10 };
}
function poolTexture(table) {
  const W = 1024, H = Math.round(1024 * table.hd / table.hw);
  const px = W / (table.hw * 2);
  const t = canvasTex(W, H, (g) => {
    const rail = 14 * px;
    g.fillStyle = '#5b2a0e'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#16803c'; g.fillRect(rail, rail, W - rail * 2, H - rail * 2);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3; g.strokeRect(rail, rail, W - rail * 2, H - rail * 2);
    g.fillStyle = '#111';
    for (const [x, y] of [[0, 0], [0.5, 0], [1, 0], [0, 1], [0.5, 1], [1, 1]]) {
      g.beginPath(); g.arc(rail + x * (W - rail * 2), rail + y * (H - rail * 2), rail * 0.85, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#f5e6c8';
    for (let k = 1; k < 8; k++) {
      if (k === 4) continue;
      for (const y of [rail / 2, H - rail / 2]) { g.beginPath(); g.arc(k * W / 8, y, 4, 0, Math.PI * 2); g.fill(); }
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// ======================================================================
// Picnic Blanket
// ======================================================================
const PICNIC_PROPS = {
  sandwich(rand) {
    const g = new THREE.Group();
    const bread = std(0xf5deb3, { roughness: 0.9 });
    const shape = new THREE.Shape(); shape.moveTo(-5, -4); shape.lineTo(5, -4); shape.lineTo(0, 5); shape.closePath();
    const slice = new THREE.ExtrudeGeometry(shape, { depth: 1.2, bevelEnabled: false });
    for (const [y, m] of [[0, bread], [1.3, std(0x65a30d)], [1.9, std(0xef4444)], [2.6, bread]]) {
      const s = new THREE.Mesh(slice, m);
      s.rotation.x = -Math.PI / 2; s.position.y = y;
      if (m !== bread) s.scale.setScalar(1.05);
      g.add(s);
    }
    g.rotation.y = rand() * Math.PI * 2;
    return { mesh: g, r: 5 };
  },
  juice(rand) {
    const g = new THREE.Group();
    const c = [0xf97316, 0xdc2626, 0xa3e635][Math.floor(rand() * 3)];
    const b = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 12, 14), glossy(c, { transparent: true, opacity: 0.85 }));
    b.position.y = 6;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.6, 3, 14), glossy(c, { transparent: true, opacity: 0.85 }));
    neck.position.y = 13.5;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1.5, 10), std(0xffffff));
    cap.position.y = 15.5;
    g.add(b, neck, cap);
    return { mesh: g, r: 3 };
  },
  cupcake(rand) {
    const g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(3, 2.3, 3.5, 14), std(0x60a5fa));
    cup.position.y = 1.75;
    const icing = new THREE.Mesh(new THREE.SphereGeometry(3.2, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), std([0xf9a8d4, 0xfef3c7, 0x86efac][Math.floor(rand() * 3)]));
    icing.position.y = 3.5;
    const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), glossy(0xdc2626));
    cherry.position.y = 6.8;
    g.add(cup, icing, cherry);
    return { mesh: g, r: 3.5 };
  },
  strawberry(rand) {
    const g = new THREE.Group();
    const s = new THREE.Mesh(new THREE.ConeGeometry(2.4, 4.5, 12), glossy(0xdc2626));
    s.rotation.x = Math.PI; s.position.y = 2.2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1, 6), std(0x16a34a));
    leaf.position.y = 4.8;
    g.add(s, leaf);
    g.rotation.z = 1.3; g.rotation.y = rand() * 6;
    return { mesh: g, r: 3 };
  },
  apple: () => PROPS.apple(),
  grapes() {
    const g = new THREE.Group();
    const m = glossy(0x7e22ce);
    for (let i = 0; i < 10; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 8), m);
      b.position.set((Math.random() - 0.5) * 4, 1.3 + (i % 3) * 1.1, (Math.random() - 0.5) * 4);
      g.add(b);
    }
    return { mesh: g, r: 3.5 };
  },
};
const PICNIC_EDGE = ['sandwich', 'juice', 'cupcake', 'strawberry', 'apple', 'grapes', 'cupcake', 'sandwich'];
function basket() {
  const g = new THREE.Group();
  const wicker = new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (c, w, h) => {
    c.fillStyle = '#b07a3c'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#7a4f22'; c.lineWidth = 3;
    for (let y = 0; y < h; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    for (let x = 0; x < w; x += 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  }), roughness: 0.9 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(30, 16, 20), wicker);
  box.position.y = 8;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(31, 2, 21), wicker);
  lid.position.y = 17;
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(14, 3, 21.5), std(0xdc2626));
  cloth.position.set(-5, 17, 0);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(9, 1, 8, 20, Math.PI), std(0x7a4f22));
  handle.position.y = 18;
  g.add(box, lid, cloth, handle);
  g.rotation.y = 0.3;
  return { mesh: g, r: 18 };
}
function watermelon() {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(12, 12, 5, 28, 1, false, 0, Math.PI);
  const rind = new THREE.Mesh(geo, std(0x15803d));
  rind.rotation.z = Math.PI / 2; rind.position.y = 0;
  const flesh = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 10.8, 5.2, 28, 1, false, 0, Math.PI), std(0xef4444));
  flesh.rotation.z = Math.PI / 2;
  g.add(rind, flesh);
  g.rotation.y = 0.9;
  return { mesh: g, r: 12 };
}
function cakePlate() {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(13, 11, 1.2, 28), glossy(0xffffff));
  plate.position.y = 0.6;
  const cake = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 8, 28), std(0xfef3c7));
  cake.position.y = 5.2;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 1.6, 28), std(0xf472b6));
  top.position.y = 9.4;
  g.add(plate, cake, top);
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 10), glossy(0xdc2626));
    const a = (i / 6) * Math.PI * 2;
    s.rotation.x = Math.PI; s.position.set(Math.cos(a) * 6, 11.4, Math.sin(a) * 6);
    g.add(s);
  }
  return { mesh: g, r: 13 };
}
function jug() {
  const g = new THREE.Group();
  const j = new THREE.Mesh(new THREE.CylinderGeometry(6, 7, 18, 20), glossy(0xfde68a, { transparent: true, opacity: 0.75 }));
  j.position.y = 9;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(4, 0.9, 8, 16, Math.PI), glossy(0xffffff, { transparent: true, opacity: 0.8 }));
  handle.rotation.z = -Math.PI / 2; handle.position.set(7, 10, 0);
  g.add(j, handle);
  return { mesh: g, r: 8 };
}
function ginghamTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#fff7ed'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(220,38,38,0.55)';
    for (let i = 0; i < 4; i++) { g.fillRect(i * 32, 0, 16, h); g.fillRect(0, i * 32, w, 16); }
  });
}
function grassTexture(base = '#4d7c0f') {
  return speckleTexture(base, ['#3f6212', '#65a30d', '#365314', '#84cc16'], 7000, 3);
}

// ======================================================================
// Kids' Bedroom
// ======================================================================
const TOY = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xa855f7, 0xf97316];
const BED_PROPS = {
  block(rand) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 6), std(TOY[Math.floor(rand() * TOY.length)], { roughness: 0.5 }));
    b.position.y = 3; b.rotation.y = rand() * 1.5;
    g.add(b);
    return { mesh: g, r: 4 };
  },
  crayon(rand) {
    const g = new THREE.Group();
    const c = TOY[Math.floor(rand() * TOY.length)];
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 10, 10), std(c));
    body.position.y = 5;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.5, 10), std(c));
    tip.position.y = 11.2;
    g.add(body, tip);
    return { mesh: g, r: 1.8 };
  },
  toyBall(rand) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(4, 18, 14), glossy(TOY[Math.floor(rand() * TOY.length)]));
    b.position.y = 4;
    g.add(b);
    return { mesh: g, r: 4 };
  },
  stacker() {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 14, 8), std(0xfef3c7));
    pole.position.y = 7;
    g.add(pole);
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(4.5 - i * 0.7, 1.2, 8, 18), glossy(TOY[i]));
      ring.rotation.x = Math.PI / 2; ring.position.y = 1.2 + i * 2.3;
      g.add(ring);
    }
    return { mesh: g, r: 5.5 };
  },
  dice(rand) {
    const g = new THREE.Group();
    const d = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), glossy(0xffffff));
    d.position.y = 2.5; d.rotation.y = rand() * 3;
    g.add(d);
    for (const [x, z] of [[-1.2, -1.2], [0, 0], [1.2, 1.2]]) {
      const pip = new THREE.Mesh(new THREE.CircleGeometry(0.5, 10), std(0x111111));
      pip.rotation.x = -Math.PI / 2; pip.position.set(x, 5.05, z);
      d.add(pip); pip.position.y = 2.55;
    }
    return { mesh: g, r: 3.6 };
  },
};
const BED_EDGE = ['block', 'crayon', 'toyBall', 'stacker', 'dice', 'block', 'crayon'];
function teddy() {
  const g = new THREE.Group();
  const fur = std(0xa16207, { roughness: 1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(9, 18, 14), fur);
  body.scale.y = 1.1; body.position.y = 9;
  const head = new THREE.Mesh(new THREE.SphereGeometry(6.5, 18, 14), fur);
  head.position.y = 22;
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 10), std(0xfde68a));
  muzzle.position.set(0, 21, 5.8);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), std(0x111111));
  nose.position.set(0, 22, 8.2);
  g.add(body, head, muzzle, nose);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 10), fur);
    ear.position.set(s * 5, 27, 0);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6), std(0x111111));
    eye.position.set(s * 2.4, 24, 5.4);
    const arm = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 10), fur);
    arm.scale.set(1, 1.6, 1); arm.position.set(s * 9, 12, 2);
    const leg = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 10), fur);
    leg.scale.set(1, 1, 1.5); leg.position.set(s * 5, 3, 6);
    g.add(ear, eye, arm, leg);
  }
  g.rotation.y = 0.6;
  return { mesh: g, r: 12 };
}
function blockTower(rand) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(9, 9, 9), std(TOY[i % TOY.length], { roughness: 0.5 }));
    b.position.y = 4.5 + i * 9; b.rotation.y = (rand() - 0.5) * 0.5;
    g.add(b);
  }
  return { mesh: g, r: 7 };
}
function toyTrain() {
  const g = new THREE.Group();
  const cars = [[0xdc2626, 12], [0x2563eb, 10], [0xfacc15, 10]];
  let x = 0;
  for (const [c, len] of cars) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(len, 7, 7), glossy(c));
    body.position.set(x, 5, 0);
    g.add(body);
    for (const dx of [-len / 3, len / 3]) for (const z of [-3.8, 3.8]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 1, 12), std(0x111111));
      w.rotation.x = Math.PI / 2; w.position.set(x + dx, 1.8, z);
      g.add(w);
    }
    x -= len + 2;
  }
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 5, 10), std(0x111111));
  chimney.position.set(3, 11, 0);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 7), glossy(0xdc2626));
  cab.position.set(-3.5, 11, 0);
  g.add(chimney, cab);
  g.position.x = 0;
  g.rotation.y = 1.1;
  return { mesh: g, r: 17 };
}
function spinningTop() {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.ConeGeometry(7, 9, 20), glossy(0xa855f7));
  top.rotation.x = Math.PI; top.position.y = 4.5;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 2, 20), glossy(0xfacc15));
  cap.position.y = 10;
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 4, 10), glossy(0xef4444));
  knob.position.y = 13;
  g.add(top, cap, knob);
  return { mesh: g, r: 7 };
}
function duvetTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#bfdbfe'; g.fillRect(0, 0, w, h);
    const cols = ['#fde047', '#f9a8d4', '#ffffff'];
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 6 + Math.random() * 6;
      g.fillStyle = cols[i % 3];
      g.beginPath();
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; const rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.fill();
    }
  });
}

// ======================================================================
// Science Lab
// ======================================================================
const glass = (c = 0xdbeafe) => std(c, { roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.45 });
const LIQUID = [0x22c55e, 0x3b82f6, 0xec4899, 0xf59e0b, 0xa855f7];
const LAB_PROPS = {
  flask(rand) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(4.5, 7, 18), glass());
    body.position.y = 3.5;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 5, 12), glass());
    neck.position.y = 9.5;
    const liquid = new THREE.Mesh(new THREE.ConeGeometry(3.8, 4, 18), std(LIQUID[Math.floor(rand() * 5)], { emissive: 0x111111 }));
    liquid.position.y = 2;
    g.add(liquid, body, neck);
    return { mesh: g, r: 4.6 };
  },
  beaker(rand) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 8, 18, 1, true), glass());
    b.position.y = 4;
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 4, 18), std(LIQUID[Math.floor(rand() * 5)]));
    liquid.position.y = 2;
    g.add(liquid, b);
    return { mesh: g, r: 3.6 };
  },
  tubeRack(rand) {
    const g = new THREE.Group();
    const rackM = new THREE.Mesh(new THREE.BoxGeometry(12, 3, 4), std(0xe5e7eb));
    rackM.position.y = 4;
    g.add(rackM);
    for (let i = 0; i < 4; i++) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 9, 10), glass());
      t.position.set(-4.5 + i * 3, 5, 0);
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 4, 10), std(LIQUID[(i + Math.floor(rand() * 5)) % 5]));
      l.position.set(-4.5 + i * 3, 2.5, 0);
      g.add(l, t);
    }
    g.rotation.y = rand() * Math.PI;
    return { mesh: g, r: 6.2 };
  },
  magnet(rand) {
    const g = new THREE.Group();
    const arc = new THREE.Mesh(new THREE.TorusGeometry(3.5, 1.4, 8, 18, Math.PI), std(0xdc2626));
    arc.rotation.x = -Math.PI / 2; arc.position.y = 1.4;
    for (const s of [-1, 1]) {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.8, 3), steel());
      tip.position.set(s * 3.5, 1.4, -1.5);
      g.add(tip);
    }
    g.add(arc);
    g.rotation.y = rand() * 6;
    return { mesh: g, r: 5 };
  },
  petri(rand) {
    const g = new THREE.Group();
    const d = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 1.2, 22), glass());
    d.position.y = 0.6;
    const gel = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.6, 22), std(0xfde68a));
    gel.position.y = 0.4;
    g.add(gel, d);
    for (let i = 0; i < 4; i++) {
      const spot = new THREE.Mesh(new THREE.CircleGeometry(0.6 + rand(), 10), std(0x65a30d));
      spot.rotation.x = -Math.PI / 2; spot.position.set((rand() - 0.5) * 6, 0.75, (rand() - 0.5) * 6);
      g.add(spot);
    }
    return { mesh: g, r: 5 };
  },
};
const LAB_EDGE = ['flask', 'beaker', 'tubeRack', 'magnet', 'petri', 'flask', 'beaker'];
function microscope() {
  const g = new THREE.Group();
  const white = std(0xf1f5f9), dark = std(0x1f2937);
  const base = new THREE.Mesh(new THREE.BoxGeometry(16, 3, 12), white);
  base.position.y = 1.5;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(4, 22, 5), white);
  arm.position.set(-5, 13, 0); arm.rotation.z = -0.15;
  const stagePlate = new THREE.Mesh(new THREE.BoxGeometry(11, 1.5, 10), dark);
  stagePlate.position.set(1, 10, 0);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 14, 14), dark);
  tube.position.set(1, 22, 0); tube.rotation.z = 0.3;
  const eyepiece = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 4, 12), white);
  eyepiece.position.set(-1, 30, 0); eyepiece.rotation.z = 0.3;
  g.add(base, arm, stagePlate, tube, eyepiece);
  g.rotation.y = 0.7;
  return { mesh: g, r: 11 };
}
function bunsen() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 2, 18), steel(0x374151));
  base.position.y = 1;
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 12, 12), steel());
  tube.position.y = 8;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(1.6, 7, 12), new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.75 }));
  flame.position.y = 17.5;
  g.add(base, tube, flame);
  return { mesh: g, r: 6.5 };
}
function bigFlask() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(11, 24, 18), glass());
  body.position.y = 11;
  const liquid = new THREE.Mesh(new THREE.SphereGeometry(10.4, 24, 18, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x15803d, emissiveIntensity: 0.6 }));
  liquid.position.y = 11;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 12, 14), glass());
  neck.position.y = 26;
  g.add(liquid, body, neck);
  return { mesh: g, r: 11.5 };
}
function molecule() {
  const g = new THREE.Group();
  const atoms = [[0, 12, 0, 0xdc2626, 4], [9, 18, 0, 0xf8fafc, 2.6], [-9, 18, 0, 0xf8fafc, 2.6], [0, 6, 8, 0x111827, 3], [0, 22, -6, 0x2563eb, 3]];
  for (const [x, y, z, c, r] of atoms) {
    const a = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), glossy(c));
    a.position.set(x, y, z);
    g.add(a);
    if (x || y !== 12 || z) {
      const from = new THREE.Vector3(0, 12, 0), to = new THREE.Vector3(x, y, z);
      const len = from.distanceTo(to);
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, len, 8), std(0x9ca3af));
      stick.position.copy(from).add(to).multiplyScalar(0.5);
      stick.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
      g.add(stick);
    }
  }
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 8, 8), std(0x9ca3af));
  stand.position.y = 4;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 1, 16), std(0x374151));
  foot.position.y = 0.5;
  g.add(stand, foot);
  return { mesh: g, r: 10 };
}
function chemBox() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(30, 6, 18), std(0x1e40af));
  box.position.y = 3;
  g.add(box);
  for (let i = 0; i < 6; i++) {
    const v = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 7, 10), std(LIQUID[i % 5], { roughness: 0.3 }));
    v.position.set(-11 + i * 4.4, 8.5, 0);
    g.add(v);
  }
  g.rotation.y = -0.4;
  return { mesh: g, r: 16 };
}

// ======================================================================
// Garden (with animals that move: snails, ladybugs, frogs, marching ants)
// ======================================================================
const GARDEN_PROPS = {
  flower(rand) {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 10, 6), std(0x15803d));
    stem.position.y = 5;
    const c = [0xf43f5e, 0xfacc15, 0xa855f7, 0xffffff, 0xfb923c][Math.floor(rand() * 5)];
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 6), std(c));
      const a = (i / 6) * Math.PI * 2;
      p.scale.set(1, 0.4, 1); p.position.set(Math.cos(a) * 1.8, 10.2, Math.sin(a) * 1.8);
      g.add(p);
    }
    const mid = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), std(0xfacc15));
    mid.position.y = 10.5;
    g.add(stem, mid);
    return { mesh: g, r: 3 };
  },
  mushroom(rand) {
    const g = new THREE.Group();
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 5, 10), std(0xfef3c7));
    stalk.position.y = 2.5;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(0xdc2626));
    cap.position.y = 4.6;
    g.add(stalk, cap);
    for (let i = 0; i < 5; i++) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 4), std(0xffffff));
      const a = rand() * 6, r = 1 + rand() * 2.5;
      dot.position.set(Math.cos(a) * r, 4.6 + Math.sqrt(16 - r * r) - 0.1, Math.sin(a) * r);
      g.add(dot);
    }
    return { mesh: g, r: 4 };
  },
  pebble(rand) {
    const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4, 0), std(0x9ca3af, { roughness: 0.9 }));
    p.scale.set(1.3, 0.6, 1); p.position.y = 1.8; p.rotation.y = rand() * 3;
    g.add(p);
    return { mesh: g, r: 4 };
  },
  pot(rand) {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(4, 3, 6, 14), std(0xc2410c));
    pot.position.y = 3;
    const plant = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 0), std(0x16a34a));
    plant.position.y = 8.5;
    g.add(pot, plant);
    return { mesh: g, r: 4.2 };
  },
};
const GARDEN_EDGE = ['flower', 'flower', 'mushroom', 'pebble', 'pot', 'flower', 'mushroom'];
function gnome() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(7, 14, 16), std(0x2563eb));
  body.position.y = 7;
  const face = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 10), std(0xfcd9b6));
  face.position.y = 15;
  const beard = new THREE.Mesh(new THREE.ConeGeometry(3.6, 7, 12), std(0xffffff));
  beard.rotation.x = Math.PI; beard.position.set(0, 11.5, 1.6);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(3.8, 10, 14), std(0xdc2626));
  hat.position.y = 21.5; hat.rotation.z = 0.2;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), std(0xf9a8a8));
  nose.position.set(0, 15, 3.3);
  g.add(body, face, beard, hat, nose);
  g.rotation.y = 0.4;
  return { mesh: g, r: 8 };
}
function wateringCan() {
  const g = new THREE.Group();
  const green = std(0x16a34a, { metalness: 0.3, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 14, 20), green);
  body.position.y = 7;
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.8, 18, 10), green);
  spout.position.set(12, 12, 0); spout.rotation.z = -0.9;
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(3, 1.2, 2, 12), green);
  rose.position.set(19, 17.5, 0); rose.rotation.z = -0.9;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(6, 1, 8, 16, Math.PI), green);
  handle.position.set(0, 14, 0); handle.rotation.y = Math.PI / 2;
  g.add(body, spout, rose, handle);
  g.rotation.y = 2.2;
  return { mesh: g, r: 11 };
}
function birdbath() {
  const g = new THREE.Group();
  const stone = std(0xd6d3d1, { roughness: 0.9 });
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(6, 8, 3, 16), stone);
  foot.position.y = 1.5;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3, 14, 12), stone);
  col.position.y = 10;
  const bowlM = new THREE.Mesh(new THREE.CylinderGeometry(12, 6, 4, 24), stone);
  bowlM.position.y = 19;
  const water = new THREE.Mesh(new THREE.CircleGeometry(10.5, 24), glossy(0x7dd3fc, { transparent: true, opacity: 0.8 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 20.9;
  g.add(foot, col, bowlM, water);
  return { mesh: g, r: 12 };
}
function stump() {
  const g = new THREE.Group();
  const bark = new THREE.Mesh(new THREE.CylinderGeometry(11, 13, 10, 18), std(0x5b3a1e, { roughness: 1 }));
  bark.position.y = 5;
  const rings = new THREE.Mesh(new THREE.CircleGeometry(10.8, 18), new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (c, w) => {
    c.fillStyle = '#d6b07a'; c.fillRect(0, 0, w, w);
    c.strokeStyle = '#a47a46'; c.lineWidth = 2;
    for (let r = 4; r < 32; r += 4) { c.beginPath(); c.arc(32, 32, r, 0, Math.PI * 2); c.stroke(); }
  }) }));
  rings.rotation.x = -Math.PI / 2; rings.position.y = 10.05;
  g.add(bark, rings);
  return { mesh: g, r: 13 };
}

// --- Animals -----------------------------------------------------------
function snailMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.6, 7, 4, 10), std(0xd9c3a5, { roughness: 0.6 }));
  body.rotation.z = Math.PI / 2; body.position.y = 1.6;
  const shell = new THREE.Mesh(new THREE.TorusGeometry(2.4, 1.6, 10, 20), std(0x92400e, { roughness: 0.5 }));
  shell.position.set(-0.8, 5, 0);
  const core = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 10), std(0xb45309));
  core.position.set(-0.8, 5, 0);
  for (const z of [-0.8, 0.8]) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 3, 6), std(0xd9c3a5));
    stalk.position.set(5, 3.5, z); stalk.rotation.z = -0.4;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), std(0x111111));
    eye.position.set(5.6, 5, z);
    g.add(stalk, eye);
  }
  g.add(body, shell, core);
  return g;
}
function ladybugMesh() {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glossy(0xdc2626));
  shell.scale.set(1.2, 0.9, 1);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 8), std(0x111111));
  head.position.set(3.4, 0.9, 0);
  g.add(shell, head);
  for (const [x, z] of [[1, 1.2], [1, -1.2], [-1.2, 1.5], [-1.2, -1.5], [-2.6, 0]]) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), std(0x111111));
    dot.position.set(x, Math.sqrt(Math.max(0, 9 - x * x - z * z)) * 0.9 - 0.1, z);
    g.add(dot);
  }
  return g;
}
function frogMesh() {
  const g = new THREE.Group();
  const green = std(0x22c55e, { roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(3.6, 16, 12), green);
  body.scale.set(1.2, 0.75, 1); body.position.y = 2.6;
  g.add(body);
  for (const z of [-1.6, 1.6]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), green);
    eye.position.set(2.6, 5, z);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), std(0x111111));
    pupil.position.set(3.3, 5.3, z);
    const leg = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), green);
    leg.scale.set(1.6, 0.7, 1); leg.position.set(-2.5, 1, z * 1.9);
    g.add(eye, pupil, leg);
  }
  return g;
}
function antMesh() {
  const g = new THREE.Group();
  const m = std(0x1c1917, { roughness: 0.4 });
  for (const [x, r] of [[1.6, 0.6], [0, 0.5], [-1.5, 0.85]]) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), m);
    s.position.set(x, 0.8, 0);
    g.add(s);
  }
  return g;
}

/**
 * Animals walk on fixed paths that only depend on the race clock, so the game
 * host and every phone showing the race place them in the same spot without
 * sending their positions. Snails, ladybugs and frogs push cars away; ants are scenery.
 */
function addAnimals(group, track, colliders, rand) {
  const movers = [];
  const across = (i, extra) => {
    const a = track.pointAt(i, -(track.half + extra)), b = track.pointAt(i, track.half + extra);
    return { a, b, len: Math.hypot(b.x - a.x, b.z - a.z), h: Math.atan2(b.x - a.x, b.z - a.z) };
  };
  const spots = [];
  for (let k = 0; k < 9; k++) spots.push(Math.round(track.N * (0.08 + k * 0.1) + rand() * 12));
  const kinds = ['snail', 'frog', 'ladybug', 'ants', 'snail', 'frog', 'ladybug', 'ants', 'snail'];
  spots.forEach((i, k) => {
    const kind = kinds[k];
    const phase = rand() * 100;
    if (kind === 'snail') {
      const p = across(i, 10);
      const mesh = snailMesh();
      const col = { x: p.a.x, z: p.a.z, r: 5 };
      colliders.push(col); group.add(mesh);
      const period = p.len / 3; // 3 cm/s… a racing snail
      movers.push((t) => {
        const u = ((t + phase) / period) % 2, f = u < 1 ? u : 2 - u;
        col.x = p.a.x + (p.b.x - p.a.x) * f; col.z = p.a.z + (p.b.z - p.a.z) * f;
        mesh.position.set(col.x, 0, col.z);
        mesh.rotation.y = (u < 1 ? p.h : p.h + Math.PI) - Math.PI / 2;
      });
    } else if (kind === 'frog') {
      const p = across(i, 12);
      const mesh = frogMesh();
      const col = { x: p.a.x, z: p.a.z, r: 5 };
      colliders.push(col); group.add(mesh);
      const hops = Math.max(3, Math.round(p.len / 12)), every = 2.2, hopT = 0.45;
      movers.push((t) => {
        const tt = t + phase;
        const n = Math.floor(tt / every), inHop = Math.min(1, (tt - n * every) / hopT);
        const cycle = n % (hops * 2), dir = cycle < hops ? 1 : -1;
        const step = cycle < hops ? cycle : hops * 2 - cycle;
        const f = Math.min(1, Math.max(0, (step + dir * inHop) / hops));
        col.x = p.a.x + (p.b.x - p.a.x) * f; col.z = p.a.z + (p.b.z - p.a.z) * f;
        mesh.position.set(col.x, inHop < 1 ? Math.sin(inHop * Math.PI) * 9 : 0, col.z);
        mesh.rotation.y = (dir > 0 ? p.h : p.h + Math.PI) - Math.PI / 2;
      });
    } else if (kind === 'ladybug') {
      const c = track.pointAt(i, (rand() < 0.5 ? -1 : 1) * (track.half - 2));
      const mesh = ladybugMesh();
      const col = { x: c.x, z: c.z, r: 3.5 };
      colliders.push(col); group.add(mesh);
      const R = 9, w = 0.9;
      movers.push((t) => {
        const a = (t + phase) * w;
        col.x = c.x + Math.cos(a) * R; col.z = c.z + Math.sin(a) * R;
        mesh.position.set(col.x, 0, col.z);
        mesh.rotation.y = -a; // facing along the circle
      });
    } else {
      const p = across(i, 18);
      const ants = [];
      for (let n = 0; n < 9; n++) { const m = antMesh(); ants.push(m); group.add(m); }
      movers.push((t) => {
        ants.forEach((m, n) => {
          const f = (((t + phase) * 8 + n * 7) % p.len) / p.len;
          m.position.set(p.a.x + (p.b.x - p.a.x) * f, 0, p.a.z + (p.b.z - p.a.z) * f);
          m.rotation.y = p.h - Math.PI / 2;
        });
      });
    }
  });
  return (t) => { for (const m of movers) m(t); };
}

function tileTexture(base, grout, n = 8) {
  return canvasTex(256, 256, (g, w) => {
    g.fillStyle = grout; g.fillRect(0, 0, w, w);
    const s = w / n;
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
      g.fillStyle = base; g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
    }
  });
}
function marbleTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#f4f4f5'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(120,120,130,${0.08 + Math.random() * 0.2})`;
      g.lineWidth = 0.5 + Math.random() * 2;
      g.beginPath();
      let x = Math.random() * w, y = Math.random() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 12; k++) { x += (Math.random() - 0.3) * 60; y += (Math.random() - 0.5) * 60; g.lineTo(x, y); }
      g.stroke();
    }
  });
}
function labBenchTexture() {
  return speckleTexture('#26303b', ['#1f2933', '#2f3a46', '#384452'], 4000, 2);
}
function linoTexture() {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#d4d4d8'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#a1a1aa'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
  });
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
  bathroom: {
    sky: 0xe0f2fe,
    surface: () => marbleTexture(),
    legs: 0xf8fafc,
    floor: () => tileTexture('#e0f2fe', '#94a3b8'),
    floorRepeat: 60,
    bigs: [sinkBasin, towelStack, bigDuck, tissueBox, towelStack],
    edge: BATH_EDGE, props: BATH_PROPS,
    scatter: { geo: () => new THREE.SphereGeometry(1, 8, 6), mat: () => glossy(0xbae6fd, { transparent: true, opacity: 0.55 }), count: 160, rot: false, y: 0.2, scale: [1, 0.35, 1] },
  },
  pool: {
    sky: 0x2b2118,
    surface: (table) => poolTexture(table), stretch: true,
    legs: 0x3f1d0b, legSize: 26,
    floor: () => speckleTexture('#7f1d1d', ['#6b1717', '#8f2424', '#5c1414'], 5000, 2),
    floorRepeat: 30,
    bigs: [rack, ballCluster, eightBall, ballCluster],
    edge: POOL_EDGE, props: POOL_PROPS,
    scatter: { geo: () => new THREE.BoxGeometry(0.8, 0.2, 0.8), mat: () => std(0x7dd3fc), count: 60, rot: false, y: 0.1 },
  },
  picnic: {
    sky: 0xbfe3f5,
    surface: () => ginghamTexture(), surfaceRepeat: 60,
    legs: 0x8b5a2b,
    floor: () => grassTexture(),
    floorRepeat: 50,
    bigs: [basket, watermelon, cakePlate, jug, basket],
    edge: PICNIC_EDGE, props: PICNIC_PROPS,
    scatter: { geo: () => new THREE.BoxGeometry(0.9, 0.5, 0.7), mat: () => std(0xd6a464), count: 160, rot: false, y: 0.25 },
  },
  bedroom: {
    sky: 0xede9fe,
    surface: () => duvetTexture(), surfaceRepeat: 70,
    legs: 0xd6b98c, legSize: 22,
    floor: () => speckleTexture('#d6c7a8', ['#c8b893', '#e2d5b8', '#bfae8a'], 6000, 2),
    floorRepeat: 30,
    bigs: [teddy, blockTower, toyTrain, spinningTop, bookStack],
    edge: BED_EDGE, props: BED_PROPS,
    scatter: { geo: () => new THREE.BoxGeometry(2, 1.2, 1.2), mat: () => std(0xffffff), count: 160, rot: false, y: 0.6, colors: TOY },
  },
  lab: {
    sky: 0xdfe7ee,
    surface: () => labBenchTexture(),
    legs: 0x94a3b8,
    floor: () => linoTexture(),
    floorRepeat: 40,
    bigs: [microscope, bigFlask, chemBox, molecule, bunsen],
    edge: LAB_EDGE, props: LAB_PROPS,
    scatter: { geo: () => new THREE.SphereGeometry(0.7, 8, 6), mat: () => glass(0x93c5fd), count: 120, rot: false, y: 0.7 },
  },
  garden: {
    sky: 0xbfe3f5,
    surface: () => grassTexture('#5a8f1a'), surfaceRepeat: 80,
    legs: 0x6b4423, legSize: 20,
    floor: () => tileTexture('#a8a29e', '#78716c', 4),
    floorRepeat: 40,
    bigs: [gnome, wateringCan, birdbath, stump, gnome],
    edge: GARDEN_EDGE, props: GARDEN_PROPS,
    scatter: { geo: () => new THREE.CircleGeometry(1.3, 6), mat: () => std(0xffffff, { side: THREE.DoubleSide }), count: 200, rot: true, y: 0.15, flat: true, colors: [0xf59e0b, 0xb45309, 0xeab308, 0x84cc16] },
    animals: true,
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
  const wood = theme.surface(table);
  if (!theme.stretch) wood.repeat.set(table.hw / (theme.surfaceRepeat || 120), table.hd / (theme.surfaceRepeat || 120));
  const woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.7 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(table.hw * 2, 8, table.hd * 2), woodMat);
  top.position.set(table.cx, -4, table.cz);
  top.receiveShadow = true;
  scene.add(top);
  const legMat = new THREE.MeshStandardMaterial({ color: theme.legs, roughness: 0.6, metalness: track.def.scene === 'breakfast' ? 0 : 0.5 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const ls = theme.legSize || 16;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(ls, -FLOOR_Y - 8, ls), legMat);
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
    if (sc.flat) e.set(-Math.PI / 2, 0, rand() * 6);
    else e.set(sc.rot ? Math.PI / 2 : 0, sc.rot ? 0 : rand() * 3, sc.rot ? rand() * 3 : 0);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, sc.y, z), q, scale);
    if (sc.colors) bits.setColorAt(n, new THREE.Color(sc.colors[n % sc.colors.length]));
    bits.setMatrixAt(n++, m);
  }
  bits.count = n;
  bits.castShadow = true;
  scene.add(bits);

  // Moving animals (Garden): positions depend only on the race clock.
  const update = theme.animals ? addAnimals(group, track, colliders, rand) : null;
  update?.(0);

  return { group, colliders, table, floorY: FLOOR_Y, sky: theme.sky, update };
}
