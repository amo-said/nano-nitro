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

const steel = (c = 0x9ca3af) => std(c, { metalness: 0.8, roughness: 0.3 });

// ======================================================================
// Bathroom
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

// ======================================================================
// Shared helpers for the special scenery (rooms, fences, trees, covers…)
// ======================================================================

/** Deterministic 0..1 "random" number for cycle n (same on the host and on phones). */
function hash01(n, seed = 0) {
  const x = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Something that switches on for `on` seconds once per `period`, at a slightly random moment.
 * Returns the cycle number while it is on, otherwise -1. `warn(t)` is 0..1 in the second before.
 */
function pulse(period, on, seed) {
  const start = (n) => n * period + hash01(n, seed) * (period - on - 1.2) + 1;
  return {
    at(t) {
      const n = Math.floor(t / period);
      const s = start(n);
      return t >= s && t < s + on ? n : -1;
    },
    since(t) { const n = Math.floor(t / period); return t - start(n); },
    on,
  };
}

function wallpaperTexture(a, b) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.fillStyle = b;
    for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, h);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    for (let y = 16; y < h; y += 32) for (let x = 22; x < w; x += 32) { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); }
  });
}

/** Four walls around the play area, seen from inside (from outside they are see-through). */
function addWalls(group, table, makeTex, height = 110, skirting = 0xf8fafc, baseY = 0) {
  const sides = [
    [table.cx, table.cz - table.hd, 0, table.hw * 2],
    [table.cx, table.cz + table.hd, Math.PI, table.hw * 2],
    [table.cx - table.hw, table.cz, Math.PI / 2, table.hd * 2],
    [table.cx + table.hw, table.cz, -Math.PI / 2, table.hd * 2],
  ];
  const skirt = std(skirting);
  for (const [x, z, ry, len] of sides) {
    const tex = makeTex();
    tex.repeat.set(len / 70, height / 70);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(len, height), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    wall.position.set(x, baseY + height / 2, z);
    wall.rotation.y = ry;
    wall.receiveShadow = true;
    group.add(wall);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(len, 7), skirt);
    board.position.set(x, baseY + 3.5, z);
    board.rotation.y = ry;
    board.translateZ(0.3);
    group.add(board);
  }
}

/** A picture / window on a wall: `side` 0..3 as in addWalls, `u` = -1..1 along the wall. */
function wallPanel(group, table, side, u, y, w, h, tex) {
  const spots = [
    [table.cx + u * table.hw, table.cz - table.hd + 0.6, 0],
    [table.cx - u * table.hw, table.cz + table.hd - 0.6, Math.PI],
    [table.cx - table.hw + 0.6, table.cz - u * table.hd, Math.PI / 2],
    [table.cx + table.hw - 0.6, table.cz + u * table.hd, -Math.PI / 2],
  ];
  const [x, z, ry] = spots[side];
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(w + 6, h + 6), std(0xffffff));
  frame.position.set(x, y, z); frame.rotation.y = ry;
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  pic.position.set(x, y, z); pic.rotation.y = ry; pic.translateZ(0.3);
  group.add(frame, pic);
}
function windowTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#7dd3fc'); sky.addColorStop(1, '#e0f2fe');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    for (const [x, y] of [[30, 30], [80, 50]]) { g.beginPath(); g.arc(x, y, 12, 0, 7); g.arc(x + 14, y + 2, 10, 0, 7); g.fill(); }
    g.fillStyle = '#4ade80'; g.fillRect(0, h - 22, w, 22);
    g.fillStyle = '#f8fafc'; g.fillRect(w / 2 - 3, 0, 6, h); g.fillRect(0, h / 2 - 3, w, 6);
  });
}
function posterTexture(bg, draw) {
  return canvasTex(128, 160, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); draw(g, w, h); });
}

/** White picket fence around the play area (one instanced mesh). */
function addFence(group, table) {
  const pickets = [];
  const step = 9;
  for (let x = -table.hw; x <= table.hw; x += step) pickets.push([table.cx + x, table.cz - table.hd, 0], [table.cx + x, table.cz + table.hd, 0]);
  for (let z = -table.hd + step; z < table.hd; z += step) pickets.push([table.cx - table.hw, table.cz + z, Math.PI / 2], [table.cx + table.hw, table.cz + z, Math.PI / 2]);
  const geo = new THREE.BoxGeometry(5, 22, 1.5);
  geo.translate(0, 11, 0);
  const mesh = new THREE.InstancedMesh(geo, std(0xfafaf9), pickets.length);
  const m = new THREE.Matrix4();
  pickets.forEach(([x, z, r], i) => { m.makeRotationY(r); m.setPosition(x, 0, z); mesh.setMatrixAt(i, m); });
  mesh.castShadow = true;
  group.add(mesh);
  const railMat = std(0xf5f5f4);
  for (const [x, z, len, r] of [[table.cx, table.cz - table.hd, table.hw * 2, 0], [table.cx, table.cz + table.hd, table.hw * 2, 0],
    [table.cx - table.hw, table.cz, table.hd * 2, Math.PI / 2], [table.cx + table.hw, table.cz, table.hd * 2, Math.PI / 2]]) {
    for (const y of [7, 16]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 2, 1), railMat);
      rail.position.set(x, y, z); rail.rotation.y = r;
      group.add(rail);
    }
  }
}

function tree(rand, s = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(5 * s, 8 * s, 70 * s, 10), std(0x6b4423, { roughness: 1 }));
  trunk.position.y = 35 * s;
  g.add(trunk);
  const leaf = std(rand() < 0.5 ? 0x2f7d32 : 0x3f8f2f, { roughness: 0.9, flatShading: true });
  for (const [x, y, z, r] of [[0, 86, 0, 34], [20, 70, 8, 24], [-18, 72, -10, 26], [4, 104, -4, 24], [-6, 72, 20, 22]]) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), leaf);
    m.position.set(x * s, y * s, z * s);
    g.add(m);
  }
  g.rotation.y = rand() * 6;
  return { mesh: g, r: 8 * s, canopy: 36 * s };
}
function bush(rand) {
  const g = new THREE.Group();
  const leaf = std(rand() < 0.5 ? 0x3f8f2f : 0x4d9a2a, { roughness: 0.9, flatShading: true });
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(7 + rand() * 5, 0), leaf);
    m.position.set((rand() - 0.5) * 16, 6 + rand() * 4, (rand() - 0.5) * 16);
    g.add(m);
  }
  if (rand() < 0.5) {
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(1.4, 6, 4), std([0xf43f5e, 0xfacc15, 0xffffff][i % 3]));
      f.position.set((rand() - 0.5) * 18, 10 + rand() * 6, (rand() - 0.5) * 18);
      g.add(f);
    }
  }
  return { mesh: g, r: 12 };
}

/** Trees and bushes all around, outside the play area. */
function ringOfTrees(ctx, gap = 50) {
  const { table, rand } = ctx;
  const spots = [];
  for (let k = 0; k < 26; k++) {
    const side = k % 4, u = rand() * 2 - 1, out = gap + rand() * 70;
    const x = side < 2 ? table.cx + u * (table.hw + 60) : table.cx + (side === 2 ? -1 : 1) * (table.hw + out);
    const z = side < 2 ? table.cz + (side === 0 ? -1 : 1) * (table.hd + out) : table.cz + u * (table.hd + 60);
    spots.push([x, z]);
  }
  spots.forEach(([x, z], k) => {
    const p = k % 3 === 2 ? bush(rand) : tree(rand, 0.9 + rand() * 0.5);
    p.mesh.position.set(x, 0, z);
    shadows(p.mesh);
    ctx.group.add(p.mesh);
  });
}

/** Make a set of materials fade out while a car is underneath (bed, book tunnel…). */
function addCover(ctx, root, under) {
  const mats = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    o.material = list.map((m) => { const c = m.clone(); c.transparent = true; mats.add(c); return c; });
    if (!Array.isArray(o.material) || o.material.length === 1) o.material = o.material[0];
  });
  ctx.covers.push({ mats: [...mats], under, o: 1 });
}

// ======================================================================
// Study Desk: a fallen-open book makes a tunnel; a paper plane circles above
// ======================================================================
function deskExtras(ctx) {
  const { track, group } = ctx;
  const i = Math.round(track.N * 0.47);
  const p = track.pointAt(i), h = track.headingAt(i);
  const W = track.half + 8, H = 30, D = 46;
  const book = new THREE.Group();
  const coverMat = std(0x1d4ed8, { roughness: 0.7 });
  const pageMat = std(0xfafaf9, { roughness: 0.9 });
  const len = Math.hypot(W, H);
  for (const s of [-1, 1]) {
    const cover = new THREE.Mesh(new THREE.BoxGeometry(len, 1.6, D), coverMat);
    cover.position.set((s * W) / 2, H / 2, 0);
    cover.rotation.z = s > 0 ? Math.atan2(H, -W) - Math.PI : Math.atan2(H, W);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(len - 3, 3.5, D - 3), pageMat);
    pages.position.copy(cover.position);
    pages.rotation.z = cover.rotation.z;
    pages.translateY(-2.2);
    book.add(cover, pages);
  }
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, D, 12), coverMat);
  spine.rotation.x = Math.PI / 2; spine.position.y = H + 0.6;
  book.add(spine);
  book.position.set(p.x, 0, p.z);
  book.rotation.y = h;
  shadows(book);
  group.add(book);
  // Solid only at the bottom edges of the covers
  const fx = Math.sin(h), fz = Math.cos(h), nx = Math.cos(h), nz = -Math.sin(h);
  for (const s of [-1, 1]) for (const a of [-18, -6, 6, 18]) {
    ctx.colliders.push({ x: p.x + nx * s * (W + 1) + fx * a, z: p.z + nz * s * (W + 1) + fz * a, r: 2.6 });
  }
  ctx.blocked.push({ x: p.x, z: p.z, r: 34 });
  addCover(ctx, book, (c) => {
    const dx = c.x - p.x, dz = c.z - p.z;
    return Math.abs(dx * fx + dz * fz) < D / 2 + 6 && Math.abs(dx * nx + dz * nz) < W;
  });

  // Paper plane gliding round the room
  const plane = new THREE.Mesh(new THREE.ConeGeometry(4, 14, 3), std(0xffffff, { flatShading: true }));
  plane.scale.set(1, 1, 0.25);
  const holder = new THREE.Group();
  plane.rotation.x = Math.PI / 2;
  holder.add(plane);
  group.add(holder);
  const { cx, cz } = ctx.table;
  ctx.updates.push((t) => {
    const a = t * 0.35;
    holder.position.set(cx + Math.cos(a) * 170, 75 + Math.sin(t * 0.9) * 10, cz + Math.sin(a) * 120);
    holder.rotation.set(0, -a, Math.sin(t * 0.9) * 0.3);
  });
}

// ======================================================================
// Bathroom: an oval bath in the middle, the tap arching over the road
// ======================================================================
function toilet() {
  const g = new THREE.Group();
  const white = glossy(0xffffff);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(16, 11, 30, 20), white);
  bowl.position.y = 15;
  const seat = new THREE.Mesh(new THREE.TorusGeometry(13, 2.5, 8, 24), glossy(0xf1f5f9));
  seat.rotation.x = Math.PI / 2; seat.position.y = 31;
  const tank = new THREE.Mesh(new THREE.BoxGeometry(34, 34, 12), white);
  tank.position.set(0, 44, -18);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(36, 3, 14), white);
  lid.position.set(0, 62, -18);
  const button = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 1, 12), steel());
  button.position.set(0, 64, -18);
  g.add(bowl, seat, tank, lid, button);
  return { mesh: g, r: 20 };
}
function vanity() {
  const g = new THREE.Group();
  const cab = new THREE.Mesh(new THREE.BoxGeometry(70, 50, 30), std(0xe7d3b5, { roughness: 0.7 }));
  cab.position.y = 25;
  const top = new THREE.Mesh(new THREE.BoxGeometry(74, 4, 34), glossy(0xf4f4f5));
  top.position.y = 52;
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(14, 10, 8, 24, 1, true), glossy(0xffffff, { side: THREE.DoubleSide }));
  basin.position.y = 51;
  const tap = new THREE.Mesh(new THREE.TorusGeometry(5, 1, 8, 12, Math.PI), steel(0xe5e7eb));
  tap.position.set(0, 56, -11);
  g.add(cab, top, basin, tap);
  for (const x of [-17, 17]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), steel(0xd1d5db));
    knob.position.set(x, 38, 15.5);
    g.add(knob);
  }
  return { mesh: g, r: 30 };
}
function laundryBasket() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(14, 12, 30, 16, 1, true), std(0xd6b98c, { side: THREE.DoubleSide, roughness: 1 }));
  b.position.y = 15;
  const cloth = new THREE.Mesh(new THREE.SphereGeometry(12, 12, 8), std(0x60a5fa));
  cloth.scale.y = 0.5; cloth.position.y = 28;
  const sock = new THREE.Mesh(new THREE.CapsuleGeometry(2, 10, 4, 8), std(0xf43f5e));
  sock.position.set(10, 30, 4); sock.rotation.z = 1.2;
  g.add(b, cloth, sock);
  return { mesh: g, r: 15 };
}
function plantPot() {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(10, 7, 16, 14), std(0xf8fafc));
  pot.position.y = 8;
  g.add(pot);
  const leaf = std(0x16a34a, { side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const l = new THREE.Mesh(new THREE.ConeGeometry(3, 30, 4), leaf);
    l.position.set(0, 28, 0); l.rotation.set(Math.cos(i) * 0.6, 0, Math.sin(i * 2.3) * 0.6);
    l.translateY(4);
    g.add(l);
  }
  return { mesh: g, r: 11 };
}
function bathMat() {
  const m = new THREE.Mesh(new THREE.BoxGeometry(60, 0.6, 36), std(0x93c5fd, { roughness: 1 }));
  m.position.y = 0.3;
  const g = new THREE.Group();
  g.add(m);
  return { mesh: g, r: 0 };
}
function waterTexture() {
  const t = canvasTex(32, 128, (g, w, h) => {
    g.fillStyle = 'rgba(147,197,253,0.75)'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      g.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.5})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 10 + Math.random() * 20);
    }
  });
  return t;
}

// Bath size: the road runs on the wide rim, between the inner and outer edge.
const BATH = { inX: 178, inZ: 108, outX: 232, outZ: 162, water: -18, floor: -64 };
const inEllipse = (x, z, rx, rz) => (x / rx) ** 2 + (z / rz) ** 2 < 1;

/** A flat ring between two ellipses (the bath rim). */
function ellipseRing(ix, iz, ox, oz, y, mat, n = 96) {
  const pos = [], idx = [];
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    pos.push(c * ix, y, s * iz, c * ox, y, s * oz);
    if (k < n) { const j = k * 2; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

function bathroomExtras(ctx) {
  const { group, rand, table } = ctx;
  const B = BATH;
  const white = glossy(0xffffff, { side: THREE.DoubleSide });
  // The bath: outer side down to the floor, the rim the cars drive on, the inside down to the water
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.96, -B.floor, 64, 1, true), white);
  outer.scale.set(B.outX, 1, B.outZ); outer.position.y = B.floor / 2;
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.97, -B.water + 2, 64, 1, true), white);
  inner.scale.set(B.inX, 1, B.inZ); inner.position.y = B.water / 2 - 1;
  const rim = ellipseRing(B.inX, B.inZ, B.outX, B.outZ, 0, glossy(0xf8fafc));
  const water = new THREE.Mesh(new THREE.CircleGeometry(1, 64), glossy(0x7dd3fc, { transparent: true, opacity: 0.85 }));
  water.rotation.x = -Math.PI / 2; water.scale.set(B.inX - 1, B.inZ - 1, 1); water.position.y = B.water;
  group.add(outer, inner, rim, water);
  for (let k = 0; k < 4; k++) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(7, 10, 8), steel(0xd4af37));
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    foot.position.set(Math.cos(a) * B.outX * 0.85, B.floor + 5, Math.sin(a) * B.outZ * 0.85);
    group.add(foot);
  }
  // Foam and a floating duck
  const foamMat = std(0xffffff, { roughness: 1 });
  for (let k = 0; k < 40; k++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(3 + rand() * 5, 8, 6), foamMat);
    const a = rand() * 6.28, r = Math.sqrt(rand()) * 0.85;
    b.position.set(Math.cos(a) * B.inX * r, B.water, Math.sin(a) * B.inZ * r);
    b.scale.y = 0.45;
    group.add(b);
  }
  const duck = bigDuck(rand).mesh;
  group.add(duck);
  // Falling in: the water inside the rim; falling off: outside the rim
  ctx.pitTest = (x, z) => inEllipse(x, z, B.inX - 2, B.inZ - 2);
  ctx.offEdge = (x, z) => !inEllipse(x, z, B.outX + 1, B.outZ + 1);
  ctx.surface = (x, z, r) => !inEllipse(x, z, B.inX + r, B.inZ + r) && inEllipse(x, z, B.outX - r, B.outZ - r);
  ctx.edgeName = 'bath';

  // The tap on the wall at the -x end, reaching over the road; a waterfall pours into the bath.
  const wallX = table.cx - table.hw;
  const chrome = steel(0xe5e7eb);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 2, 20), chrome);
  plate.rotation.z = Math.PI / 2; plate.position.set(wallX + 1, 44, 0);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, -B.inX - wallX + 10, 16), chrome);
  pipe.rotation.z = Math.PI / 2; pipe.position.set((wallX - B.inX + 10) / 2, 44, 0);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(10, 5, 30), chrome);
  mouth.position.set(-B.inX + 6, 42, 0);
  group.add(plate, pipe, mouth);
  for (const z of [-22, 22]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 5, 12), chrome);
    knob.rotation.z = Math.PI / 2; knob.position.set(wallX + 3, 60, z);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), glossy(z < 0 ? 0xef4444 : 0x3b82f6));
    cap.position.set(wallX + 6, 60, z);
    group.add(knob, cap);
  }
  const wTex = waterTexture();
  wTex.repeat.set(3, 1);
  const fallH = 42 - B.water;
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(26, fallH, 1, 8),
    new THREE.MeshStandardMaterial({ map: wTex, transparent: true, opacity: 0.85, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  // Bend the sheet so it curves out from the spout and drops into the bath
  const fp = fall.geometry.attributes.position;
  for (let k = 0; k < fp.count; k++) {
    const yy = fp.getY(k), u = 0.5 - yy / fallH; // 0 at the top, 1 at the bottom
    fp.setX(k, fp.getX(k)); fp.setZ(k, Math.sin(u * Math.PI * 0.5) * 14);
  }
  fall.geometry.computeVertexNormals();
  fall.rotation.y = Math.PI / 2;
  fall.position.set(-B.inX + 10, B.water + fallH / 2, 0);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(-B.inX + 24, B.water + 0.3, 0);
  group.add(fall, ring);
  const drops = [];
  for (let k = 0; k < 12; k++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(1.1, 6, 4), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    group.add(d); drops.push(d);
  }
  ctx.updates.push((t) => {
    wTex.offset.y = t * 2.2;
    const k = (t * 2) % 1;
    ring.scale.setScalar(6 + k * 22);
    ring.material.opacity = 0.7 * (1 - k);
    drops.forEach((d, n) => {
      const u = (t * 1.5 + n / drops.length) % 1, a = n * 2.4;
      d.position.set(-B.inX + 24 + Math.cos(a) * u * 20, B.water + Math.sin(u * Math.PI) * 12, Math.sin(a) * u * 20);
    });
    duck.position.set(Math.cos(t * 0.2) * B.inX * 0.55, B.water, Math.sin(t * 0.2) * B.inZ * 0.55);
    duck.rotation.y = -t * 0.2 + Math.PI;
  });

  // The room around it, on the floor below
  const Y = B.floor;
  const onFloor = (prop, x, z, ry = 0) => { prop.mesh.position.set(x, Y, z); prop.mesh.rotation.y = ry; group.add(shadows(prop.mesh)); };
  onFloor(toilet(), table.cx + table.hw - 30, table.cz - table.hd + 26, -Math.PI / 2);
  onFloor(vanity(), table.cx - table.hw + 50, table.cz + table.hd - 18, Math.PI);
  onFloor(laundryBasket(), table.cx + table.hw - 22, table.cz + table.hd - 22);
  onFloor(plantPot(), table.cx - table.hw + 18, table.cz - table.hd + 60);
  onFloor(towelStack(), table.cx - table.hw + 50, table.cz - table.hd + 18);
  const mat = bathMat();
  mat.mesh.scale.set(1.3, 1, 1.2);
  onFloor(mat, table.cx + table.hw - 75, table.cz + table.hd - 24);
  addWalls(group, table, () => tileTexture('#f0f9ff', '#bae6fd', 4), 190, 0xe0f2fe, Y);
  wallPanel(group, table, 1, 0.45, 70, 60, 46, canvasTex(64, 64, (g) => { g.fillStyle = '#cbd5e1'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e2e8f0'; g.fillRect(4, 4, 56, 56); })); // mirror
  wallPanel(group, table, 0, 0.1, 80, 60, 56, windowTexture());
  // Shampoo and soap at the corners of the rim
  for (const [a, c] of [[0.6, 0xec4899], [0.75, 0x22c55e], [2.5, 0xf59e0b], [3.9, 0x8b5cf6], [5.4, 0x14b8a6]]) {
    const r = 0.5, x = Math.cos(a) * (B.inX + (B.outX - B.inX) * r), z = Math.sin(a) * (B.inZ + (B.outZ - B.inZ) * r);
    if (ctx.track.clearance(x, z) < ctx.track.half + 6) continue;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, 14, 12), glossy(c));
    b.position.set(x, 7, z);
    group.add(b);
  }
}

// ======================================================================
// Kids' Bedroom: walls, a window, posters, and a bed the road goes under
// ======================================================================
function bedroomExtras(ctx) {
  const { group, track, table } = ctx;
  // The road sample closest to the top wall: the bed stands over it, headboard against that wall.
  let best = 0;
  for (let i = 0; i < track.N; i++) if (track.pz[i] < track.pz[best]) best = i;
  const p = track.pointAt(best);
  const wallZ = table.cz - table.hd;
  const L = 190, Wd = 104;
  const bx = p.x, bz = wallZ + L / 2 + 1;
  const bed = new THREE.Group();
  const wood = std(0xd6b98c, { roughness: 0.7 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(Wd, 8, L), wood);
  frame.position.y = 28;
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(Wd - 6, 14, L - 6), std(0xffffff));
  mattress.position.y = 39;
  const dTex = duvetTexture(); dTex.repeat.set(2, 2);
  const duvet = new THREE.Mesh(new THREE.BoxGeometry(Wd + 2, 4, L * 0.65), new THREE.MeshStandardMaterial({ map: dTex, roughness: 0.9 }));
  duvet.position.set(0, 47, L * 0.16);
  const side = new THREE.Mesh(new THREE.BoxGeometry(Wd + 3, 16, L * 0.65), new THREE.MeshStandardMaterial({ map: dTex, roughness: 0.9 }));
  side.position.set(0, 40, L * 0.16); side.scale.set(1, 1, 0.999);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(60, 9, 30), std(0xfce7f3));
  pillow.position.set(0, 50, -L / 2 + 24);
  const head = new THREE.Mesh(new THREE.BoxGeometry(Wd + 8, 80, 6), wood);
  head.position.set(0, 40, -L / 2 + 2);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(Wd + 8, 40, 5), wood);
  foot.position.set(0, 26, L / 2 - 2);
  bed.add(frame, mattress, side, duvet, pillow, head, foot);
  const legs = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(6, 24, 6), wood);
    leg.position.set(sx * (Wd / 2 - 4), 12, sz * (L / 2 - 4));
    bed.add(leg);
    legs.push([bx + sx * (Wd / 2 - 4), bz + sz * (L / 2 - 4)]);
  }
  bed.position.set(bx, 0, bz);
  shadows(bed);
  group.add(bed);
  for (const [x, z] of legs) ctx.colliders.push({ x, z, r: 4 });
  ctx.blocked.push({ x: bx, z: bz, hw: Wd / 2 + 4, hd: L / 2 + 4 });
  addCover(ctx, bed, (c) => Math.abs(c.x - bx) < Wd / 2 + 4 && Math.abs(c.z - bz) < L / 2 + 4);

  addWalls(group, table, () => wallpaperTexture('#e9d5ff', '#ddd6fe'), 130, 0xffffff);
  wallPanel(group, table, 1, 0.2, 80, 70, 56, windowTexture());
  wallPanel(group, table, 2, -0.3, 70, 40, 52, posterTexture('#1e3a8a', (g, w, h) => {
    g.fillStyle = '#facc15'; for (let i = 0; i < 20; i++) g.fillRect(Math.random() * w, Math.random() * h, 3, 3);
    g.fillStyle = '#f97316'; g.beginPath(); g.arc(w / 2, h / 2, 26, 0, 7); g.fill();
    g.strokeStyle = '#fde68a'; g.lineWidth = 4; g.beginPath(); g.ellipse(w / 2, h / 2, 46, 12, -0.3, 0, 7); g.stroke();
  }));
  wallPanel(group, table, 3, 0.25, 70, 46, 46, posterTexture('#fef3c7', (g, w) => {
    g.fillStyle = '#ef4444'; g.fillRect(14, 70, 100, 34);
    g.fillStyle = '#111'; for (const x of [34, 94]) { g.beginPath(); g.arc(x, 108, 14, 0, 7); g.fill(); }
    g.fillStyle = '#93c5fd'; g.fillRect(40, 52, 50, 22);
    g.fillStyle = '#111'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.fillText('VROOM!', w / 2, 30);
  }));
  // A toy shelf in a corner
  const shelf = new THREE.Group();
  for (const y of [0, 30, 60]) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(60, 3, 22), std(0xffffff));
    board.position.y = y + 1.5;
    shelf.add(board);
  }
  for (const x of [-29, 29]) { const s = new THREE.Mesh(new THREE.BoxGeometry(3, 64, 22), std(0xffffff)); s.position.set(x, 32, 0); shelf.add(s); }
  for (let k = 0; k < 6; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(7, 7, 7), std(TOY[k % TOY.length]));
    b.position.set(-20 + k * 8, 33 + 3.5 + (k % 2) * 30, 0);
    shelf.add(b);
  }
  ctx.placeNear({ mesh: shelf, r: 22 }, table.cx + table.hw - 34, table.cz + table.hd - 14, Math.PI);
}

// ======================================================================
// Science Lab: Tesla coils that zap the road, unstable flasks that blow up,
// a slime puddle, spills and bubbling beakers
// ======================================================================
function teslaCoil() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(6, 7, 4, 16), std(0x1f2937));
  base.position.y = 2;
  const coil = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 24, 16), std(0xb45309, { metalness: 0.7, roughness: 0.35 }));
  coil.position.y = 16;
  const top = new THREE.Mesh(new THREE.TorusGeometry(5, 1.8, 10, 20), steel(0xd1d5db));
  top.rotation.x = Math.PI / 2; top.position.y = 30;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(3, 14, 10), new THREE.MeshStandardMaterial({ color: 0xc4b5fd, emissive: 0x7c3aed, emissiveIntensity: 0.2 }));
  ball.position.y = 32;
  g.add(base, coil, top, ball);
  return { mesh: g, r: 7, ball };
}
function labExtras(ctx) {
  const { group, track, rand } = ctx;
  // --- Tesla coils across the road ---
  const iz = Math.round(track.N * 0.62);
  const zc = track.pointAt(iz);
  const a = track.pointAt(iz, track.half + 11), b = track.pointAt(iz, -track.half - 11);
  const coils = [a, b].map((q) => {
    const c = teslaCoil();
    c.mesh.position.set(q.x, 0, q.z);
    shadows(c.mesh);
    group.add(c.mesh);
    ctx.colliders.push({ x: q.x, z: q.z, r: 7 });
    return c;
  });
  const zap = pulse(3.6, 0.7, 7);
  const boltMat = new THREE.LineBasicMaterial({ color: 0xe9d5ff });
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(3 * 16), 3));
  const bolt = new THREE.Line(boltGeo, boltMat);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.35, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), glowMat);
  glow.scale.set(track.half + 4, 6, track.half + 4);
  glow.position.set(zc.x, 2, zc.z);
  group.add(bolt, glow);
  ctx.hazards.push({ kind: 'zap', x: zc.x, z: zc.z, r: track.half + 3, at: zap.at });

  // --- Unstable flasks that blow up now and then ---
  const booms = [0.2, 0.84].map((f, k) => {
    const i = Math.round(track.N * f);
    const q = track.pointAt(i, (k ? -1 : 1) * (track.half + 9));
    const flask = LAB_PROPS.flask(rand).mesh;
    flask.scale.setScalar(1.4);
    flask.position.set(q.x, 0, q.z);
    group.add(shadows(flask));
    ctx.colliders.push({ x: q.x, z: q.z, r: 5 });
    const fire = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff7a18, transparent: true, opacity: 0.8, depthWrite: false }));
    fire.position.set(q.x, 4, q.z);
    group.add(fire);
    const timer = pulse(5.5 + k * 1.3, 0.35, 20 + k);
    ctx.hazards.push({ kind: 'boom', x: q.x, z: q.z, r: 25, at: timer.at });
    return { flask, fire, timer, q };
  });

  // --- Slime puddle on the road (slippery) ---
  const is = Math.round(track.N * 0.35);
  const sp = track.pointAt(is, 4);
  const slime = new THREE.Mesh(new THREE.CircleGeometry(9, 20), glossy(0x84cc16, { transparent: true, opacity: 0.8, emissive: 0x3f6212, emissiveIntensity: 0.4 }));
  slime.rotation.x = -Math.PI / 2; slime.position.set(sp.x, 0.13, sp.z); slime.scale.set(1, 0.7, 1);
  group.add(slime);
  ctx.hazards.push({ kind: 'slime', x: sp.x, z: sp.z, r: 8, at: (t) => Math.floor(t * 2) });

  // --- Spills off the road and bubbling beakers ---
  for (let k = 0; k < 10; k++) {
    for (let tries = 0; tries < 30; tries++) {
      const x = ctx.table.cx + (rand() - 0.5) * ctx.table.hw * 1.9, z = ctx.table.cz + (rand() - 0.5) * ctx.table.hd * 1.9;
      if (track.clearance(x, z) < track.half + 12) continue;
      const s = new THREE.Mesh(new THREE.CircleGeometry(5 + rand() * 7, 16), glossy(LIQUID[k % LIQUID.length], { transparent: true, opacity: 0.7, depthWrite: false }));
      s.rotation.x = -Math.PI / 2; s.position.set(x, 0.1, z); s.scale.set(1, 0.6 + rand() * 0.4, 1);
      group.add(s);
      break;
    }
  }
  const bubbles = [];
  for (let k = 0; k < 3; k++) {
    const c = LIQUID[k];
    const g = new THREE.Group();
    const beaker = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 18, 18, 1, true), glass());
    beaker.position.y = 9;
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 12, 18), std(c, { emissive: c, emissiveIntensity: 0.3, transparent: true, opacity: 0.85 }));
    liquid.position.y = 6;
    g.add(liquid, beaker);
    const bs = [];
    for (let n = 0; n < 6; n++) { const bb = new THREE.Mesh(new THREE.SphereGeometry(1.2, 6, 4), std(c, { transparent: true, opacity: 0.8 })); g.add(bb); bs.push(bb); }
    if (ctx.placeFree({ mesh: g, r: 9 })) bubbles.push(bs);
  }

  ctx.updates.push((t) => {
    // Coils: charge up (glow) and then a bolt across the road
    const on = zap.at(t) >= 0;
    const since = zap.since(t);
    const charge = on ? 1 : since < 0 && since > -1 ? 1 + since : 0;
    for (const c of coils) c.ball.material.emissiveIntensity = 0.2 + charge * 2.5;
    bolt.visible = on;
    glow.visible = on;
    if (on) {
      const pos = boltGeo.attributes.position.array;
      const seed = Math.floor(t * 24);
      for (let n = 0; n < 16; n++) {
        const u = n / 15, j = n === 0 || n === 15 ? 0 : 1;
        pos[n * 3] = a.x + (b.x - a.x) * u + (hash01(seed * 31 + n, 1) - 0.5) * 8 * j;
        pos[n * 3 + 1] = 32 - Math.sin(u * Math.PI) * 26 + (hash01(seed * 17 + n, 2) - 0.5) * 6 * j;
        pos[n * 3 + 2] = a.z + (b.z - a.z) * u + (hash01(seed * 13 + n, 3) - 0.5) * 8 * j;
      }
      boltGeo.attributes.position.needsUpdate = true;
      glowMat.opacity = 0.2 + hash01(seed, 4) * 0.3;
    }
    // Flasks: shake before, then a fireball
    for (const bm of booms) {
      const s = bm.timer.since(t);
      bm.flask.rotation.z = s > -1.2 && s < 0 ? Math.sin(t * 60) * 0.08 * (1.2 + s) : 0;
      const k = s >= 0 && s < 0.9 ? s / 0.9 : -1;
      bm.fire.visible = k >= 0;
      if (k >= 0) { bm.fire.scale.setScalar(4 + k * 18); bm.fire.material.opacity = 0.85 * (1 - k); bm.fire.material.color.setHSL(0.08 - k * 0.06, 1, 0.55 - k * 0.2); }
    }
    // Bubbles rising in the beakers
    bubbles.forEach((bs, k) => bs.forEach((bb, n) => {
      const u = (t * 0.6 + n / bs.length + k * 0.3) % 1;
      bb.position.set(Math.cos(n * 2.1) * 4, 2 + u * 13, Math.sin(n * 2.1) * 4);
      bb.scale.setScalar(0.5 + u);
    }));
    slime.scale.set(1 + Math.sin(t * 2) * 0.05, 0.7 + Math.cos(t * 1.7) * 0.05, 1);
  });
}

// ======================================================================
// Picnic: on the grass, trees all around, lots of food and things
// ======================================================================
const PICNIC_MORE = {
  thermos() {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 16, 14), std(0x0ea5e9, { metalness: 0.4, roughness: 0.3 }));
    b.position.y = 8;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 4, 14), std(0x1f2937));
    cap.position.y = 18;
    g.add(b, cap);
    return { mesh: g, r: 4 };
  },
  frisbee(rand) {
    const g = new THREE.Group();
    const f = new THREE.Mesh(new THREE.CylinderGeometry(9, 8, 1.6, 24), glossy([0xf97316, 0x22c55e, 0xa855f7][Math.floor(rand() * 3)]));
    f.position.y = 0.8;
    g.add(f);
    return { mesh: g, r: 9 };
  },
  sunglasses() {
    const g = new THREE.Group();
    for (const x of [-3.5, 3.5]) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 0.6, 16), glossy(0x111827));
      l.position.set(x, 0.6, 0);
      g.add(l);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2, 0.6, 0.6), std(0x111827));
    bridge.position.y = 0.6;
    g.add(bridge);
    return { mesh: g, r: 7 };
  },
  cheese() {
    const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 5, 3, 1, false, 0, Math.PI / 2.2), std(0xfacc15));
    c.position.y = 2.5;
    g.add(c);
    return { mesh: g, r: 6 };
  },
  bread() {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(4, 10, 4, 10), std(0xd97706));
    b.rotation.z = Math.PI / 2; b.position.y = 4;
    g.add(b);
    return { mesh: g, r: 8 };
  },
  napkin(rand) {
    const g = new THREE.Group();
    const n = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 12), std(0xffffff));
    n.position.y = 0.2; n.rotation.y = rand();
    g.add(n);
    return { mesh: g, r: 0 };
  },
};
function beachBall() {
  const g = new THREE.Group();
  const cols = [0xef4444, 0xffffff, 0x3b82f6, 0xffffff, 0xfacc15, 0xffffff];
  cols.forEach((c, i) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 12, (i / 6) * Math.PI * 2, Math.PI / 3), glossy(c));
    s.position.y = 10;
    g.add(s);
  });
  return { mesh: g, r: 10 };
}
function cooler() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(34, 22, 22), std(0x2563eb));
  b.position.y = 11;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(36, 4, 24), std(0xffffff));
  lid.position.y = 24;
  g.add(b, lid);
  g.rotation.y = 0.5;
  return { mesh: g, r: 20 };
}
function sunhat() {
  const g = new THREE.Group();
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 1, 24), std(0xfde68a));
  brim.position.y = 0.5;
  const crown = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(0xfde68a));
  crown.position.y = 1;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(8.1, 8.1, 2, 20, 1, true), std(0xec4899));
  band.position.y = 2;
  g.add(brim, crown, band);
  return { mesh: g, r: 16 };
}
function picnicExtras(ctx) {
  ringOfTrees(ctx, 70);
  // Wild flowers in the grass around the blanket
  const { table, rand, group } = ctx;
  const n = 260;
  const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(1.4, 6, 4), std(0xffffff), n);
  const m = new THREE.Matrix4();
  let k = 0;
  for (let tries = 0; tries < 3000 && k < n; tries++) {
    const x = table.cx + (rand() - 0.5) * (table.hw * 2 + 400), z = table.cz + (rand() - 0.5) * (table.hd * 2 + 400);
    if (Math.abs(x - table.cx) < table.hw - 40 && Math.abs(z - table.cz) < table.hd - 40) continue; // not on the blanket
    m.makeTranslation(x, 1.2, z);
    fl.setMatrixAt(k, m);
    fl.setColorAt(k, new THREE.Color([0xf43f5e, 0xfacc15, 0xffffff, 0xa855f7][k % 4]));
    k++;
  }
  fl.count = k;
  group.add(fl);
}

// ======================================================================
// Garden: on the grass inside a fence, a pond you can drive into, trees
// ======================================================================
function gardenExtras(ctx) {
  const { group, track, table, rand } = ctx;
  addFence(group, table);
  ringOfTrees(ctx, 45);
  // Find a spot for the pond: right next to the road, not near another part of it.
  const R = 42;
  let pond = null;
  for (const f of [0.3, 0.45, 0.6, 0.75, 0.15, 0.9, 0.38, 0.52, 0.68]) {
    const i = Math.round(track.N * f);
    for (const s of [1, -1]) {
      const c = track.pointAt(i, s * (track.half + 6 + R));
      if (Math.abs(c.x - table.cx) > table.hw - R - 8 || Math.abs(c.z - table.cz) > table.hd - R - 8) continue;
      if (track.clearance(c.x, c.z) < track.half + 6 + R - 1) continue;
      pond = c; break;
    }
    if (pond) break;
  }
  if (pond) {
    ctx.pits.push({ x: pond.x, z: pond.z, r: R });
    ctx.blocked.push({ x: pond.x, z: pond.z, r: R + 6 });
    const water = new THREE.Mesh(new THREE.CircleGeometry(R, 40), glossy(0x0ea5e9, { transparent: true, opacity: 0.85, emissive: 0x075985, emissiveIntensity: 0.25 }));
    water.rotation.x = -Math.PI / 2; water.position.set(pond.x, 0.12, pond.z);
    const bank = new THREE.Mesh(new THREE.RingGeometry(R, R + 3, 40), std(0x6b4f2a, { roughness: 1 }));
    bank.rotation.x = -Math.PI / 2; bank.position.set(pond.x, 0.1, pond.z);
    group.add(water, bank);
    // Lily pads drifting slowly
    const pads = [];
    for (let k = 0; k < 6; k++) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(5 + rand() * 3, 14, 0.3, Math.PI * 1.85), std(0x4d7c0f, { side: THREE.DoubleSide }));
      pad.rotation.x = -Math.PI / 2;
      group.add(pad);
      pads.push([pad, rand() * 6, 0.3 + rand() * 0.5]);
      if (k === 2) {
        const flower = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), std(0xf9a8d4));
        flower.scale.y = 0.6; flower.position.z = 1;
        pad.add(flower);
      }
    }
    // Stones and reeds on the side away from the road
    const away = Math.atan2(pond.z - track.pointAt(track.nearest(pond.x, pond.z).idx).z, pond.x - track.pointAt(track.nearest(pond.x, pond.z).idx).x);
    for (let k = 0; k < 9; k++) {
      const a = away + (k / 8 - 0.5) * 2.6;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(4 + rand() * 3, 0), std(0x9ca3af, { roughness: 0.9 }));
      st.position.set(pond.x + Math.cos(a) * (R + 4), 2, pond.z + Math.sin(a) * (R + 4));
      st.scale.y = 0.6;
      group.add(st);
      if (k % 2) {
        for (let n = 0; n < 4; n++) {
          const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 18 + rand() * 8, 5), std(0x4d7c0f));
          reed.position.set(st.position.x + (rand() - 0.5) * 6, 10, st.position.z + (rand() - 0.5) * 6);
          reed.rotation.z = (rand() - 0.5) * 0.3;
          group.add(reed);
        }
      }
    }
    ctx.updates.push((t) => {
      pads.forEach(([pad, ph, sp], k) => {
        const a = ph + t * 0.05 * sp;
        const r = R * (0.35 + 0.4 * ((k * 0.37) % 1));
        pad.position.set(pond.x + Math.cos(a) * r, 0.25, pond.z + Math.sin(a) * r);
        pad.rotation.z = a;
      });
    });
  }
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
    edge: DESK_EDGE, props: DESK_PROPS, extra: deskExtras,
    scatter: { geo: () => new THREE.TorusGeometry(1.3, 0.18, 4, 14), mat: () => steel(0xcbd5e1), count: 140, rot: true, y: 0.2, scale: [1.7, 1, 0.8] },
  },
  bathroom: {
    sky: 0xe0f2fe,
    noTop: true, floorY: BATH.floor, boundsMargin: 6,
    floor: () => tileTexture('#e0f2fe', '#94a3b8'),
    floorRepeat: 60,
    bigs: [],
    extra: bathroomExtras,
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
    ground: true, boundsMargin: 45,
    surface: () => ginghamTexture(), surfaceRepeat: 60,
    floor: () => grassTexture(),
    floorRepeat: 50,
    bigs: [basket, watermelon, cakePlate, jug, cooler, beachBall, sunhat, basket],
    edge: [...PICNIC_EDGE, 'thermos', 'frisbee', 'sunglasses', 'cheese', 'bread', 'napkin', 'thermos', 'cheese'],
    props: { ...PICNIC_PROPS, ...PICNIC_MORE },
    extra: picnicExtras,
    scatter: { geo: () => new THREE.BoxGeometry(0.9, 0.5, 0.7), mat: () => std(0xd6a464), count: 160, rot: false, y: 0.25 },
  },
  bedroom: {
    sky: 0xede9fe,
    ground: true, boundsMargin: 30,
    surface: () => speckleTexture('#93c5fd', ['#7fb5f5', '#a5cffb', '#bfdbfe'], 6000, 2), surfaceRepeat: 70,
    floor: () => woodTexture('#c9995f'),
    floorRepeat: 12,
    extra: bedroomExtras,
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
    edge: LAB_EDGE, props: LAB_PROPS, extra: labExtras,
    scatter: { geo: () => new THREE.SphereGeometry(0.7, 8, 6), mat: () => glass(0x93c5fd), count: 120, rot: false, y: 0.7 },
  },
  garden: {
    sky: 0xbfe3f5,
    ground: true, boundsMargin: 20,
    floor: () => grassTexture('#5a8f1a'),
    floorRepeat: 50,
    extra: gardenExtras,
    bigs: [gnome, wateringCan, birdbath, stump, gnome],
    edge: GARDEN_EDGE, props: GARDEN_PROPS,
    scatter: { geo: () => new THREE.CircleGeometry(1.3, 6), mat: () => std(0xffffff, { side: THREE.DoubleSide }), count: 200, rot: true, y: 0.15, flat: true, colors: [0xf59e0b, 0xb45309, 0xeab308, 0x84cc16] },
    animals: true,
  },
};

/**
 * Builds the play surface (a table above the floor, or the floor itself), walls/fences,
 * the props and the track's special scenery. Everything goes into one group so the track can be swapped.
 * Returns { group, colliders, table, floorY, sky, ground, pits, hazards, update(t), updateCovers(cars, dt) }.
 * `table` is the play area: falling off it on table tracks, walls / fences on floor tracks.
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
  const area = {
    cx: (minX + maxX) / 2,
    cz: (minZ + maxZ) / 2,
    hw: (maxX - minX) / 2 + margin,
    hd: (maxZ - minZ) / 2 + margin,
  };
  const ground = !!theme.ground;
  const extraM = theme.boundsMargin || 0;
  const table = { cx: area.cx, cz: area.cz, hw: area.hw + extraM, hd: area.hd + extraM };

  const floorY = ground ? 0 : theme.floorY ?? FLOOR_Y;
  if (theme.noTop) {
    // The track's own scenery is the surface (the bath)
  } else if (!ground) {
    // Table top, legs, and the floor far below
    const wood = theme.surface(table);
    if (!theme.stretch) wood.repeat.set(table.hw / (theme.surfaceRepeat || 120), table.hd / (theme.surfaceRepeat || 120));
    const top = new THREE.Mesh(new THREE.BoxGeometry(table.hw * 2, 8, table.hd * 2), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.7 }));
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
  } else if (theme.surface) {
    // A rug / blanket under the track
    const tex = theme.surface(area);
    tex.repeat.set(area.hw / (theme.surfaceRepeat || 120), area.hd / (theme.surfaceRepeat || 120));
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(area.hw * 2, area.hd * 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(area.cx, 0.02, area.cz);
    rug.receiveShadow = true;
    scene.add(rug);
  }

  // Floor
  const ft = theme.floor();
  ft.repeat.set(theme.floorRepeat, theme.floorRepeat);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.8 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(table.cx, floorY, table.cz);
  floor.receiveShadow = true;
  scene.add(floor);

  const blocked = []; // places props must avoid: circles {x,z,r} or boxes {x,z,hw,hd}
  const pits = [];
  const inBlocked = (x, z, r) => blocked.some((b) => (b.hw != null
    ? Math.abs(x - b.x) < b.hw + r && Math.abs(z - b.z) < b.hd + r
    : Math.hypot(x - b.x, z - b.z) < b.r + r));
  const place = (prop, x, z, rotY) => {
    prop.mesh.position.set(x, 0, z);
    if (rotY != null) prop.mesh.rotation.y = rotY;
    shadows(prop.mesh);
    scene.add(prop.mesh);
    if (prop.r) colliders.push({ x, z, r: prop.r });
  };
  const free = (x, z, r, gap) => {
    if (Math.abs(x - table.cx) > table.hw - r - 4 || Math.abs(z - table.cz) > table.hd - r - 4) return false;
    if (ctx.surface && !ctx.surface(x, z, r)) return false;
    if (track.clearance(x, z) < track.half + r + gap) return false;
    if (inBlocked(x, z, r)) return false;
    return colliders.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + r + 2);
  };

  // Special scenery for this track (tunnels, bath, bed, pond, lab hazards…)
  const ctx = {
    group, track, table, area, rand, colliders, blocked, pits, hazards: [], covers: [], updates: [],
    placeNear: (prop, x, z, rotY) => { if (free(x, z, prop.r, 4)) { place(prop, x, z, rotY); return true; } return false; },
    placeFree: (prop) => {
      for (let tries = 0; tries < 300; tries++) {
        const x = table.cx + (rand() - 0.5) * table.hw * 2, z = table.cz + (rand() - 0.5) * table.hd * 2;
        if (free(x, z, prop.r, 8)) { place(prop, x, z); return true; }
      }
      return false;
    },
  };
  theme.extra?.(ctx);
  colliders.push(...track.extraColliders);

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
    if (track.elevAt(i) > 0.5) continue; // not along a bridge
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
    if (track.clearance(x, z) < track.half + 5 || inBlocked(x, z, 1)) continue;
    if (ctx.surface && !ctx.surface(x, z, 1)) continue;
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

  // Moving things (animals, water, lab hazards…): positions depend only on the race clock,
  // so the host and every phone showing the race agree without sending them.
  const animals = theme.animals ? addAnimals(group, track, colliders, rand) : null;
  const update = (t) => { animals?.(t); for (const u of ctx.updates) u(t); };
  update(0);

  // Covers (bed, book tunnel) fade while a car is underneath, so you can still see it.
  const updateCovers = (cars, dt) => {
    for (const c of ctx.covers) {
      const target = cars.some((car) => c.under(car)) ? 0.25 : 1;
      c.o += (target - c.o) * Math.min(1, dt * 8);
      for (const mat of c.mats) { mat.opacity = c.o; mat.depthWrite = c.o > 0.95; }
    }
  };

  // Water you can drive into: round ponds, or the inside of the bath
  const inPit = (x, z) => (ctx.pitTest && ctx.pitTest(x, z)) || pits.some((w) => Math.hypot(x - w.x, z - w.z) < w.r - 2);
  return {
    group, colliders, table, floorY, sky: theme.sky, ground,
    pits, inPit, offEdge: ctx.offEdge || null, edgeName: ctx.edgeName || 'table',
    hazards: ctx.hazards.length ? ctx.hazards : null, update, updateCovers,
  };
}
