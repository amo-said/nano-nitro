import * as THREE from 'three';

// Circuits. Points are (x, z) on the surface; 1 unit ≈ 1 cm.
// `scene` picks the scenery in environment.js, `music` the theme in music.js.
export const TRACKS = [
  {
    id: 'breakfast', name: 'Breakfast Table', scene: 'breakfast', music: 'breakfast', width: 26,
    kerb: ['#e11d2e', '#ffffff'],
    points: [
      [-200, -120], [-60, -140], [80, -130], [190, -100], [230, -20],
      [190, 50], [100, 60], [40, 20], [-30, 40], [-40, 110],
      [40, 160], [160, 170], [200, 240], [60, 265], [-120, 250],
      [-220, 190], [-250, 80], [-240, -40],
    ],
  },
  {
    id: 'desk', name: 'Study Desk', scene: 'desk', music: 'desk', width: 26,
    kerb: ['#2563eb', '#ffffff'],
    points: [
      [-220, -130], [0, -150], [200, -140], [255, -60], [200, 0], [70, 5], [25, 60], [85, 115],
      [220, 120], [255, 200], [160, 255], [-40, 245], [-140, 200], [-95, 110], [-165, 40], [-250, 20], [-262, -70],
    ],
  },
  {
    id: 'workshop', name: 'Workshop Bench', scene: 'workshop', music: 'workshop', width: 26,
    kerb: ['#facc15', '#1f2937'],
    points: [
      [-240, -100], [-80, -150], [100, -150], [230, -110], [262, 0], [200, 90], [100, 60], [30, 110],
      [70, 185], [180, 200], [225, 250], [150, 292], [0, 282], [-140, 265], [-220, 215], [-165, 130], [-255, 45],
    ],
  },
  {
    id: 'bathroom', name: 'Bathroom Counter', scene: 'bathroom', music: 'bathroom', width: 26,
    kerb: ['#38bdf8', '#ffffff'],
    points: [
      [-230, -120], [-50, -150], [150, -140], [250, -80], [240, 30], [150, 60], [80, 20], [0, 50], [-20, 130],
      [60, 190], [200, 180], [250, 250], [150, 290], [-60, 285], [-200, 250], [-260, 160], [-190, 80], [-250, 0],
    ],
  },
  {
    id: 'pool', name: 'Pool Table', scene: 'pool', music: 'pool', width: 26,
    kerb: ['#78350f', '#fef3c7'],
    points: [
      [-260, -60], [-200, -130], [0, -140], [200, -130], [260, -50], [260, 60], [200, 130], [75, 140], [0, 65],
      [-75, 140], [-200, 130], [-260, 60],
    ],
  },
  {
    id: 'picnic', name: 'Picnic Blanket', scene: 'picnic', music: 'picnic', width: 26,
    kerb: ['#dc2626', '#fef9c3'],
    points: [
      [-240, -110], [-100, -160], [60, -120], [120, -40], [220, -60], [270, 30], [220, 120], [100, 110], [40, 180],
      [150, 235], [110, 292], [-10, 290], [-120, 240], [-110, 150], [-200, 110], [-270, 20],
    ],
  },
  {
    id: 'bedroom', name: "Kids' Bedroom", scene: 'bedroom', music: 'bedroom', width: 26,
    kerb: ['#f472b6', '#a3e635'],
    points: [
      [-250, -130], [0, -150], [240, -130], [260, -40], [150, -20], [150, 50], [260, 80], [250, 200], [130, 260],
      [-20, 250], [-40, 160], [-120, 130], [-150, 230], [-250, 210], [-270, 60],
    ],
  },
  {
    id: 'lab', name: 'Science Lab', scene: 'lab', music: 'lab', width: 26,
    kerb: ['#22c55e', '#111827'],
    points: [
      [-240, -120], [-60, -150], [60, -90], [180, -150], [260, -60], [200, 30], [260, 120], [200, 220], [95, 250],
      [10, 155], [-75, 250], [-180, 260], [-250, 180], [-170, 90], [-260, 10],
    ],
  },
  {
    id: 'garden', name: 'Garden', scene: 'garden', music: 'garden', width: 26,
    kerb: ['#65a30d', '#fefce8'],
    points: [
      [-250, -110], [-60, -160], [120, -150], [250, -90], [230, 10], [120, 0], [60, 70], [150, 140], [250, 170],
      [230, 270], [60, 285], [-80, 250], [-60, 160], [-160, 120], [-260, 50],
    ],
  },
];
export const KITCHEN_TRACK = TRACKS[0];
export const trackById = (id) => TRACKS.find((t) => t.id === id) || TRACKS[0];

const SAMPLE_SPACING = 2;

export class Track {
  constructor(def) {
    this.def = def;
    this.width = def.width;
    this.half = def.width / 2;

    const curve = new THREE.CatmullRomCurve3(
      def.points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal',
    );
    this.length = curve.getLength();
    const N = Math.round(this.length / SAMPLE_SPACING);
    this.N = N;
    const pts = curve.getSpacedPoints(N); // N + 1 points, last == first

    this.px = new Float32Array(N);
    this.pz = new Float32Array(N);
    this.tx = new Float32Array(N); // unit tangent
    this.tz = new Float32Array(N);
    this.nx = new Float32Array(N); // unit normal (to the left)
    this.nz = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      this.px[i] = pts[i].x;
      this.pz[i] = pts[i].z;
    }
    for (let i = 0; i < N; i++) {
      const a = (i - 1 + N) % N, b = (i + 1) % N;
      let dx = this.px[b] - this.px[a], dz = this.pz[b] - this.pz[a];
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
      this.tx[i] = dx; this.tz[i] = dz;
      this.nx[i] = dz; this.nz[i] = -dx;
    }

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < N; i++) {
      minX = Math.min(minX, this.px[i]); maxX = Math.max(maxX, this.px[i]);
      minZ = Math.min(minZ, this.pz[i]); maxZ = Math.max(maxZ, this.pz[i]);
    }
    this.bounds = { minX, maxX, minZ, maxZ };

    this.group = new THREE.Group();
    this.buildMeshes();
  }

  /** Heading angle (car convention: forward = (sin h, cos h)) at sample i. */
  headingAt(i) {
    i = ((i % this.N) + this.N) % this.N;
    return Math.atan2(this.tx[i], this.tz[i]);
  }

  /** Point at sample i, offset sideways by `side` (positive = left of driving direction). */
  pointAt(i, side = 0) {
    i = ((i % this.N) + this.N) % this.N;
    return { x: this.px[i] + this.nx[i] * side, z: this.pz[i] + this.nz[i] * side };
  }

  /** Nearest sample. With a hint, only searches near it (fast, and can't jump across the track). */
  nearest(x, z, hint = null, window = 40) {
    let best = 0, bd = Infinity;
    if (hint == null) {
      for (let i = 0; i < this.N; i++) {
        const d = (this.px[i] - x) ** 2 + (this.pz[i] - z) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
    } else {
      for (let k = -window; k <= window; k++) {
        const i = (hint + k + this.N) % this.N;
        const d = (this.px[i] - x) ** 2 + (this.pz[i] - z) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
    }
    return { idx: best, dist: Math.sqrt(bd) };
  }

  /** Distance from a point to the track centre line (global search). */
  clearance(x, z) {
    return this.nearest(x, z).dist;
  }

  /** Signed index difference a→b, wrapped into (-N/2, N/2]. */
  delta(a, b) {
    let d = b - a;
    if (d > this.N / 2) d -= this.N;
    if (d < -this.N / 2) d += this.N;
    return d;
  }

  buildStrip(inner, outer, y, vScale, material) {
    const N = this.N;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const j = i % N;
      const a = this.pointAt(j, inner), b = this.pointAt(j, outer);
      pos.push(a.x, y, a.z, b.x, y, b.z);
      const v = (i * SAMPLE_SPACING) / vScale;
      uv.push(0, v, 1, v);
      if (i < N) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    return m;
  }

  buildMeshes() {
    const h = this.half;
    const roadTex = makeRoadTexture();
    const road = this.buildStrip(h, -h, 0.05, 40,
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9, side: THREE.DoubleSide }));
    this.group.add(road);

    const kerbTex = makeKerbTexture(this.def.kerb);
    const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.8, side: THREE.DoubleSide });
    this.group.add(this.buildStrip(h + 3, h, 0.08, 8, kerbMat));
    this.group.add(this.buildStrip(-h, -h - 3, 0.08, 8, kerbMat));

    // Start / finish line and banner
    const start = new THREE.Group();
    const p = this.pointAt(0);
    start.position.set(p.x, 0, p.z);
    start.rotation.y = this.headingAt(0);
    const checker = makeCheckerTexture(8, 2);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(this.width, 4),
      new THREE.MeshStandardMaterial({ map: checker }));
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.12;
    line.receiveShadow = true;
    start.add(line);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.4, roughness: 0.4 });
    for (const s of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 22, 8), poleMat);
      pole.position.set(s * (h + 4), 11, 0);
      pole.castShadow = true;
      start.add(pole);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(this.width + 8, 4, 0.6),
      new THREE.MeshStandardMaterial({ map: makeCheckerTexture(16, 2) }));
    banner.position.y = 22;
    banner.castShadow = true;
    start.add(banner);
    this.group.add(start);
  }
}

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function makeRoadTexture() {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#44474d';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) {
      const v = 60 + Math.random() * 30;
      g.fillStyle = `rgba(${v},${v},${v + 4},0.5)`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    g.fillStyle = '#f2f2f2';
    g.fillRect(5, 0, 4, h);
    g.fillRect(w - 9, 0, 4, h);
    g.fillStyle = '#f5d33a';
    g.fillRect(w / 2 - 2, 0, 4, h * 0.45);
  });
}

function makeKerbTexture([a, b] = ['#e11d2e', '#ffffff']) {
  return canvasTex(16, 32, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h / 2);
    g.fillStyle = b; g.fillRect(0, h / 2, w, h / 2);
  });
}

export function makeCheckerTexture(cols, rows) {
  return canvasTex(cols * 16, rows * 16, (g) => {
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        g.fillStyle = (x + y) % 2 ? '#111' : '#fff';
        g.fillRect(x * 16, y * 16, 16, 16);
      }
    }
  }, false);
}
