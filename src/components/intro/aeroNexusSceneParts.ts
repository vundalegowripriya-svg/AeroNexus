import * as THREE from 'three';

type Disposable = { dispose: () => void };

export function createGlowDotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(125,211,252,0.9)');
    g.addColorStop(0.6, 'rgba(14,165,233,0.32)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCloudTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const blobs = [
      [128, 132, 92, 0.24],
      [88, 138, 66, 0.18],
      [172, 138, 68, 0.18],
      [126, 98, 64, 0.16],
    ];
    for (const [x, y, r, alpha] of blobs) {
      const g = ctx.createRadialGradient(x, y, 8, x, y, r);
      g.addColorStop(0, `rgba(186, 230, 253, ${alpha})`);
      g.addColorStop(0.5, `rgba(30, 64, 125, ${alpha * 0.65})`);
      g.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRunwaySurfaceTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#030812';
    ctx.fillRect(0, 0, 512, 1024);

    // Subtle longitudinal tire/reflection sheen
    const sheen = ctx.createLinearGradient(0, 0, 512, 0);
    sheen.addColorStop(0, 'rgba(14,165,233,0.16)');
    sheen.addColorStop(0.18, 'rgba(15,23,42,0.12)');
    sheen.addColorStop(0.5, 'rgba(56,189,248,0.08)');
    sheen.addColorStop(0.82, 'rgba(15,23,42,0.12)');
    sheen.addColorStop(1, 'rgba(14,165,233,0.16)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 512, 1024);

    // Outer edge neon blue stripes
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(14, 0, 5, 1024);
    ctx.fillRect(493, 0, 5, 1024);

    // Threshold piano keys
    ctx.fillStyle = 'rgba(226,232,240,0.45)';
    for (let x = 52; x <= 440; x += 48) {
      if (Math.abs(x - 246) < 28) continue;
      ctx.fillRect(x, 820, 22, 110);
    }

    // Center dashed digital guide strip
    ctx.fillStyle = 'rgba(125,211,252,0.85)';
    for (let y = 24; y < 1000; y += 92) {
      ctx.fillRect(251, y, 10, 48);
    }

    // Subtle cross grid lines for holographic runway feel
    ctx.strokeStyle = 'rgba(56,189,248,0.10)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y <= 1024; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

function createRadarSweepTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    const cx = 256;
    const cy = 256;

    // Concentric range rings
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 2;
    [60, 120, 180, 240].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Crosshairs
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, 12);
    ctx.lineTo(cx, 500);
    ctx.moveTo(12, cy);
    ctx.lineTo(500, cy);
    ctx.stroke();

    // Sweeping illuminated radar wedge sector
    const steps = 42;
    for (let i = 0; i < steps; i++) {
      const a0 = -Math.PI * 0.42 * (i / steps);
      const a1 = -Math.PI * 0.42 * ((i + 1) / steps);
      const alpha = (1 - i / steps) * 0.42;
      ctx.fillStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 242, a1, a0);
      ctx.closePath();
      ctx.fill();
    }

    // Leading radar beam line
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 242, cy);
    ctx.stroke();

    // Subtle blips
    const blips = [
      [cx + 88, cy - 62],
      [cx - 110, cy + 44],
      [cx + 42, cy + 132],
      [cx - 56, cy - 150],
    ];
    blips.forEach(([bx, by]) => {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.95)';
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface RunwayRig {
  group: THREE.Group;
  approachLights: THREE.Mesh[];
  radarMesh: THREE.Mesh;
  disposables: Disposable[];
}

export function buildFuturisticRunway(maxAniso: number): RunwayRig {
  const group = new THREE.Group();
  const disposables: Disposable[] = [];

  // Flanking reflective infinite grid horizon
  const grid = new THREE.GridHelper(180, 90, 0x0ea5e9, 0x0f2747);
  grid.position.y = -0.04;
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.28;
  group.add(grid);

  // Main digital runway deck
  const rwTex = createRunwaySurfaceTexture(maxAniso);
  const rwGeo = new THREE.PlaneGeometry(7.2, 86);
  const rwMat = new THREE.MeshStandardMaterial({
    map: rwTex,
    roughness: 0.22,
    metalness: 0.72,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.35,
  });
  disposables.push(rwTex, rwGeo, rwMat);
  const runway = new THREE.Mesh(rwGeo, rwMat);
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(0, 0, -14);
  group.add(runway);

  // Sequenced glowing approach runway lights along both edges
  const approachLights: THREE.Mesh[] = [];
  const bulbGeo = new THREE.BoxGeometry(0.16, 0.14, 0.42);
  disposables.push(bulbGeo);
  for (let i = 0; i < 22; i++) {
    const z = 24 - i * 3.6;
    const matL = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    const matR = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    disposables.push(matL, matR);
    const bulbL = new THREE.Mesh(bulbGeo, matL);
    bulbL.position.set(-3.75, 0.08, z);
    const bulbR = new THREE.Mesh(bulbGeo, matR);
    bulbR.position.set(3.75, 0.08, z);
    group.add(bulbL, bulbR);
    approachLights.push(bulbL, bulbR);
  }

  // Futuristic airport terminal silhouettes & illuminated control towers
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x0b172a,
    metalness: 0.75,
    roughness: 0.28,
  });
  const trimMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.75,
  });
  disposables.push(towerMat, trimMat);

  // Left & Right sleek terminal concourses
  const concourseGeo = new THREE.BoxGeometry(5.5, 1.4, 24);
  const trimGeo = new THREE.BoxGeometry(0.1, 0.12, 23.6);
  disposables.push(concourseGeo, trimGeo);
  [-1, 1].forEach((side) => {
    const bldg = new THREE.Mesh(concourseGeo, towerMat);
    bldg.position.set(side * 12.8, 0.7, -14);
    group.add(bldg);

    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(side * 10.0, 1.15, -14);
    group.add(trim);
  });

  // Control tower rising on the starboard side
  const stalkGeo = new THREE.CylinderGeometry(0.52, 0.92, 7.2, 8);
  const podGeo = new THREE.CylinderGeometry(1.75, 1.15, 1.1, 12);
  const haloGeo = new THREE.TorusGeometry(1.8, 0.06, 8, 32);
  disposables.push(stalkGeo, podGeo, haloGeo);

  const stalk = new THREE.Mesh(stalkGeo, towerMat);
  stalk.position.set(14.5, 3.6, -24);
  const pod = new THREE.Mesh(podGeo, towerMat);
  pod.position.set(14.5, 7.6, -24);
  const halo = new THREE.Mesh(haloGeo, trimMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.set(14.5, 7.9, -24);
  group.add(stalk, pod, halo);

  // Holographic digital airport radar sweep disc
  const radarTex = createRadarSweepTexture();
  const radarGeo = new THREE.PlaneGeometry(24, 24);
  const radarMat = new THREE.MeshBasicMaterial({
    map: radarTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(radarTex, radarGeo, radarMat);
  const radarMesh = new THREE.Mesh(radarGeo, radarMat);
  radarMesh.rotation.x = -Math.PI / 2;
  radarMesh.position.set(0, 0.08, -16);
  group.add(radarMesh);

  return { group, approachLights, radarMesh, disposables };
}

export function buildCloudBank(): { group: THREE.Group; disposables: Disposable[] } {
  const group = new THREE.Group();
  const disposables: Disposable[] = [];
  const tex = createCloudTexture();
  disposables.push(tex);

  for (let i = 0; i < 28; i++) {
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0.42 + (i % 3) * 0.14,
      depthWrite: false,
    });
    disposables.push(mat);
    const sprite = new THREE.Sprite(mat);
    const spreadX = (Math.random() - 0.5) * 44;
    const spreadY = 3.2 + Math.random() * 6.5;
    const spreadZ = -18 - Math.random() * 24;
    sprite.position.set(spreadX, spreadY, spreadZ);
    const s = 6.5 + Math.random() * 9.5;
    sprite.scale.set(s * 1.9, s * 0.8, 1);
    group.add(sprite);
  }

  return { group, disposables };
}

export function buildFlightPaths(): { group: THREE.Group; disposables: Disposable[] } {
  const group = new THREE.Group();
  const disposables: Disposable[] = [];

  const arcDefs: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
    [new THREE.Vector3(-14, 0.5, -6), new THREE.Vector3(-3, 7.5, -18), new THREE.Vector3(12, 1.2, -26)],
    [new THREE.Vector3(15, 0.8, -10), new THREE.Vector3(4, 9.2, -22), new THREE.Vector3(-16, 2.0, -30)],
    [new THREE.Vector3(-9, 1.4, -2), new THREE.Vector3(0, 6.2, -14), new THREE.Vector3(9, 2.8, -28)],
  ];

  arcDefs.forEach(([a, b, c], idx) => {
    const curve = new THREE.QuadraticBezierCurve3(a, b, c);
    const geo = new THREE.TubeGeometry(curve, 48, 0.045, 6, false);
    const mat = new THREE.MeshBasicMaterial({
      color: idx === 1 ? 0xe0f2fe : 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(geo, mat);
    group.add(new THREE.Mesh(geo, mat));
  });

  return { group, disposables };
}

export function buildFuturisticJet(): {
  group: THREE.Group;
  contrails: THREE.Mesh[];
  disposables: Disposable[];
} {
  const group = new THREE.Group();
  const disposables: Disposable[] = [];
  const contrails: THREE.Mesh[] = [];

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    metalness: 0.86,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.72,
    roughness: 0.28,
  });
  const glowBlueMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
  });
  const glowCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
  });
  disposables.push(hullMat, trimMat, glowBlueMat, glowCoreMat);

  // Sleek tapered aerodynamic fuselage (+Z forward)
  const pts = [
    new THREE.Vector2(0.015, -3.2),
    new THREE.Vector2(0.24, -2.0),
    new THREE.Vector2(0.38, -0.8),
    new THREE.Vector2(0.42, 0.9),
    new THREE.Vector2(0.34, 2.2),
    new THREE.Vector2(0.14, 3.05),
    new THREE.Vector2(0.015, 3.32),
  ];
  const fusGeo = new THREE.LatheGeometry(pts, 32);
  fusGeo.rotateX(Math.PI / 2);
  disposables.push(fusGeo);
  group.add(new THREE.Mesh(fusGeo, hullMat));

  // Glowing electric-blue cabin strip along both flanks
  const stripGeo = new THREE.BoxGeometry(0.86, 0.055, 3.2);
  disposables.push(stripGeo);
  const strip = new THREE.Mesh(stripGeo, glowBlueMat);
  strip.position.set(0, 0.09, 0.2);
  group.add(strip);

  // Dark cockpit canopy wrap
  const canopyGeo = new THREE.CylinderGeometry(0.24, 0.30, 0.2, 18, 1, false, -0.78, 1.56);
  canopyGeo.rotateX(Math.PI / 2);
  canopyGeo.scale(1.1, 0.72, 1);
  disposables.push(canopyGeo);
  const canopy = new THREE.Mesh(canopyGeo, trimMat);
  canopy.position.set(0, 0.19, 2.32);
  canopy.rotation.x = 0.22;
  group.add(canopy);

  // Swept wings with glowing winglets
  [-1, 1].forEach((side) => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.65);
    s.lineTo(side * 3.15, -1.15);
    s.lineTo(side * 3.15, -1.52);
    s.lineTo(0, -0.75);
    s.closePath();
    const wGeo = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
    wGeo.rotateX(-Math.PI / 2);
    disposables.push(wGeo);
    const wing = new THREE.Mesh(wGeo, hullMat);
    wing.position.y = -0.1;
    group.add(wing);

    // Wingtip cyan beacon
    const tipGeo = new THREE.SphereGeometry(0.06, 8, 8);
    disposables.push(tipGeo);
    const tip = new THREE.Mesh(tipGeo, glowCoreMat);
    tip.position.set(side * 3.15, -0.02, -1.32);
    group.add(tip);

    // Twin sleek under-wing turbofans + bright blue-white exhaust cones
    const engGeo = new THREE.CylinderGeometry(0.2, 0.18, 0.88, 20);
    engGeo.rotateX(Math.PI / 2);
    const ringGeo = new THREE.TorusGeometry(0.19, 0.028, 8, 20);
    const plumeGeo = new THREE.ConeGeometry(0.14, 1.45, 16);
    plumeGeo.rotateX(-Math.PI / 2);
    const trailGeo = new THREE.CylinderGeometry(0.03, 0.14, 11.5, 10, 1, true);
    trailGeo.rotateX(Math.PI / 2);
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(engGeo, ringGeo, plumeGeo, trailGeo, trailMat);

    const eng = new THREE.Mesh(engGeo, trimMat);
    eng.position.set(side * 1.15, -0.32, 0.05);
    const ring = new THREE.Mesh(ringGeo, glowBlueMat);
    ring.position.set(side * 1.15, -0.32, 0.49);
    const plume = new THREE.Mesh(plumeGeo, glowCoreMat);
    plume.position.set(side * 1.15, -0.32, -1.05);
    const trail = new THREE.Mesh(trailGeo, trailMat);
    trail.position.set(side * 1.15, -0.32, -6.2);
    contrails.push(trail);
    group.add(eng, ring, plume, trail);
  });

  // Vertical stabilizer
  const vShape = new THREE.Shape();
  vShape.moveTo(0, 0);
  vShape.lineTo(-0.85, 1.38);
  vShape.lineTo(-1.26, 1.38);
  vShape.lineTo(-0.98, 0);
  vShape.closePath();
  const vGeo = new THREE.ExtrudeGeometry(vShape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
  vGeo.translate(0, 0, -0.035);
  vGeo.rotateY(Math.PI / 2);
  disposables.push(vGeo);
  const vStab = new THREE.Mesh(vGeo, trimMat);
  vStab.position.set(0, 0.25, -2.15);
  group.add(vStab);

  // Leading-edge tail cyan accent strip
  const vGlowGeo = new THREE.BoxGeometry(0.09, 1.25, 0.06);
  disposables.push(vGlowGeo);
  const vGlow = new THREE.Mesh(vGlowGeo, glowBlueMat);
  vGlow.position.set(0, 0.92, -2.55);
  vGlow.rotation.x = 0.56;
  group.add(vGlow);

  // Horizontal stabilizers
  [-1, 1].forEach((side) => {
    const hs = new THREE.Shape();
    hs.moveTo(0, 0.35);
    hs.lineTo(side * 1.25, -0.35);
    hs.lineTo(side * 1.25, -0.58);
    hs.lineTo(0, -0.22);
    hs.closePath();
    const hGeo = new THREE.ExtrudeGeometry(hs, { depth: 0.05, bevelEnabled: false });
    hGeo.rotateX(-Math.PI / 2);
    disposables.push(hGeo);
    const hStab = new THREE.Mesh(hGeo, hullMat);
    hStab.position.set(0, 0.08, -2.58);
    group.add(hStab);
  });

  return { group, contrails, disposables };
}

export function buildDigitalAirportNetwork(): {
  group: THREE.Group;
  disposables: Disposable[];
} {
  const group = new THREE.Group();
  const disposables: Disposable[] = [];

  const R = 7.4;

  // Wireframe holographic globe sphere
  const sphereGeo = new THREE.IcosahedronGeometry(R, 3);
  const wireGeo = new THREE.WireframeGeometry(sphereGeo);
  const wireMat = new THREE.LineBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.16,
  });
  disposables.push(sphereGeo, wireGeo, wireMat);
  group.add(new THREE.LineSegments(wireGeo, wireMat));

  // Airport hub glowing nodes on the globe surface
  const hubs: THREE.Vector3[] = [];
  const hubLatLon: Array<[number, number]> = [
    [25, 55], [51, 0], [40, -74], [1, 104], [50, 9],
    [35, 140], [-34, 151], [37, -122], [28, 77], [49, 2],
    [25, 51], [41, -88], [-23, -46], [55, 37],
  ];
  const nodeGeo = new THREE.SphereGeometry(0.11, 10, 10);
  const nodeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  disposables.push(nodeGeo, nodeMat);

  hubLatLon.forEach(([lat, lon]) => {
    const phi = THREE.MathUtils.degToRad(90 - lat);
    const theta = THREE.MathUtils.degToRad(lon + 180);
    const pos = new THREE.Vector3(
      -R * Math.sin(phi) * Math.cos(theta),
      R * Math.cos(phi),
      R * Math.sin(phi) * Math.sin(theta),
    );
    hubs.push(pos);
    const dot = new THREE.Mesh(nodeGeo, nodeMat);
    dot.position.copy(pos);
    group.add(dot);
  });

  // Curved luminous network arcs connecting global hubs
  const pairs: Array<[number, number]> = [
    [0, 1], [0, 2], [0, 3], [0, 8], [1, 2], [1, 4], [1, 9],
    [2, 7], [2, 11], [2, 12], [3, 5], [3, 6], [4, 5], [5, 7],
    [6, 7], [8, 3], [10, 1], [10, 3], [13, 4], [13, 5],
  ];
  pairs.forEach(([i, j]) => {
    const a = hubs[i];
    const b = hubs[j];
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.setLength(R * 1.24);
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const pts = curve.getPoints(30);
    const lGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const lMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(lGeo, lMat);
    group.add(new THREE.Line(lGeo, lMat));
  });

  return { group, disposables };
}
