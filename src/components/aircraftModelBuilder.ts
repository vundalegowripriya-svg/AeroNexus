import * as THREE from 'three';
import type { AirframeType, AirlineProfile } from '../types/aviation';

export interface BuiltAircraftResult {
  group: THREE.Group;
  fanRotors: THREE.Object3D[];
  beaconLight: THREE.Mesh;
  disposables: Array<{ dispose: () => void }>;
}

interface AirframeDims {
  length: number;
  radius: number;
  wingSpanHalf: number;
  wingRootZ: number;
  wingTipZ: number;
  wingRootChord: number;
  wingTipChord: number;
  wingY: number;
  wingDihedral: number;
  hStabSpanHalf: number;
  hStabZ: number;
  hStabY: number;
  vStabHeight: number;
  vStabZ: number;
  engineCount: 2 | 4;
  engineRadius: number;
  engineLength: number;
  engineY: number;
  engineInboardX: number;
  engineInboardZ: number;
  engineOutboardX?: number;
  engineOutboardZ?: number;
  doubleDeck: boolean;
  hasHump: boolean;
}

const AIRFRAME_DIMS: Record<AirframeType, AirframeDims> = {
  a380: {
    length: 11.4,
    radius: 0.92,
    wingSpanHalf: 6.4,
    wingRootZ: 0.95,
    wingTipZ: -2.4,
    wingRootChord: 2.85,
    wingTipChord: 0.72,
    wingY: -0.42,
    wingDihedral: 0.42,
    hStabSpanHalf: 2.45,
    hStabZ: -4.45,
    hStabY: 0.15,
    vStabHeight: 2.35,
    vStabZ: -4.15,
    engineCount: 4,
    engineRadius: 0.36,
    engineLength: 1.18,
    engineY: -0.66,
    engineInboardX: 2.05,
    engineInboardZ: 0.62,
    engineOutboardX: 3.72,
    engineOutboardZ: -0.42,
    doubleDeck: true,
    hasHump: false,
  },
  b747: {
    length: 12.0,
    radius: 0.78,
    wingSpanHalf: 5.8,
    wingRootZ: 1.15,
    wingTipZ: -2.6,
    wingRootChord: 2.45,
    wingTipChord: 0.56,
    wingY: -0.34,
    wingDihedral: 0.36,
    hStabSpanHalf: 2.15,
    hStabZ: -4.85,
    hStabY: 0.14,
    vStabHeight: 2.25,
    vStabZ: -4.45,
    engineCount: 4,
    engineRadius: 0.33,
    engineLength: 1.12,
    engineY: -0.58,
    engineInboardX: 1.9,
    engineInboardZ: 0.72,
    engineOutboardX: 3.45,
    engineOutboardZ: -0.45,
    doubleDeck: false,
    hasHump: true,
  },
  b777: {
    length: 11.4,
    radius: 0.74,
    wingSpanHalf: 5.6,
    wingRootZ: 0.9,
    wingTipZ: -2.4,
    wingRootChord: 2.25,
    wingTipChord: 0.56,
    wingY: -0.3,
    wingDihedral: 0.38,
    hStabSpanHalf: 2.05,
    hStabZ: -4.65,
    hStabY: 0.12,
    vStabHeight: 2.1,
    vStabZ: -4.3,
    engineCount: 2,
    engineRadius: 0.43,
    engineLength: 1.38,
    engineY: -0.55,
    engineInboardX: 2.1,
    engineInboardZ: 0.72,
    doubleDeck: false,
    hasHump: false,
  },
  a321neo: {
    length: 8.6,
    radius: 0.54,
    wingSpanHalf: 4.1,
    wingRootZ: 0.65,
    wingTipZ: -1.4,
    wingRootChord: 1.48,
    wingTipChord: 0.42,
    wingY: -0.22,
    wingDihedral: 0.28,
    hStabSpanHalf: 1.5,
    hStabZ: -3.55,
    hStabY: 0.1,
    vStabHeight: 1.55,
    vStabZ: -3.3,
    engineCount: 2,
    engineRadius: 0.28,
    engineLength: 0.95,
    engineY: -0.43,
    engineInboardX: 1.45,
    engineInboardZ: 0.45,
    doubleDeck: false,
    hasHump: false,
  },
};

function drawTailEmblem(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  airline: AirlineProfile,
) {
  const { tailColor, tailAccent, tailSymbol } = airline.livery;

  ctx.fillStyle = tailColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical sheen gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w * 0.56, h * 0.48);

  switch (tailSymbol) {
    case 'emirates': {
      // Dynamic UAE flag ribbon bands
      ctx.fillStyle = '#00732F';
      ctx.beginPath();
      ctx.moveTo(-w * 0.4, -h * 0.22);
      ctx.quadraticCurveTo(0, -h * 0.32, w * 0.45, -h * 0.08);
      ctx.lineTo(w * 0.45, -h * 0.2);
      ctx.quadraticCurveTo(0, -h * 0.42, -w * 0.4, -h * 0.3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#D71921';
      ctx.beginPath();
      ctx.moveTo(-w * 0.45, -h * 0.04);
      ctx.quadraticCurveTo(0, -h * 0.14, w * 0.45, h * 0.12);
      ctx.lineTo(w * 0.45, h * 0.02);
      ctx.quadraticCurveTo(0, -h * 0.24, -w * 0.45, -h * 0.14);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.moveTo(-w * 0.42, h * 0.16);
      ctx.quadraticCurveTo(0, h * 0.05, w * 0.45, h * 0.3);
      ctx.lineTo(w * 0.45, h * 0.2);
      ctx.quadraticCurveTo(0, -h * 0.05, -w * 0.42, h * 0.06);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'singapore': {
      ctx.fillStyle = tailAccent;
      ctx.beginPath();
      ctx.moveTo(-w * 0.25, h * 0.2);
      ctx.quadraticCurveTo(-w * 0.02, -h * 0.22, w * 0.3, -h * 0.28);
      ctx.quadraticCurveTo(w * 0.12, -h * 0.02, w * 0.26, h * 0.15);
      ctx.quadraticCurveTo(w * 0.02, h * 0.02, -w * 0.12, h * 0.24);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'qatar': {
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(-w * 0.18, h * 0.28);
      ctx.quadraticCurveTo(-w * 0.1, -h * 0.08, w * 0.14, -h * 0.28);
      ctx.quadraticCurveTo(w * 0.22, -h * 0.12, w * 0.28, -h * 0.02);
      ctx.quadraticCurveTo(w * 0.04, h * 0.04, w * 0.0, h * 0.28);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'lufthansa': {
      ctx.strokeStyle = tailAccent;
      ctx.lineWidth = w * 0.032;
      ctx.beginPath();
      ctx.arc(0, -h * 0.02, w * 0.22, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = tailAccent;
      ctx.beginPath();
      ctx.moveTo(-w * 0.17, h * 0.04);
      ctx.lineTo(w * 0.18, -h * 0.1);
      ctx.lineTo(w * 0.04, h * 0.03);
      ctx.lineTo(w * 0.09, h * 0.1);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'delta': {
      ctx.fillStyle = '#E31837';
      ctx.beginPath();
      ctx.moveTo(0, -h * 0.28);
      ctx.lineTo(w * 0.28, h * 0.26);
      ctx.lineTo(0, h * 0.14);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#991B1B';
      ctx.beginPath();
      ctx.moveTo(0, -h * 0.28);
      ctx.lineTo(-w * 0.28, h * 0.26);
      ctx.lineTo(0, h * 0.14);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'british': {
      ctx.fillStyle = '#C8102E';
      ctx.beginPath();
      ctx.moveTo(-w * 0.45, h * 0.18);
      ctx.quadraticCurveTo(0, -h * 0.16, w * 0.42, -h * 0.28);
      ctx.lineTo(w * 0.42, h * 0.04);
      ctx.quadraticCurveTo(0, h * 0.1, -w * 0.45, h * 0.34);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(-w * 0.45, h * 0.06);
      ctx.quadraticCurveTo(-w * 0.08, -h * 0.2, w * 0.36, -h * 0.33);
      ctx.lineTo(w * 0.4, -h * 0.26);
      ctx.quadraticCurveTo(-w * 0.06, -h * 0.13, -w * 0.45, h * 0.14);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'ana': {
      ctx.fillStyle = tailAccent;
      ctx.beginPath();
      ctx.moveTo(-w * 0.18, h * 0.38);
      ctx.lineTo(w * 0.14, -h * 0.44);
      ctx.lineTo(w * 0.32, -h * 0.44);
      ctx.lineTo(0, h * 0.38);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(w * 0.05, h * 0.38);
      ctx.lineTo(w * 0.36, -h * 0.44);
      ctx.lineTo(w * 0.44, -h * 0.44);
      ctx.lineTo(w * 0.14, h * 0.38);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'qantas': {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-w * 0.28, h * 0.24);
      ctx.quadraticCurveTo(-w * 0.04, -h * 0.08, w * 0.28, -h * 0.25);
      ctx.quadraticCurveTo(w * 0.14, h * 0.04, -w * 0.06, h * 0.18);
      ctx.lineTo(-w * 0.16, h * 0.32);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'airfrance': {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-w * 0.56, -h * 0.48, w, h);
      ctx.fillStyle = '#002157';
      ctx.fillRect(-w * 0.52, -h * 0.48, w * 0.24, h);
      ctx.fillStyle = '#ED1C24';
      ctx.beginPath();
      ctx.moveTo(-w * 0.18, h * 0.42);
      ctx.lineTo(w * 0.28, -h * 0.42);
      ctx.lineTo(w * 0.45, -h * 0.42);
      ctx.lineTo(0, h * 0.42);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'united': {
      ctx.strokeStyle = tailAccent;
      ctx.lineWidth = w * 0.018;
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, w * 0.28, Math.abs(i) * w * 0.085 + 2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.abs(i) * w * 0.085 + 2, w * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
  }

  ctx.restore();
}

function createFuselageTexture(
  airline: AirlineProfile,
  dims: AirframeDims,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 2048;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    return tex;
  }

  const { fuselageBase, bellyColor, cheatlineColor, wordmarkColor, tailColor, registration } =
    airline.livery;

  // Base white/composite fuselage
  ctx.fillStyle = fuselageBase;
  ctx.fillRect(0, 0, width, height);

  // Belly fairing / lower hull paint
  const bellyTop = Math.round(height * 0.62);
  ctx.fillStyle = bellyColor;
  ctx.fillRect(0, bellyTop, width, height - bellyTop);

  // Subtle vertical cylinder shading for baked ambient polish
  const cylShade = ctx.createLinearGradient(0, 0, 0, height);
  cylShade.addColorStop(0, 'rgba(255,255,255,0.22)');
  cylShade.addColorStop(0.28, 'rgba(255,255,255,0)');
  cylShade.addColorStop(0.75, 'rgba(15,23,42,0.08)');
  cylShade.addColorStop(1, 'rgba(15,23,42,0.26)');
  ctx.fillStyle = cylShade;
  ctx.fillRect(0, 0, width, height);

  // Metallic fuselage seam lines
  ctx.strokeStyle = 'rgba(15,23,42,0.08)';
  ctx.lineWidth = 1.5;
  for (let x = 220; x < width - 160; x += 180) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  // Cheatline stripe sweeping up gracefully near tail
  ctx.fillStyle = cheatlineColor;
  ctx.beginPath();
  ctx.moveTo(140, bellyTop - 10);
  ctx.lineTo(width * 0.78, bellyTop - 10);
  ctx.quadraticCurveTo(width * 0.9, bellyTop - 18, width, height * 0.34);
  ctx.lineTo(width, height * 0.44);
  ctx.quadraticCurveTo(width * 0.89, bellyTop + 12, width * 0.78, bellyTop + 10);
  ctx.lineTo(140, bellyTop + 4);
  ctx.closePath();
  ctx.fill();

  // Accent pinstripe
  ctx.fillStyle = tailColor;
  ctx.fillRect(180, bellyTop + 12, width * 0.56, 6);

  // Subtle nose radome curve line
  ctx.strokeStyle = 'rgba(15,23,42,0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(88, height * 0.52, 95, -0.75, 0.75);
  ctx.stroke();

  // Passenger window belts
  const drawWindowRow = (yPx: number, startX: number, endX: number, winW: number, winH: number) => {
    ctx.fillStyle = '#0B1628';
    for (let x = startX; x < endX; x += 28) {
      // Leave small gaps for passenger boarding doors
      if (Math.abs(x - 420) < 34 || Math.abs(x - 940) < 34 || Math.abs(x - 1440) < 34) {
        continue;
      }
      ctx.beginPath();
      ctx.roundRect(x, yPx, winW, winH, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(125,211,252,0.28)';
      ctx.fillRect(x + 2, yPx + 2, winW - 4, 4);
      ctx.fillStyle = '#0B1628';
    }
  };

  if (dims.doubleDeck) {
    drawWindowRow(Math.round(height * 0.31), 390, 1520, 12, 18);
    drawWindowRow(Math.round(height * 0.48), 310, 1620, 12, 19);
  } else if (dims.hasHump) {
    drawWindowRow(Math.round(height * 0.30), 270, 740, 12, 16);
    drawWindowRow(Math.round(height * 0.47), 290, 1640, 12, 18);
  } else {
    drawWindowRow(Math.round(height * 0.45), 320, 1640, 12, 19);
  }

  // Boarding doors
  const doorPositions = [420, 940, 1440];
  doorPositions.forEach((dx) => {
    const dy = dims.doubleDeck ? height * 0.44 : height * 0.40;
    const dw = 34;
    const dh = 76;
    ctx.strokeStyle = 'rgba(15,23,42,0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(dx - dw / 2, dy, dw, dh, 8);
    ctx.stroke();

    ctx.fillStyle = '#0B1628';
    ctx.beginPath();
    ctx.roundRect(dx - 6, dy + 14, 12, 16, 3);
    ctx.fill();
  });

  // Airline wordmark on forward upper fuselage
  ctx.save();
  ctx.fillStyle = wordmarkColor;
  const fontSize = dims.doubleDeck ? 58 : 66;
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.textBaseline = 'middle';
  const titleY = dims.doubleDeck ? height * 0.21 : height * 0.30;
  ctx.fillText(airline.name.toUpperCase(), 370, titleY);

  // Subtle registration near rear fuselage
  ctx.fillStyle = '#0F172A';
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.fillText(registration, width * 0.77, height * 0.49);

  // Subtle IATA badge mark near forward door
  ctx.fillStyle = cheatlineColor;
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText(`${airline.iata} · ${airline.country.split(' ')[0].toUpperCase()}`, 370, dims.doubleDeck ? height * 0.13 : height * 0.20);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

function createTailTexture(
  airline: AirlineProfile,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawTailEmblem(ctx, 512, 512, airline);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createFloorGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#071122';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let i = 32; i < 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 18, 256, 256, 240);
    grad.addColorStop(0, 'rgba(2, 6, 16, 0.72)');
    grad.addColorStop(0.45, 'rgba(2, 6, 16, 0.35)');
    grad.addColorStop(1, 'rgba(2, 6, 16, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function buildFuselageGeometry(dims: AirframeDims): THREE.BufferGeometry {
  const points: THREE.Vector2[] = [];
  const half = dims.length / 2;
  const r = dims.radius;

  // Tail tip (-half) -> nose tip (+half)
  const samples = 52;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples; // 0 = tail, 1 = nose
    const z = -half + t * dims.length;
    let rad = r;

    if (t < 0.24) {
      // Sweeping tail cone
      const u = t / 0.24;
      rad = r * Math.pow(Math.sin((u * Math.PI) / 2), 0.78);
    } else if (t > 0.80) {
      // Aerodynamic nose cone
      const u = (1 - t) / 0.20;
      rad = r * Math.pow(Math.sin((u * Math.PI) / 2), 0.56);
    }
    points.push(new THREE.Vector2(Math.max(0.015, rad), z));
  }

  let geo: THREE.BufferGeometry = new THREE.LatheGeometry(points, 48);
  geo.rotateX(Math.PI / 2); // Align lathe Y axis along Z (nose at +Z)

  // Apply subtle vertical stretch for double-deck A380 profile
  const posAttr = geo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    const z = posAttr.getZ(i);

    if (dims.doubleDeck) {
      y *= 1.18;
      x *= 0.96;
    } else if (dims.hasHump) {
      // Iconic 747 upper deck bulge near forward fuselage
      const t = (z + half) / dims.length;
      if (t > 0.50 && t < 0.88 && y > 0) {
        const humpT = (t - 0.50) / 0.38;
        const humpFactor = Math.sin(humpT * Math.PI);
        y += humpFactor * (y / Math.max(r, 0.1)) * 0.42;
      }
    }

    posAttr.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();

  // Convert to non-indexed so starboard & port UVs read left-to-right without mirroring
  geo = geo.toNonIndexed();
  const np = geo.attributes.position;
  const uvs = new Float32Array(np.count * 2);
  const maxY = dims.doubleDeck ? r * 1.18 : dims.hasHump ? r * 1.38 : r;

  for (let i = 0; i < np.count; i += 3) {
    const cx = (np.getX(i) + np.getX(i + 1) + np.getX(i + 2)) / 3;
    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      const vz = np.getZ(idx);
      const vy = np.getY(idx);
      // Starboard (+X): nose (+Z) is LEFT (u=0), tail (-Z) is RIGHT (u=1)
      // Port (-X): tail (-Z) is LEFT (u=0), nose (+Z) is RIGHT (u=1)
      const u = cx >= 0 ? (half - vz) / dims.length : (vz + half) / dims.length;
      const v = THREE.MathUtils.clamp((vy + maxY * 0.92) / (maxY * 1.84), 0.02, 0.98);
      uvs[idx * 2] = THREE.MathUtils.clamp(u, 0, 1);
      uvs[idx * 2 + 1] = v;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function buildWingMesh(
  side: 1 | -1,
  dims: AirframeDims,
  wingMat: THREE.Material,
  wingletMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const wingGroup = new THREE.Group();

  const shape = new THREE.Shape();
  shape.moveTo(0, dims.wingRootZ);
  shape.lineTo(dims.wingSpanHalf * side, dims.wingTipZ);
  shape.lineTo(dims.wingSpanHalf * side, dims.wingTipZ - dims.wingTipChord);
  shape.lineTo(0, dims.wingRootZ - dims.wingRootChord);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.04,
    bevelThickness: 0.05,
  });
  geo.rotateX(-Math.PI / 2);

  // Subtle wing dihedral rise & taper from root to tip
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const frac = Math.min(1, Math.abs(x) / dims.wingSpanHalf);
    const thicknessScale = 1 - frac * 0.62;
    const dihedralLift = frac * dims.wingDihedral;
    pos.setXYZ(i, x, y * thicknessScale + dihedralLift, z);
  }
  geo.computeVertexNormals();
  disposables.push(geo);

  const mesh = new THREE.Mesh(geo, wingMat);
  mesh.position.y = dims.wingY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  wingGroup.add(mesh);

  // Blended winglet
  const wingletShape = new THREE.Shape();
  wingletShape.moveTo(0, 0);
  wingletShape.lineTo(0.42, 0.72);
  wingletShape.lineTo(0.18, 0.72);
  wingletShape.lineTo(-0.34, 0);
  wingletShape.closePath();

  const wingletGeo = new THREE.ExtrudeGeometry(wingletShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 2,
  });
  wingletGeo.rotateY(side === 1 ? -Math.PI / 2 : Math.PI / 2);
  disposables.push(wingletGeo);

  const winglet = new THREE.Mesh(wingletGeo, wingletMat);
  winglet.position.set(
    side * (dims.wingSpanHalf + 0.02),
    dims.wingY + dims.wingDihedral + 0.02,
    dims.wingTipZ - dims.wingTipChord * 0.48,
  );
  winglet.rotation.z = side * -0.18;
  winglet.castShadow = true;
  wingGroup.add(winglet);

  // Flap track fairings underneath wing
  const fairingCount = dims.engineCount === 4 ? 4 : 3;
  const fairingGeo = new THREE.CapsuleGeometry(0.05, 0.62, 6, 10);
  fairingGeo.rotateX(Math.PI / 2);
  disposables.push(fairingGeo);

  for (let i = 1; i <= fairingCount; i++) {
    const f = 0.24 + (i / (fairingCount + 1)) * 0.56;
    const fx = side * dims.wingSpanHalf * f;
    const fz = THREE.MathUtils.lerp(dims.wingRootZ - dims.wingRootChord, dims.wingTipZ - dims.wingTipChord, f);
    const fy = dims.wingY + f * dims.wingDihedral - 0.09;
    const fairing = new THREE.Mesh(fairingGeo, wingMat);
    fairing.position.set(fx, fy, fz - 0.05);
    wingGroup.add(fairing);
  }

  // Wingtip navigation light
  const navGeo = new THREE.SphereGeometry(0.055, 10, 10);
  const navMat = new THREE.MeshStandardMaterial({
    color: side === 1 ? 0x10b981 : 0xef4444,
    emissive: side === 1 ? 0x10b981 : 0xef4444,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  disposables.push(navGeo, navMat);
  const navLight = new THREE.Mesh(navGeo, navMat);
  navLight.position.set(
    side * (dims.wingSpanHalf + 0.05),
    dims.wingY + dims.wingDihedral + 0.08,
    dims.wingTipZ - dims.wingTipChord * 0.25,
  );
  wingGroup.add(navLight);

  return wingGroup;
}

function buildEngineAssembly(
  x: number,
  y: number,
  z: number,
  dims: AirframeDims,
  cowlingMat: THREE.Material,
  metalMat: THREE.Material,
  darkMat: THREE.Material,
  fanRotors: THREE.Object3D[],
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const engine = new THREE.Group();
  engine.position.set(x, y, z);

  // Outer nacelle shell via LatheGeometry for curved aerodynamic intake lip
  const r = dims.engineRadius;
  const len = dims.engineLength;
  const profile = [
    new THREE.Vector2(r * 0.78, -len * 0.52),
    new THREE.Vector2(r * 0.96, -len * 0.25),
    new THREE.Vector2(r * 1.0, len * 0.15),
    new THREE.Vector2(r * 0.96, len * 0.44),
    new THREE.Vector2(r * 0.85, len * 0.52),
    new THREE.Vector2(r * 0.77, len * 0.46),
    new THREE.Vector2(r * 0.79, len * 0.05),
    new THREE.Vector2(r * 0.72, -len * 0.48),
  ];
  const nacelleGeo = new THREE.LatheGeometry(profile, 32);
  nacelleGeo.rotateX(Math.PI / 2);
  disposables.push(nacelleGeo);
  const nacelle = new THREE.Mesh(nacelleGeo, cowlingMat);
  nacelle.castShadow = true;
  nacelle.receiveShadow = true;
  engine.add(nacelle);

  // Brushed titanium intake lip ring
  const lipGeo = new THREE.TorusGeometry(r * 0.86, r * 0.075, 12, 32);
  disposables.push(lipGeo);
  const lip = new THREE.Mesh(lipGeo, metalMat);
  lip.position.z = len * 0.46;
  engine.add(lip);

  // Exhaust core cone
  const exhaustGeo = new THREE.ConeGeometry(r * 0.44, len * 0.65, 24);
  exhaustGeo.rotateX(-Math.PI / 2);
  disposables.push(exhaustGeo);
  const exhaust = new THREE.Mesh(exhaustGeo, darkMat);
  exhaust.position.z = -len * 0.56;
  engine.add(exhaust);

  // Fan rotor group with spinning blades
  const rotor = new THREE.Group();
  rotor.position.z = len * 0.32;

  const spinnerGeo = new THREE.ConeGeometry(r * 0.23, r * 0.42, 20);
  spinnerGeo.rotateX(Math.PI / 2);
  disposables.push(spinnerGeo);
  const spinner = new THREE.Mesh(spinnerGeo, darkMat);
  spinner.position.z = r * 0.1;
  rotor.add(spinner);

  const bladeGeo = new THREE.BoxGeometry(r * 0.14, r * 0.66, 0.02);
  disposables.push(bladeGeo);
  const bladeCount = 16;
  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, darkMat);
    blade.position.set(Math.cos(angle) * r * 0.44, Math.sin(angle) * r * 0.44, 0);
    blade.rotation.z = angle - Math.PI / 2;
    blade.rotation.x = 0.35;
    rotor.add(blade);
  }
  fanRotors.push(rotor);
  engine.add(rotor);

  // Pylon connecting engine cleanly to wing underside
  const pylonGeo = new THREE.BoxGeometry(0.11, 0.42, len * 0.72);
  disposables.push(pylonGeo);
  const pylon = new THREE.Mesh(pylonGeo, metalMat);
  pylon.position.set(0, r * 0.96, -0.18);
  pylon.castShadow = true;
  engine.add(pylon);

  return engine;
}

export function buildProceduralAircraft(
  airline: AirlineProfile,
  airframeType: AirframeType,
  maxAnisotropy: number,
): BuiltAircraftResult {
  const dims = AIRFRAME_DIMS[airframeType];
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const fanRotors: THREE.Object3D[] = [];

  const fuselageTex = createFuselageTexture(airline, dims, maxAnisotropy);
  const tailTex = createTailTexture(airline, maxAnisotropy);
  disposables.push(fuselageTex, tailTex);

  const fuselageMat = new THREE.MeshPhysicalMaterial({
    map: fuselageTex,
    roughness: 0.24,
    metalness: 0.16,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
  });

  const wingMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe4ee,
    roughness: 0.34,
    metalness: 0.32,
    clearcoat: 0.35,
  });

  const wingletMat = new THREE.MeshPhysicalMaterial({
    color: airline.livery.wingletColor,
    roughness: 0.26,
    metalness: 0.2,
    clearcoat: 0.65,
  });

  const cowlingMat = new THREE.MeshPhysicalMaterial({
    color: airline.livery.engineColor,
    roughness: 0.25,
    metalness: 0.25,
    clearcoat: 0.7,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xb8c4d4,
    roughness: 0.22,
    metalness: 0.88,
  });

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.65,
  });

  const cockpitGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x050e1c,
    roughness: 0.08,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const tailMat = new THREE.MeshPhysicalMaterial({
    map: tailTex,
    roughness: 0.26,
    metalness: 0.18,
    clearcoat: 0.6,
  });

  disposables.push(
    fuselageMat,
    wingMat,
    wingletMat,
    cowlingMat,
    metalMat,
    darkMat,
    cockpitGlassMat,
    tailMat,
  );

  // 1. Main Fuselage
  const fuselageGeo = buildFuselageGeometry(dims);
  disposables.push(fuselageGeo);
  const fuselage = new THREE.Mesh(fuselageGeo, fuselageMat);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  group.add(fuselage);

  // 2. Belly wing-root fairing
  const bellyGeo = new THREE.CapsuleGeometry(dims.radius * 0.64, dims.wingRootChord * 0.92, 12, 24);
  bellyGeo.rotateX(Math.PI / 2);
  bellyGeo.scale(1.22, 0.56, 1);
  disposables.push(bellyGeo);
  const belly = new THREE.Mesh(bellyGeo, wingMat);
  belly.position.set(0, -dims.radius * 0.62, dims.wingRootZ - dims.wingRootChord * 0.45);
  belly.castShadow = true;
  group.add(belly);

  // 3. Cockpit windshield wrap
  const cockpitY = dims.doubleDeck ? 0.52 : dims.hasHump ? 0.86 : 0.30;
  const cockpitZ = dims.length / 2 - (dims.doubleDeck ? 0.92 : dims.hasHump ? 1.55 : 0.78);
  const cockpitGeo = new THREE.CylinderGeometry(dims.radius * 0.56, dims.radius * 0.68, 0.34, 24, 1, false, -0.78, 1.56);
  cockpitGeo.rotateX(Math.PI / 2);
  cockpitGeo.scale(1.06, 0.72, 1);
  disposables.push(cockpitGeo);
  const cockpit = new THREE.Mesh(cockpitGeo, cockpitGlassMat);
  cockpit.position.set(0, cockpitY, cockpitZ);
  cockpit.rotation.x = 0.25;
  group.add(cockpit);

  // 4. Swept wings with blended winglets and flap fairings
  group.add(buildWingMesh(1, dims, wingMat, wingletMat, disposables));
  group.add(buildWingMesh(-1, dims, wingMat, wingletMat, disposables));

  // 5. Turbofan engines (2 or 4 depending on aircraft family)
  group.add(
    buildEngineAssembly(
      dims.engineInboardX,
      dims.engineY,
      dims.engineInboardZ,
      dims,
      cowlingMat,
      metalMat,
      darkMat,
      fanRotors,
      disposables,
    ),
  );
  group.add(
    buildEngineAssembly(
      -dims.engineInboardX,
      dims.engineY,
      dims.engineInboardZ,
      dims,
      cowlingMat,
      metalMat,
      darkMat,
      fanRotors,
      disposables,
    ),
  );
  if (dims.engineCount === 4 && dims.engineOutboardX && dims.engineOutboardZ !== undefined) {
    group.add(
      buildEngineAssembly(
        dims.engineOutboardX,
        dims.engineY + 0.14,
        dims.engineOutboardZ,
        dims,
        cowlingMat,
        metalMat,
        darkMat,
        fanRotors,
        disposables,
      ),
    );
    group.add(
      buildEngineAssembly(
        -dims.engineOutboardX,
        dims.engineY + 0.14,
        dims.engineOutboardZ,
        dims,
        cowlingMat,
        metalMat,
        darkMat,
        fanRotors,
        disposables,
      ),
    );
  }

  // 6. Vertical Stabilizer (Tailfin) with custom painted airline emblem
  const vShape = new THREE.Shape();
  vShape.moveTo(0, 0);
  vShape.lineTo(-1.35, dims.vStabHeight);
  vShape.lineTo(-2.12, dims.vStabHeight);
  vShape.lineTo(-1.62, 0);
  vShape.closePath();

  const vGeo = new THREE.ExtrudeGeometry(vShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.02,
    bevelThickness: 0.02,
  });
  vGeo.translate(0, 0, -0.06);
  vGeo.rotateY(Math.PI / 2);

  // Clean planar UVs mapped across the tailfin profile so the airline emblem is sharp
  vGeo.computeBoundingBox();
  const bb = vGeo.boundingBox!;
  const vPos = vGeo.attributes.position;
  const vUv = new Float32Array(vPos.count * 2);
  const zSpan = Math.max(0.01, bb.max.z - bb.min.z);
  const ySpan = Math.max(0.01, bb.max.y - bb.min.y);
  for (let i = 0; i < vPos.count; i++) {
    const z = vPos.getZ(i);
    const y = vPos.getY(i);
    vUv[i * 2] = (bb.max.z - z) / zSpan;
    vUv[i * 2 + 1] = (y - bb.min.y) / ySpan;
  }
  vGeo.setAttribute('uv', new THREE.BufferAttribute(vUv, 2));
  disposables.push(vGeo);

  const vStab = new THREE.Mesh(vGeo, tailMat);
  vStab.position.set(0, dims.radius * 0.56, dims.vStabZ + 0.9);
  vStab.castShadow = true;
  vStab.receiveShadow = true;
  group.add(vStab);

  // 7. Horizontal Stabilizers
  const buildHStab = (side: 1 | -1) => {
    const hShape = new THREE.Shape();
    hShape.moveTo(0, 0.72);
    hShape.lineTo(side * dims.hStabSpanHalf, -0.58);
    hShape.lineTo(side * dims.hStabSpanHalf, -1.02);
    hShape.lineTo(0, -0.42);
    hShape.closePath();

    const hGeo = new THREE.ExtrudeGeometry(hShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.02,
      bevelThickness: 0.02,
    });
    hGeo.rotateX(-Math.PI / 2);
    disposables.push(hGeo);

    const mesh = new THREE.Mesh(hGeo, wingMat);
    mesh.position.set(0, dims.hStabY, dims.hStabZ);
    mesh.rotation.z = side * 0.08;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  group.add(buildHStab(1));
  group.add(buildHStab(-1));

  // 8. Top anti-collision strobe beacon
  const beaconGeo = new THREE.SphereGeometry(0.06, 10, 10);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: 0xff3b30,
    emissiveIntensity: 0.6,
    roughness: 0.2,
  });
  disposables.push(beaconGeo, beaconMat);
  const beaconLight = new THREE.Mesh(beaconGeo, beaconMat);
  beaconLight.position.set(0, dims.doubleDeck ? dims.radius * 1.19 : dims.radius * 1.02, 0.45);
  group.add(beaconLight);

  // 9. Communications satcom radome bump on upper spine
  const domeGeo = new THREE.CapsuleGeometry(0.14, 0.65, 8, 12);
  domeGeo.rotateX(Math.PI / 2);
  domeGeo.scale(1, 0.45, 1);
  disposables.push(domeGeo);
  const dome = new THREE.Mesh(domeGeo, wingMat);
  dome.position.set(0, dims.doubleDeck ? dims.radius * 1.17 : dims.radius * 0.99, -1.3);
  group.add(dome);

  // Slight nose-up dynamic bank pose on showroom stand
  group.position.y = 1.65;

  return { group, fanRotors, beaconLight, disposables };
}

export function createShowroomStage(maxAnisotropy: number): {
  group: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
} {
  const stage = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const gridTex = createFloorGridTexture(maxAnisotropy);
  const floorGeo = new THREE.CircleGeometry(28, 64);
  const floorMat = new THREE.MeshStandardMaterial({
    map: gridTex,
    roughness: 0.68,
    metalness: 0.28,
  });
  disposables.push(gridTex, floorGeo, floorMat);

  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  stage.add(floor);

  // Subtle radial contact shadow under the aircraft
  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(14, 14);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.68,
  });
  disposables.push(shadowTex, shadowGeo, shadowMat);
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  stage.add(shadowPlane);

  // Turntable reference rings
  const ringGeo1 = new THREE.RingGeometry(6.95, 7.02, 96);
  const ringMat1 = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
  });
  const ringGeo2 = new THREE.RingGeometry(7.65, 7.69, 96);
  const ringMat2 = new THREE.MeshBasicMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
  });
  disposables.push(ringGeo1, ringMat1, ringGeo2, ringMat2);

  const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
  ring1.rotation.x = -Math.PI / 2;
  ring1.position.y = 0.03;
  stage.add(ring1);

  const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
  ring2.rotation.x = -Math.PI / 2;
  ring2.position.y = 0.03;
  stage.add(ring2);

  return { group: stage, disposables };
}
