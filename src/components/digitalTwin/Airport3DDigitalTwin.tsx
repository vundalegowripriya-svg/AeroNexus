import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ZoomIn, ZoomOut, RotateCw, Maximize2, Minimize2, RotateCcw, Move } from 'lucide-react';
import type { DigitalTwinAirport } from '../../types/aviation';

interface Airport3DDigitalTwinProps {
  airport: DigitalTwinAirport;
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /swiftshader|llvmpipe|software|mesa offscreen|subzero/i.test(renderer);
  } catch {
    return false;
  }
}

function createProceduralAircraft(fuselageHex = 0xe2e8f0, tailHex = 0x0284c7): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: fuselageHex, metalness: 0.45, roughness: 0.35 });
  const tailMat = new THREE.MeshStandardMaterial({ color: tailHex, metalness: 0.35, roughness: 0.38 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.4 });
  const navCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 4.4, 14), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  g.add(fuselage);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), bodyMat);
  nose.scale.set(1, 0.9, 1.8);
  nose.position.z = 2.2;
  g.add(nose);

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.45), darkMat);
  cockpit.position.set(0, 0.25, 2.38);
  g.add(cockpit);

  const wingGeo = new THREE.BoxGeometry(5.8, 0.08, 1.05);
  const wings = new THREE.Mesh(wingGeo, bodyMat);
  wings.position.set(0, -0.08, 0.15);
  g.add(wings);

  const engineGeo = new THREE.CylinderGeometry(0.18, 0.16, 0.72, 10);
  for (const sx of [-1.25, 1.25]) {
    const eng = new THREE.Mesh(engineGeo, darkMat);
    eng.rotation.x = Math.PI / 2;
    eng.position.set(sx, -0.26, 0.42);
    g.add(eng);
  }

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.35, 1.05), tailMat);
  tailFin.position.set(0, 0.85, -1.9);
  g.add(tailFin);

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.55), bodyMat);
  hStab.position.set(0, 0.25, -2.05);
  g.add(hStab);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), navCyan);
  beacon.position.set(0, 0.52, 0.2);
  g.add(beacon);

  return g;
}

export const Airport3DDigitalTwin: React.FC<Airport3DDigitalTwinProps> = ({ airport }) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const [autoRotate, setAutoRotate] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const autoRotateRef = useRef(true);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareGl(gl);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 520);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040914);
    scene.fog = new THREE.FogExp2(0x040914, 0.0082);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || 960) / (container.clientHeight || 520),
      0.5,
      360,
    );
    camera.position.set(42, 26, 48);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 0.55;
    controls.maxPolarAngle = Math.PI / 2.08;
    controls.minDistance = 14;
    controls.maxDistance = 125;
    controls.target.set(0, 1.5, 0);
    controlsRef.current = controls;

    // 3-Point Atmospheric Aviation Lighting
    scene.add(new THREE.HemisphereLight(0x38bdf8, 0x0b1628, 0.95));
    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.65);
    keyLight.position.set(45, 60, 30);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x0284c7, 1.1);
    rimLight.position.set(-40, 22, -35);
    scene.add(rimLight);
    const warmApron = new THREE.PointLight(0xf59e0b, 18, 50);
    warmApron.position.set(0, 8, 6);
    scene.add(warmApron);

    // Ground & subtle digital grid
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x07101f, roughness: 0.92, metalness: 0.1 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(280, 280), groundMat);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const grid = new THREE.GridHelper(240, 48, 0x0f3b66, 0x0a1c36);
    grid.position.y = 0.02;
    scene.add(grid);

    // Apron concrete slab
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x152236, roughness: 0.85, metalness: 0.08 });
    const apron = new THREE.Mesh(new THREE.BoxGeometry(58, 0.12, 26), apronMat);
    apron.position.set(0, 0.06, 2);
    scene.add(apron);

    // Dual Parallel Illuminated Runways
    const runwayMat = new THREE.MeshStandardMaterial({ color: 0x0b1320, roughness: 0.8, metalness: 0.15 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    const edgeCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const approachAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

    for (const rz of [-22, -36]) {
      const rwy = new THREE.Mesh(new THREE.BoxGeometry(128, 0.14, 6.2), runwayMat);
      rwy.position.set(0, 0.07, rz);
      scene.add(rwy);

      // Center dashes
      for (let x = -56; x <= 56; x += 6) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.03, 0.25), stripeMat);
        dash.position.set(x, 0.16, rz);
        scene.add(dash);
      }

      // Edge lights
      for (let x = -60; x <= 60; x += 8) {
        for (const sz of [-3.3, 3.3]) {
          const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), edgeCyanMat);
          bulb.position.set(x, 0.24, rz + sz);
          scene.add(bulb);
        }
      }

      // Approach strobe bars
      for (let step = 1; step <= 4; step++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 3.2), approachAmberMat);
        bar.position.set(-64 - step * 3.5, 0.18, rz);
        scene.add(bar);
      }
    }

    // Taxiways linking apron to runway
    for (const tx of [-24, 0, 24]) {
      const taxi = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.11, 20), apronMat);
      taxi.position.set(tx, 0.055, -13);
      scene.add(taxi);
      const tLine = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 18), approachAmberMat);
      tLine.position.set(tx, 0.125, -13);
      scene.add(tLine);
    }

    // Main Futuristic Curved Glass Passenger Terminal
    const terminalConcrete = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      metalness: 0.25,
      roughness: 0.15,
      transmission: 0.35,
      opacity: 0.85,
      transparent: true,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.65 });

    const terminalBase = new THREE.Mesh(new THREE.BoxGeometry(42, 4.4, 10.5), terminalConcrete);
    terminalBase.position.set(0, 2.2, 14);
    scene.add(terminalBase);

    const terminalGlass = new THREE.Mesh(new THREE.BoxGeometry(41.2, 3.1, 10.7), glassMat);
    terminalGlass.position.set(0, 2.2, 14);
    scene.add(terminalGlass);

    const terminalRoof = new THREE.Mesh(new THREE.BoxGeometry(44.5, 0.55, 12.6), roofMat);
    terminalRoof.position.set(0, 4.65, 14);
    scene.add(terminalRoof);

    // Roof glow fascia
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(44.6, 0.16, 12.7), edgeCyanMat);
    fascia.position.set(0, 4.45, 14);
    scene.add(fascia);

    // Jet bridges & parked aircraft stands
    const parkedPositions: Array<[number, number, number]> = [
      [-14, 0.72, 4.5],
      [-4.5, 0.72, 4.5],
      [5.5, 0.72, 4.5],
      [15, 0.72, 4.5],
    ];
    parkedPositions.forEach(([px, py, pz], idx) => {
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.0, 5.2), terminalConcrete);
      bridge.position.set(px, 2.0, 8.2);
      scene.add(bridge);

      const standBox = new THREE.Mesh(
        new THREE.RingGeometry(2.6, 2.9, 24),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }),
      );
      standBox.rotation.x = -Math.PI / 2;
      standBox.position.set(px, 0.14, pz);
      scene.add(standBox);

      const parkedPlane = createProceduralAircraft(0xf1f5f9, idx % 2 === 0 ? 0x0284c7 : 0x38bdf8);
      parkedPlane.position.set(px, py, pz - 1.1);
      parkedPlane.rotation.y = Math.PI;
      parkedPlane.scale.setScalar(0.95);
      scene.add(parkedPlane);
    });

    // Air Traffic Control Tower with Rotating Radar Bar
    const towerGroup = new THREE.Group();
    towerGroup.position.set(-28, 0, 12);
    const towerShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.0, 15, 12), terminalConcrete);
    towerShaft.position.y = 7.5;
    towerGroup.add(towerShaft);

    const towerCab = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.2, 2.8, 12), glassMat);
    towerCab.position.y = 16.0;
    towerGroup.add(towerCab);

    const towerCap = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.3, 0.6, 12), roofMat);
    towerCap.position.y = 17.6;
    towerGroup.add(towerCap);

    const radarArm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 0.45), edgeCyanMat);
    radarArm.position.y = 18.6;
    towerGroup.add(radarArm);
    scene.add(towerGroup);

    // Side Hangars & Cargo Facilities
    for (const hx of [31, 41]) {
      const hangar = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.8, 10), roofMat);
      hangar.position.set(hx, 2.4, 10);
      scene.add(hangar);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.25, 0.2), edgeCyanMat);
      stripe.position.set(hx, 4.5, 5);
      scene.add(stripe);
    }

    // Apron Floodlight Poles
    for (const lx of [-21, -9, 1, 11, 22]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.5, 6), roofMat);
      pole.position.set(lx, 3.75, 9.2);
      scene.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.4), stripeMat);
      head.position.set(lx, 7.6, 9.0);
      scene.add(head);
    }

    // Animated Ground Service Vehicles (fuel trucks / baggage tugs)
    const vehicles: Array<{ mesh: THREE.Mesh; zLane: number; speed: number; offset: number }> = [];
    const vehColors = [0xf59e0b, 0x38bdf8, 0x34d399, 0xe2e8f0];
    for (let i = 0; i < 4; i++) {
      const vMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.65, 0.8),
        new THREE.MeshStandardMaterial({ color: vehColors[i], roughness: 0.4, metalness: 0.3 }),
      );
      vMesh.position.y = 0.45;
      scene.add(vMesh);
      vehicles.push({
        mesh: vMesh,
        zLane: 0.4 + (i % 2) * 1.4,
        speed: 4.5 + i * 1.1,
        offset: i * 14,
      });
    }

    // Animated Moving Aircraft (Runway Takeoff & Approach Cycle)
    const takeoffPlane = createProceduralAircraft(0xf8fafc, 0x0ea5e9);
    takeoffPlane.scale.setScalar(1.25);
    scene.add(takeoffPlane);

    const taxiPlane = createProceduralAircraft(0xe2e8f0, 0x6366f1);
    taxiPlane.scale.setScalar(1.0);
    scene.add(taxiPlane);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let disposed = false;
    let syncTimer: number | null = null;
    const clock = new THREE.Clock();

    const animate = () => {
      if (disposed) return;
      const t = clock.getElapsedTime();

      radarArm.rotation.y = t * 1.8;

      if (!prefersReduced) {
        // Vehicles shuttle smoothly across apron service lane
        vehicles.forEach((v) => {
          const x = ((t * v.speed + v.offset) % 52) - 26;
          v.mesh.position.set(x, 0.45, v.zLane);
        });

        // Takeoff jet rolls down runway 1 and lifts off smoothly
        const cycle = (t * 0.14) % 1;
        const rx = -62 + cycle * 148;
        const lift = cycle > 0.55 ? Math.pow((cycle - 0.55) / 0.45, 1.8) * 26 : 0;
        takeoffPlane.position.set(rx, 0.9 + lift, -22);
        takeoffPlane.rotation.set(0, Math.PI / 2, lift > 0.2 ? -0.22 : 0);

        // Taxiing jet rolls steadily along rear runway
        const tCycle = (t * 0.08 + 0.5) % 1;
        taxiPlane.position.set(60 - tCycle * 120, 0.85, -36);
        taxiPlane.rotation.set(0, -Math.PI / 2, 0);
      } else {
        takeoffPlane.position.set(-10, 4.5, -22);
        takeoffPlane.rotation.set(0, Math.PI / 2, -0.15);
        taxiPlane.position.set(16, 0.85, -36);
        taxiPlane.rotation.set(0, -Math.PI / 2, 0);
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl && gl instanceof WebGL2RenderingContext) {
        syncTimer = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(animate);
        }, 42);
      } else {
        rafId = requestAnimationFrame(animate);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (syncTimer) window.clearTimeout(syncTimer);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [airport.code]);

  const handleZoom = (factor: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const dir = cam.position.clone().sub(ctrl.target);
    const newLen = Math.min(125, Math.max(14, dir.length() * factor));
    cam.position.copy(ctrl.target).add(dir.normalize().multiplyScalar(newLen));
    ctrl.update();
  };

  const handleReset = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    cam.position.set(42, 26, 48);
    ctrl.target.set(0, 1.5, 0);
    ctrl.update();
  };

  const toggleFullscreen = async () => {
    const el = wrapperRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  return (
    <div
      ref={wrapperRef}
      className={`relative rounded-2xl overflow-hidden border border-slate-700/80 bg-[#040914] ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none' : 'h-[500px] sm:h-[560px]'
      }`}
    >
      {webglFailed ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
          <p className="text-lg font-semibold text-white mb-2">3D WebGL Preview Unavailable</p>
          <p className="text-sm text-slate-400 max-w-md">
            Your browser environment paused hardware/software WebGL rendering. Switch to the MAP or
            AIRPORT INFORMATION tabs to inspect {airport.code} ({airport.city}).
          </p>
        </div>
      ) : (
        <div ref={mountRef} className="w-full h-full" />
      )}

      {/* Top Solid Label Bar (no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-wrap items-start justify-between gap-2">
        <div className="bg-[#050e1e]/92 border border-slate-700/80 rounded-xl px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-bold text-cyan-300">{airport.code}</span>
            <span className="text-sm font-semibold text-white">{airport.city} Airport Digital Twin</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Representative 3D Demonstration Model · {airport.runways.length} Runway(s) · {airport.terminals.length} Terminal(s)
          </p>
        </div>

        <div className="bg-[#050e1e]/92 border border-slate-700/80 rounded-lg px-3 py-1.5 text-[11px] text-slate-300 flex items-center gap-1.5">
          <Move className="w-3.5 h-3.5 text-cyan-400" />
          Drag to Rotate · Right-Drag to Pan · Scroll to Zoom
        </div>
      </div>

      {/* Interactive Camera Controls Bar */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-[#050e1e]/95 border border-slate-700/85 rounded-xl p-1.5 shadow-2xl">
        <button
          type="button"
          onClick={() => handleZoom(0.78)}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 hover:text-white hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          title="Zoom In"
        >
          <ZoomIn className="w-3.5 h-3.5 text-cyan-400" />
          Zoom In
        </button>
        <button
          type="button"
          onClick={() => handleZoom(1.28)}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 hover:text-white hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          title="Zoom Out"
        >
          <ZoomOut className="w-3.5 h-3.5 text-cyan-400" />
          Zoom Out
        </button>
        <button
          type="button"
          onClick={() => setAutoRotate((r) => !r)}
          className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap border ${
            autoRotate
              ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40'
              : 'text-slate-200 hover:text-white hover:bg-slate-800 border-transparent'
          }`}
          title="Toggle Rotation"
        >
          <RotateCw className="w-3.5 h-3.5" />
          Rotate
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 hover:text-white hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          title="Reset View"
        >
          <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
          Reset View
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 hover:text-white hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          title="Toggle Fullscreen"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-cyan-400" /> : <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />}
          {isFullscreen ? 'Exit Full' : 'Full Screen'}
        </button>
      </div>
    </div>
  );
};
