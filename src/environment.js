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

function woodTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#b5824e';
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
    g.fillStyle = 'rgba(60,30,10,0.55)';
    for (let y = 0; y < h; y += 128) g.fillRect(0, y, w, 3);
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

/**
 * Builds the table, the floor far below, and the breakfast props.
 * Returns { colliders: [{x,z,r}], table: {cx, cz, hw, hd} }.
 */
export function buildKitchen(scene, track) {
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
  const wood = woodTexture();
  wood.repeat.set(table.hw / 120, table.hd / 120);
  const woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.7 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(table.hw * 2, 8, table.hd * 2), woodMat);
  top.position.set(table.cx, -4, table.cz);
  top.receiveShadow = true;
  scene.add(top);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(16, -FLOOR_Y - 8, 16), legMat);
    leg.position.set(table.cx + sx * (table.hw - 20), (FLOOR_Y - 8) / 2, table.cz + sz * (table.hd - 20));
    scene.add(leg);
  }

  // Floor
  const ft = floorTexture();
  ft.repeat.set(40, 40);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.5 }));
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
  const bigs = [bowl, toaster, jamJar, bowl, jamJar];
  for (const make of bigs) {
    const prop = make();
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
      const kind = EDGE_PROPS[Math.floor(rand() * EDGE_PROPS.length)];
      const prop = PROPS[kind](rand);
      const off = track.half + 4 + prop.r + rand() * 6;
      const p = track.pointAt(i, side * off);
      if (free(p.x, p.z, prop.r, 3)) place(prop, p.x, p.z);
    }
  }

  // Loose cereal rings scattered on the table (decoration only)
  const ringGeo = new THREE.TorusGeometry(1, 0.45, 6, 12);
  const rings = new THREE.InstancedMesh(ringGeo, std(0xe9a23b), 220);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let n = 0;
  for (let tries = 0; tries < 2000 && n < 220; tries++) {
    const x = table.cx + (rand() - 0.5) * table.hw * 2;
    const z = table.cz + (rand() - 0.5) * table.hd * 2;
    if (track.clearance(x, z) < track.half + 5) continue;
    e.set(Math.PI / 2, 0, rand() * 3);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, 0.45, z), q, new THREE.Vector3(1, 1, 1));
    rings.setMatrixAt(n++, m);
  }
  rings.count = n;
  rings.castShadow = true;
  scene.add(rings);

  return { colliders, table, floorY: FLOOR_Y };
}
