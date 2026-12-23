import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Clock, Layers, Users, RotateCcw } from 'lucide-react';
import type { DigitalTwinAirport, TerminalZone } from '../../types/aviation';
import { TERMINAL_ZONES } from '../../data/digitalTwinData';

interface TerminalView3DProps {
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

export const TerminalView3D: React.FC<TerminalView3DProps> = ({ airport }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [activeZoneId, setActiveZoneId] = useState<string>(TERMINAL_ZONES[0].id);
  const [webglFailed, setWebglFailed] = useState(false);

  const activeZone: TerminalZone =
    TERMINAL_ZONES.find((z) => z.id === activeZoneId) ?? TERMINAL_ZONES[0];

  const desiredCamRef = useRef<THREE.Vector3>(new THREE.Vector3(...TERMINAL_ZONES[0].cameraPos));
  const desiredTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(...TERMINAL_ZONES[0].lookTarget));
  const transitioningRef = useRef<boolean>(false);

  useEffect(() => {
    desiredCamRef.current.set(...activeZone.cameraPos);
    desiredTargetRef.current.set(...activeZone.lookTarget);
    transitioningRef.current = true;
  }, [activeZone]);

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
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 480);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x061021);
    scene.fog = new THREE.Fog(0x061021, 35, 95);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      48,
      (container.clientWidth || 960) / (container.clientHeight || 480),
      0.2,
      180,
    );
    camera.position.set(...TERMINAL_ZONES[0].cameraPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.05;
    controls.minDistance = 4;
    controls.maxDistance = 48;
    controls.target.set(...TERMINAL_ZONES[0].lookTarget);
    controls.addEventListener('start', () => {
      transitioningRef.current = false;
    });

    // Architectural Interior Lighting
    scene.add(new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 1.1));
    const overhead1 = new THREE.DirectionalLight(0xe0f2fe, 1.4);
    overhead1.position.set(14, 24, 18);
    scene.add(overhead1);
    const overhead2 = new THREE.DirectionalLight(0x38bdf8, 0.9);
    overhead2.position.set(-16, 18, -14);
    scene.add(overhead2);

    // Polished terrazzo terminal floor
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x0f1d33, roughness: 0.28, metalness: 0.35 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(66, 62), floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const floorGrid = new THREE.GridHelper(60, 30, 0x164e63, 0x0d213d);
    floorGrid.position.y = 0.02;
    scene.add(floorGrid);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.4 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      metalness: 0.15,
      roughness: 0.12,
      transmission: 0.45,
      opacity: 0.48,
      transparent: true,
    });
    const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const amberGlow = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const emeraldGlow = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const violetGlow = new THREE.MeshBasicMaterial({ color: 0x818cf8 });

    // Terminal roof structural ribs (open cutaway top feel)
    for (let z = -22; z <= 22; z += 11) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(50, 0.35, 0.6), wallMat);
      beam.position.set(0, 9.8, z);
      scene.add(beam);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(46, 0.1, 0.18), cyanGlow);
      strip.position.set(0, 9.55, z);
      scene.add(strip);
    }

    // Perimeter glass walls (Entrance South + Airside North)
    const entranceGlass = new THREE.Mesh(new THREE.BoxGeometry(48, 8.5, 0.3), glassMat);
    entranceGlass.position.set(0, 4.25, 22);
    scene.add(entranceGlass);

    // Entrance canopy & sliding doors
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(16, 0.4, 5), wallMat);
    canopy.position.set(0, 4.8, 24.5);
    scene.add(canopy);
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(8, 3.6, 0.4), cyanGlow);
    doorFrame.position.set(0, 1.8, 22.1);
    scene.add(doorFrame);

    const airsideGlass = new THREE.Mesh(new THREE.BoxGeometry(48, 8.5, 0.3), glassMat);
    airsideGlass.position.set(0, 4.25, -21);
    scene.add(airsideGlass);

    // Zone 1: Check-in Counters (West-South Islands)
    for (let i = 0; i < 4; i++) {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.15, 1.3), wallMat);
      desk.position.set(-11, 0.58, 6 + i * 3.1);
      scene.add(desk);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.45, 0.15), cyanGlow);
      screen.position.set(-11, 3.1, 5.5 + i * 3.1);
      scene.add(screen);
    }

    // Zone 2: Central Information Desk (Circular Rotunda Kiosk)
    const infoBase = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.0, 1.1, 24), wallMat);
    infoBase.position.set(0, 0.55, 5.5);
    scene.add(infoBase);
    const infoHalo = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.12, 10, 32), cyanGlow);
    infoHalo.rotation.x = Math.PI / 2;
    infoHalo.position.set(0, 3.8, 5.5);
    scene.add(infoHalo);

    // Zone 3: Security Checkpoints (East-Center Screening Arches)
    for (let i = 0; i < 4; i++) {
      const x = 4.5 + i * 2.9;
      const archL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, 0.7), wallMat);
      archL.position.set(x - 0.75, 1.25, 0);
      scene.add(archL);
      const archR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, 0.7), wallMat);
      archR.position.set(x + 0.75, 1.25, 0);
      scene.add(archR);
      const archTop = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.3, 0.75), amberGlow);
      archTop.position.set(x, 2.55, 0);
      scene.add(archTop);
      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 4.4), wallMat);
      belt.position.set(x + 0.25, 0.4, 2.6);
      scene.add(belt);
    }

    // Zone 4: Passenger Waiting Lounge Seating Pods
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.65, 0.9), new THREE.MeshStandardMaterial({ color: 0x164e63, roughness: 0.5 }));
        seat.position.set(-10 + c * 4.2, 0.35, -7 - r * 2.8);
        scene.add(seat);
      }
    }
    const loungeBanner = new THREE.Mesh(new THREE.BoxGeometry(10, 0.25, 0.25), emeraldGlow);
    loungeBanner.position.set(-6, 4.2, -9.5);
    scene.add(loungeBanner);

    // Zone 5: Departure Gate Podiums & Digital Screens
    for (const gx of [3, 9, 15]) {
      const podium = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 1.1), wallMat);
      podium.position.set(gx, 0.6, -16);
      scene.add(podium);
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 0.16), cyanGlow);
      board.position.set(gx, 3.6, -16);
      scene.add(board);
    }

    // Zone 6: Boarding Jetway Bridge + Aircraft Nose silhouette outside glass
    const jetway = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 9.5), glassMat);
    jetway.position.set(4.5, 2.2, -25.5);
    scene.add(jetway);
    const jetwayFrame = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.2, 9.6), violetGlow);
    jetwayFrame.position.set(4.5, 3.65, -25.5);
    scene.add(jetwayFrame);

    const extFuse = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 12, 14),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.3 }),
    );
    extFuse.rotation.z = Math.PI / 2;
    extFuse.position.set(4.5, 2.2, -31.8);
    scene.add(extFuse);

    // Zone 7: Arrival Corridor (West Airside)
    const arrivalWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.6, 16), glassMat);
    arrivalWall.position.set(-14.5, 1.8, -8);
    scene.add(arrivalWall);
    const arrivalStrip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 16), violetGlow);
    arrivalStrip.position.set(-14.5, 3.7, -8);
    scene.add(arrivalStrip);

    // Zone 8: Animated Baggage Claim Carousel
    const carouselGroup = new THREE.Group();
    carouselGroup.position.set(-17.5, 0.45, 1.2);
    const track = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.85, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.6 }),
    );
    track.rotation.x = Math.PI / 2;
    track.scale.set(0.65, 1.35, 0.35);
    carouselGroup.add(track);

    const bags: Array<{ mesh: THREE.Mesh; phase: number }> = [];
    const bagColors = [0x38bdf8, 0xf59e0b, 0xf43f5e, 0x34d399, 0xa78bfa];
    for (let i = 0; i < 6; i++) {
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.55, 0.45),
        new THREE.MeshStandardMaterial({ color: bagColors[i % bagColors.length], roughness: 0.45 }),
      );
      bag.position.y = 0.55;
      carouselGroup.add(bag);
      bags.push({ mesh: bag, phase: (i / 6) * Math.PI * 2 });
    }
    scene.add(carouselGroup);

    // Subtle ground glow beacon highlighting the selected zone target
    const markerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
    );
    markerRing.rotation.x = -Math.PI / 2;
    markerRing.position.set(desiredTargetRef.current.x, 0.08, desiredTargetRef.current.z);
    scene.add(markerRing);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let rafId = 0;
    let disposed = false;
    let syncTimer: number | null = null;
    const clock = new THREE.Clock();

    const animate = () => {
      if (disposed) return;
      const t = clock.getElapsedTime();

      // Rotate luggage along oval baggage claim carousel
      bags.forEach((b) => {
        const angle = b.phase + t * 0.55;
        b.mesh.position.set(Math.cos(angle) * 2.75, 0.55, Math.sin(angle) * 5.65);
        b.mesh.rotation.y = -angle;
      });

      // Smoothly glide camera to selected terminal zone
      if (transitioningRef.current) {
        camera.position.lerp(desiredCamRef.current, 0.08);
        controls.target.lerp(desiredTargetRef.current, 0.08);
        if (
          camera.position.distanceTo(desiredCamRef.current) < 0.15 &&
          controls.target.distanceTo(desiredTargetRef.current) < 0.15
        ) {
          transitioningRef.current = false;
        }
      }

      markerRing.position.lerp(
        new THREE.Vector3(desiredTargetRef.current.x, 0.08, desiredTargetRef.current.z),
        0.12,
      );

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

  return (
    <div className="space-y-4">
      {/* Zone Quick Navigation Strip */}
      <div className="flex flex-wrap gap-2">
        {TERMINAL_ZONES.map((zone) => {
          const isActive = zone.id === activeZoneId;
          return (
            <button
              key={zone.id}
              type="button"
              onClick={() => setActiveZoneId(zone.id)}
              className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-100 shadow-[0_0_14px_rgba(56,189,248,0.2)]'
                  : 'bg-[#081529] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              {zone.shortLabel}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* 3D Inside-Terminal Viewport */}
        <div className="xl:col-span-8 relative rounded-2xl overflow-hidden border border-slate-700/80 bg-[#061021] h-[440px] sm:h-[490px]">
          {webglFailed ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
              <p className="text-base font-semibold text-white mb-2">Interactive 3D Terminal Unavailable</p>
              <p className="text-sm text-slate-400 max-w-sm">
                WebGL is unavailable in this browser context. Use the zone buttons to review {airport.code} terminal operations details.
              </p>
            </div>
          ) : (
            <div ref={mountRef} className="w-full h-full" />
          )}

          <div className="pointer-events-none absolute top-3.5 left-3.5 bg-[#040c1a]/92 border border-slate-700/80 rounded-lg px-3.5 py-2">
            <div className="text-xs font-semibold text-white">
              {airport.code} · {activeZone.label}
            </div>
            <div className="text-[10px] text-cyan-300">
              Interactive 3D Demonstration Model — Click zones or drag to orbit
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              desiredCamRef.current.set(...activeZone.cameraPos);
              desiredTargetRef.current.set(...activeZone.lookTarget);
              transitioningRef.current = true;
            }}
            className="absolute bottom-3.5 right-3.5 flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#040c1a]/92 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
            Re-center Zone
          </button>
        </div>

        {/* Active Zone Details Panel */}
        <div className="xl:col-span-4 bg-[#081529] border border-slate-800/90 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
                {airport.city} ({airport.code}) · Inside Terminal
              </span>
              <h3 className="text-xl font-bold text-white mt-1">{activeZone.label}</h3>
              <p className="text-sm text-slate-300 leading-relaxed mt-2">{activeZone.description}</p>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-800">
              <div className="flex items-start gap-2.5 text-sm">
                <Layers className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-[11px] text-slate-500">Location &amp; Facilities</div>
                  <div className="text-slate-100 font-medium">{activeZone.floor}</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5 text-sm">
                <Users className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-[11px] text-slate-500">Active Counters / Zones</div>
                  <div className="text-slate-100 font-medium">{activeZone.counters}</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5 text-sm">
                <Clock className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-[11px] text-slate-500">Status / Wait Estimate</div>
                  <div className="text-slate-100 font-medium">
                    {activeZone.waitEstimate} · {activeZone.hours}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800">
            <div className="text-[11px] text-slate-500 mb-2">Available Terminals at {airport.code}</div>
            <div className="flex flex-wrap gap-1.5">
              {airport.terminals.map((t) => (
                <span
                  key={t}
                  className="px-2.5 py-1 text-[11px] font-medium bg-slate-900 border border-slate-700/80 text-slate-200 rounded-md"
                >
                  {t}
                </span>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 mt-3">
              Zone layout and wait times represent demonstration data for spatial exploration.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
