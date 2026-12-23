import * as THREE from 'three';

/**
 * Precision-crafted bold futuristic geometric vector shapes for "AERO NEXUS".
 * Zero external font files required (no 404s) and guaranteed exact uppercase spelling.
 * Each glyph is authored in normalized height H = 1.6 units, stroke width S = 0.28 units.
 */

const H = 1.6;
const S = 0.28; // primary stroke thickness

function buildA(w = 1.24): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(w * 0.36, H);
  s.lineTo(w * 0.64, H);
  s.lineTo(w, 0);
  s.lineTo(w - S * 1.05, 0);
  s.lineTo(w * 0.72, H * 0.30);
  s.lineTo(w * 0.28, H * 0.30);
  s.lineTo(S * 1.05, 0);
  s.closePath();

  // Inner triangular counter
  const hole = new THREE.Path();
  hole.moveTo(w * 0.5, H * 0.74);
  hole.lineTo(w * 0.35, H * 0.45);
  hole.lineTo(w * 0.65, H * 0.45);
  hole.closePath();
  s.holes.push(hole);
  return s;
}

function buildE(w = 1.04): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0, H);
  s.lineTo(w, H);
  s.lineTo(w - 0.08, H - S);
  s.lineTo(S, H - S);
  s.lineTo(S, H * 0.5 + S * 0.46);
  s.lineTo(w * 0.84, H * 0.5 + S * 0.46);
  s.lineTo(w * 0.76, H * 0.5 - S * 0.46);
  s.lineTo(S, H * 0.5 - S * 0.46);
  s.lineTo(S, S);
  s.lineTo(w, S);
  s.lineTo(w - 0.08, 0);
  s.closePath();
  return s;
}

function buildR(w = 1.14): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0, H);
  s.lineTo(w * 0.76, H);
  s.quadraticCurveTo(w, H, w, H * 0.72);
  s.lineTo(w, H * 0.64);
  s.quadraticCurveTo(w, H * 0.44, w * 0.74, H * 0.41);
  s.lineTo(w, 0);
  s.lineTo(w - S * 1.12, 0);
  s.lineTo(w * 0.46, H * 0.40);
  s.lineTo(S, H * 0.40);
  s.lineTo(S, 0);
  s.closePath();

  const hole = new THREE.Path();
  hole.moveTo(S, H - S);
  hole.lineTo(w * 0.68, H - S);
  hole.quadraticCurveTo(w - S, H - S, w - S, H * 0.70);
  hole.lineTo(w - S, H * 0.66);
  hole.quadraticCurveTo(w - S, H * 0.57, w * 0.68, H * 0.57);
  hole.lineTo(S, H * 0.57);
  hole.closePath();
  s.holes.push(hole);
  return s;
}

function buildO(w = 1.24): THREE.Shape {
  const rOut = 0.42;
  const s = new THREE.Shape();
  s.moveTo(rOut, 0);
  s.lineTo(w - rOut, 0);
  s.quadraticCurveTo(w, 0, w, rOut);
  s.lineTo(w, H - rOut);
  s.quadraticCurveTo(w, H, w - rOut, H);
  s.lineTo(rOut, H);
  s.quadraticCurveTo(0, H, 0, H - rOut);
  s.lineTo(0, rOut);
  s.quadraticCurveTo(0, 0, rOut, 0);
  s.closePath();

  const rIn = 0.22;
  const hole = new THREE.Path();
  hole.moveTo(S + rIn, S);
  hole.lineTo(w - S - rIn, S);
  hole.quadraticCurveTo(w - S, S, w - S, S + rIn);
  hole.lineTo(w - S, H - S - rIn);
  hole.quadraticCurveTo(w - S, H - S, w - S - rIn, H - S);
  hole.lineTo(S + rIn, H - S);
  hole.quadraticCurveTo(S, H - S, S, H - S - rIn);
  hole.lineTo(S, S + rIn);
  hole.quadraticCurveTo(S, S, S + rIn, S);
  hole.closePath();
  s.holes.push(hole);
  return s;
}

function buildN(w = 1.18): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0, H);
  s.lineTo(S * 1.05, H);
  s.lineTo(w - S, H * 0.38);
  s.lineTo(w - S, H);
  s.lineTo(w, H);
  s.lineTo(w, 0);
  s.lineTo(w - S * 1.05, 0);
  s.lineTo(S, H * 0.62);
  s.lineTo(S, 0);
  s.closePath();
  return s;
}

function buildX(w = 1.18): THREE.Shape {
  const mid = w / 2;
  const halfH = H / 2;
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(mid - S * 0.62, halfH);
  s.lineTo(0, H);
  s.lineTo(S * 1.16, H);
  s.lineTo(mid, halfH + S * 0.64);
  s.lineTo(w - S * 1.16, H);
  s.lineTo(w, H);
  s.lineTo(mid + S * 0.62, halfH);
  s.lineTo(w, 0);
  s.lineTo(w - S * 1.16, 0);
  s.lineTo(mid, halfH - S * 0.64);
  s.lineTo(S * 1.16, 0);
  s.closePath();
  return s;
}

function buildU(w = 1.14): THREE.Shape {
  const rOut = 0.44;
  const s = new THREE.Shape();
  s.moveTo(0, H);
  s.lineTo(S, H);
  s.lineTo(S, S + 0.22);
  s.quadraticCurveTo(S, S, S + 0.22, S);
  s.lineTo(w - S - 0.22, S);
  s.quadraticCurveTo(w - S, S, w - S, S + 0.22);
  s.lineTo(w - S, H);
  s.lineTo(w, H);
  s.lineTo(w, rOut);
  s.quadraticCurveTo(w, 0, w - rOut, 0);
  s.lineTo(rOut, 0);
  s.quadraticCurveTo(0, 0, 0, rOut);
  s.closePath();
  return s;
}

function buildS(w = 1.12): THREE.Shape {
  // Crisp futuristic segmented geometric S (ultra-clean modern tech silhouette)
  const s = new THREE.Shape();
  s.moveTo(0.08, H * 0.26);
  s.lineTo(0.08, 0);
  s.lineTo(w - 0.22, 0);
  s.quadraticCurveTo(w, 0, w, 0.26);
  s.lineTo(w, H * 0.56);
  s.quadraticCurveTo(w, H * 0.68, w - 0.20, H * 0.68);
  s.lineTo(S, H * 0.68);
  s.lineTo(S, H - S);
  s.lineTo(w - 0.08, H - S);
  s.lineTo(w - 0.08, H);
  s.lineTo(0.22, H);
  s.quadraticCurveTo(0, H, 0, H - 0.26);
  s.lineTo(0, H * 0.58);
  s.quadraticCurveTo(0, H * 0.42, 0.20, H * 0.42);
  s.lineTo(w - S, H * 0.42);
  s.lineTo(w - S, S);
  s.lineTo(0.08, S);
  s.closePath();
  return s;
}

interface GlyphSpec {
  char: string;
  width: number;
  build?: () => THREE.Shape;
}

const GLYPH_SEQUENCE: GlyphSpec[] = [
  { char: 'A', width: 1.24, build: () => buildA(1.24) },
  { char: 'E', width: 1.04, build: () => buildE(1.04) },
  { char: 'R', width: 1.14, build: () => buildR(1.14) },
  { char: 'O', width: 1.24, build: () => buildO(1.24) },
  { char: ' ', width: 0.72 },
  { char: 'N', width: 1.18, build: () => buildN(1.18) },
  { char: 'E', width: 1.04, build: () => buildE(1.04) },
  { char: 'X', width: 1.18, build: () => buildX(1.18) },
  { char: 'U', width: 1.14, build: () => buildU(1.14) },
  { char: 'S', width: 1.12, build: () => buildS(1.12) },
];

export interface BuiltTitleResult {
  group: THREE.Group;
  letterMeshes: THREE.Mesh[];
  frontMaterial: THREE.MeshPhysicalMaterial;
  edgeMaterial: THREE.MeshStandardMaterial;
  targetPoints: Float32Array;
  glowSprite: THREE.Sprite;
  disposables: Array<{ dispose: () => void }>;
}

function createTitleBackGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(512, 128, 30, 512, 128, 490);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
    grad.addColorStop(0.32, 'rgba(14, 165, 233, 0.28)');
    grad.addColorStop(0.65, 'rgba(30, 64, 175, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildAeroNexusTitle(particleCount: number): BuiltTitleResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const letterMeshes: THREE.Mesh[] = [];

  const spacing = 0.24;
  const totalWidth =
    GLYPH_SEQUENCE.reduce((acc, g) => acc + g.width, 0) +
    spacing * (GLYPH_SEQUENCE.length - 1);

  const frontMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xe6f2ff,
    metalness: 0.94,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0,
  });

  const edgeMaterial = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    metalness: 0.72,
    roughness: 0.22,
    emissive: 0x0284c7,
    emissiveIntensity: 0.95,
    transparent: true,
    opacity: 0,
  });
  disposables.push(frontMaterial, edgeMaterial);

  const sampledPool: Array<[number, number, number]> = [];

  let cursorX = -totalWidth / 2;
  const depth = 0.34;

  for (const glyph of GLYPH_SEQUENCE) {
    if (glyph.build) {
      const shape = glyph.build();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.055,
        bevelSize: 0.032,
        bevelSegments: 3,
        curveSegments: 10,
      });
      geo.translate(cursorX, -H / 2, -depth / 2);
      geo.computeVertexNormals();
      disposables.push(geo);

      const mesh = new THREE.Mesh(geo, [frontMaterial, edgeMaterial]);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      letterMeshes.push(mesh);
      group.add(mesh);

      // Collect vertices for particle convergence onto exact letter silhouette
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i += 2) {
        sampledPool.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
      }
    }
    cursorX += glyph.width + spacing;
  }

  // Distribute exact target buffer across all letters evenly
  const targetPoints = new Float32Array(particleCount * 3);
  const poolLen = Math.max(1, sampledPool.length);
  for (let i = 0; i < particleCount; i++) {
    const idx = Math.floor((i * 1.61803398875 * poolLen) % poolLen);
    const p = sampledPool[idx] ?? [0, 0, 0];
    // Slight subtle depth jitter for holographic volume shimmer
    targetPoints[i * 3] = p[0] + (Math.random() - 0.5) * 0.06;
    targetPoints[i * 3 + 1] = p[1] + (Math.random() - 0.5) * 0.06;
    targetPoints[i * 3 + 2] = p[2] + (Math.random() - 0.5) * 0.14;
  }

  // Electric-blue ambient glow halo behind the 3D letters
  const glowTex = createTitleBackGlowTexture();
  const glowMat = new THREE.SpriteMaterial({
    map: glowTex,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0,
  });
  disposables.push(glowTex, glowMat);
  const glowSprite = new THREE.Sprite(glowMat);
  glowSprite.scale.set(totalWidth * 1.38, 4.4, 1);
  glowSprite.position.set(0, 0, -0.8);
  group.add(glowSprite);

  return {
    group,
    letterMeshes,
    frontMaterial,
    edgeMaterial,
    targetPoints,
    glowSprite,
    disposables,
  };
}
