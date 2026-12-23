import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Box,
} from 'lucide-react';
import type { AirframeType, AirlineProfile } from '../types/aviation';
import { GALLERY_IMAGES } from '../data/aviationData';
import {
  buildProceduralAircraft,
  createShowroomStage,
} from './aircraftModelBuilder';

interface Aircraft3DViewerProps {
  airline: AirlineProfile;
  selectedAirframe: AirframeType;
  onSelectAirframe: (type: AirframeType) => void;
}

type CameraPreset = 'hero' | 'front' | 'side' | 'rear' | 'top';

const CAMERA_PRESETS: Record<CameraPreset, { label: string; pos: [number, number, number] }> = {
  hero: { label: '3/4 View', pos: [10.8, 4.8, 10.6] },
  front: { label: 'Front', pos: [0, 2.3, 14.5] },
  side: { label: 'Side', pos: [15.2, 2.6, 0.2] },
  rear: { label: 'Rear', pos: [-2.4, 3.0, -14.8] },
  top: { label: 'Top', pos: [0.01, 18.8, 2.2] },
};

const _targetVec = new THREE.Vector3(0, 1.6, 0);
const _goalPos = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Aircraft3DViewer: React.FC<Aircraft3DViewerProps> = ({
  airline,
  selectedAirframe,
  onSelectAirframe,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const [mode, setMode] = useState<'3d' | 'gallery'>('3d');
  const [webglFailed, setWebglFailed] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [activePreset, setActivePreset] = useState<CameraPreset>('hero');
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const aircraftGroupRef = useRef<THREE.Group | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const fanRotorsRef = useRef<THREE.Object3D[]>([]);
  const beaconRef = useRef<THREE.Mesh | null>(null);
  const aircraftDisposablesRef = useRef<Array<{ dispose: () => void }>>([]);
  const transitionGoalRef = useRef<THREE.Vector3 | null>(null);
  const maxAnisoRef = useRef(1);

  const gallerySlides = [
    {
      src: GALLERY_IMAGES.hangarWidebody,
      title: `${airline.name} Hangar Showcase (Illustrative)`,
      caption: 'Reference hangar photography displayed as a visual fallback alongside the procedural 3D model.',
    },
    {
      src: GALLERY_IMAGES.cockpit,
      title: 'Modern Glass Flight Deck',
      caption: 'Representative commercial widebody avionics deck at twilight.',
    },
    {
      src: GALLERY_IMAGES.cabin,
      title: 'Long-Haul Cabin Interior',
      caption: 'Illustrative cabin layout representative of intercontinental passenger seating.',
    },
    {
      src: GALLERY_IMAGES.engine,
      title: 'High-Bypass Turbofan Detail',
      caption: 'Close-up engineering reference of modern composite wing and turbofan intake.',
    },
  ];

  // Mount Three.js WebGL scene once
  useEffect(() => {
    if (mode !== '3d') return;
    const mount = canvasMountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    maxAnisoRef.current = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const width = Math.max(mount.clientWidth, 320);
    const height = Math.max(mount.clientHeight, 240);
    renderer.setSize(width, height);
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x061022);
    scene.fog = new THREE.FogExp2(0x061022, 0.022);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(...CAMERA_PRESETS.hero.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(_targetVec);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 5.5;
    controls.maxDistance = 26;
    controls.minPolarAngle = 0.1;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.autoRotate = false; // Handled manually so we control pause/resume cleanly
    controls.update();

    // Cancel scripted camera transition immediately when user interacts
    const onControlStart = () => {
      transitionGoalRef.current = null;
      renderer.domElement.style.cursor = 'grabbing';
    };
    const onControlEnd = () => {
      renderer.domElement.style.cursor = 'grab';
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    // 3-point warm/cool aviation studio lighting rig
    const hemi = new THREE.HemisphereLight(0xa5d8ff, 0x0c1b33, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 1.9);
    keyLight.position.set(12, 16, 10);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 42;
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-12, 8, -11);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    fillLight.position.set(-8, 4, 12);
    scene.add(fillLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const overheadSoftbox = new THREE.RectAreaLight(0xe0f2fe, 2.2, 14, 4);
      overheadSoftbox.position.set(0, 8.5, 0);
      overheadSoftbox.lookAt(0, 1.5, 0);
      scene.add(overheadSoftbox);
    }

    // Hangar floor stage
    const stage = createShowroomStage(maxAnisoRef.current);
    scene.add(stage.group);

    // Save refs
    sceneRef.current = scene;
    cameraRef.current = camera;
    controlsRef.current = controls;
    rendererRef.current = renderer;

    // WebGL context loss guard
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    // Build initial aircraft model
    const built = buildProceduralAircraft(airline, selectedAirframe, maxAnisoRef.current);
    scene.add(built.group);
    aircraftGroupRef.current = built.group;
    fanRotorsRef.current = built.fanRotors;
    beaconRef.current = built.beaconLight;
    aircraftDisposablesRef.current = built.disposables;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Resize observer
    const resizeObserver = new ResizeObserver(() => {
      if (!mount || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(mount.clientWidth, 1);
      const h = Math.max(mount.clientHeight, 1);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    });
    resizeObserver.observe(mount);

    // Animation loop (paced properly on software WebGL via afterDraw fenceSync)
    let active = true;
    let frameId = 0;
    let prevTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (!active) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (!active) return;
      const now = performance.now();
      const delta = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      // Smooth 360-degree continuous aircraft rotation when enabled
      if (autoRotateRef.current && aircraftGroupRef.current && !isSoftwareGl) {
        aircraftGroupRef.current.rotation.y += delta * 0.28;
      }

      // Subtle turbofan spinning & beacon flash
      if (!isSoftwareGl) {
        for (let i = 0; i < fanRotorsRef.current.length; i++) {
          fanRotorsRef.current[i].rotation.z += delta * 2.4;
        }
        if (beaconRef.current) {
          const mat = beaconRef.current.material as THREE.MeshStandardMaterial;
          const pulse = Math.pow(Math.max(0, Math.sin(now * 0.0045)), 12);
          mat.emissiveIntensity = 0.2 + pulse * 3.8;
        }
      }

      // Smooth damped camera preset transitions
      if (transitionGoalRef.current && cameraRef.current) {
        const goal = transitionGoalRef.current;
        cameraRef.current.position.x = THREE.MathUtils.damp(cameraRef.current.position.x, goal.x, 5.5, delta);
        cameraRef.current.position.y = THREE.MathUtils.damp(cameraRef.current.position.y, goal.y, 5.5, delta);
        cameraRef.current.position.z = THREE.MathUtils.damp(cameraRef.current.position.z, goal.z, 5.5, delta);
        if (cameraRef.current.position.distanceTo(goal) < 0.06) {
          cameraRef.current.position.copy(goal);
          transitionGoalRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      active = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      aircraftDisposablesRef.current.forEach((d) => d.dispose());
      stage.disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      aircraftGroupRef.current = null;
      sceneRef.current = null;
      rendererRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
    // Intentionally run once per 3D mount; airline/airframe swaps handled in effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Swap procedural aircraft mesh & livery texture without tearing down WebGL context
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || mode !== '3d') return;

    if (aircraftGroupRef.current) {
      scene.remove(aircraftGroupRef.current);
      aircraftDisposablesRef.current.forEach((d) => d.dispose());
    }

    const built = buildProceduralAircraft(airline, selectedAirframe, maxAnisoRef.current);
    scene.add(built.group);
    aircraftGroupRef.current = built.group;
    fanRotorsRef.current = built.fanRotors;
    beaconRef.current = built.beaconLight;
    aircraftDisposablesRef.current = built.disposables;
  }, [airline, selectedAirframe, mode]);

  // Sync fullscreen escape
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handlePreset = (preset: CameraPreset) => {
    setActivePreset(preset);
    const [x, y, z] = CAMERA_PRESETS[preset].pos;
    _goalPos.set(x, y, z);
    transitionGoalRef.current = _goalPos.clone();
    if (aircraftGroupRef.current && (preset === 'front' || preset === 'side' || preset === 'rear' || preset === 'top')) {
      aircraftGroupRef.current.rotation.y = 0;
    }
  };

  const handleZoom = (direction: 'in' | 'out') => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    transitionGoalRef.current = null;
    const offset = camera.position.clone().sub(controls.target);
    const factor = direction === 'in' ? 0.78 : 1.28;
    const nextDist = THREE.MathUtils.clamp(offset.length() * factor, 5.5, 26);
    offset.setLength(nextDist);
    camera.position.copy(controls.target).add(offset);
  };

  const handleReset = () => {
    setAutoRotate(true);
    setActivePreset('hero');
    if (aircraftGroupRef.current) {
      aircraftGroupRef.current.rotation.y = 0;
    }
    _goalPos.set(...CAMERA_PRESETS.hero.pos);
    transitionGoalRef.current = _goalPos.clone();
  };

  const handleToggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!isFullscreen) {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        }
        setIsFullscreen(true);
      } else {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
        setIsFullscreen(false);
      }
    } catch {
      // Fallback CSS fullscreen overlay inside iframe sandboxes
      setIsFullscreen((prev) => !prev);
    }
  };

  const currentSpec =
    airline.fleet.find((f) => f.airframeType === selectedAirframe) ?? airline.fleet[0];

  const showGallery = mode === 'gallery' || webglFailed;

  return (
    <div
      ref={containerRef}
      className={`relative rounded-xl overflow-hidden border border-slate-700/60 bg-[#061022] ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none border-0 h-screen w-screen' : 'h-[400px] sm:h-[460px] w-full'
      }`}
    >
      {/* Top-Left Minimal Model Label (no pills, no backdrop blur over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 z-20 flex flex-col gap-0.5 bg-[#061022]/85 px-3 py-2 rounded-lg border border-white/10">
        <span className="text-xs font-mono text-cyan-300 tracking-wide">
          {showGallery ? 'Aircraft Reference Gallery' : `Interactive 3D · ${currentSpec.model}`}
        </span>
        <span className="text-xs text-slate-300">
          {airline.name} · Reg. <span className="font-mono">{airline.livery.registration}</span>
          {!showGallery && ' · Procedural Livery Model'}
        </span>
      </div>

      {/* Top-Right Mode Toggle + Fullscreen */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        {!webglFailed && (
          <div className="flex items-center bg-[#061022]/90 border border-white/10 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setMode('3d')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === '3d'
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              3D Model
            </button>
            <button
              type="button"
              onClick={() => setMode('gallery')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'gallery'
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Gallery
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={handleToggleFullscreen}
          title={isFullscreen ? 'Exit full screen' : 'View full screen'}
          className="flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium bg-[#061022]/90 border border-white/10 rounded-lg text-slate-200 hover:text-white hover:border-cyan-400/50 transition-colors whitespace-nowrap shrink-0"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Full Screen'}</span>
        </button>
      </div>

      {/* Main Viewport: 3D WebGL Canvas OR Fallback Reference Gallery */}
      {!showGallery ? (
        <div ref={canvasMountRef} className="w-full h-full touch-none" />
      ) : (
        <div className="relative w-full h-full bg-[#061022] flex flex-col">
          <div className="relative flex-1 overflow-hidden">
            <img
              src={gallerySlides[galleryIndex].src}
              alt={gallerySlides[galleryIndex].title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#061022] via-[#061022]/30 to-transparent" />
            <div className="absolute bottom-20 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <p className="text-xs font-mono text-amber-300 mb-1">
                  {webglFailed
                    ? 'WebGL 3D unavailable — showing labeled aircraft gallery fallback'
                    : 'Clearly labeled reference gallery — not a live airline photo'}
                </p>
                <h4 className="text-base font-semibold text-white">
                  {gallerySlides[galleryIndex].title}
                </h4>
                <p className="text-xs text-slate-300 max-w-xl">
                  {gallerySlides[galleryIndex].caption}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {gallerySlides.map((slide, idx) => (
                  <button
                    key={slide.title}
                    type="button"
                    onClick={() => setGalleryIndex(idx)}
                    className={`w-12 h-8 rounded overflow-hidden border transition-all ${
                      idx === galleryIndex
                        ? 'border-cyan-400 ring-1 ring-cyan-400/50'
                        : 'border-white/20 opacity-70 hover:opacity-100'
                    }`}
                    aria-label={`View slide ${idx + 1}`}
                  >
                    <img
                      src={slide.src}
                      alt={slide.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock (Zero Side-Panel Occlusion) */}
      {!showGallery && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96%]">
          <button
            type="button"
            onClick={() => setControlsCollapsed((prev) => !prev)}
            className="flex items-center gap-1 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white bg-[#091529]/95 border border-b-0 border-white/10 rounded-t-lg transition-colors whitespace-nowrap shrink-0"
          >
            {controlsCollapsed ? (
              <>
                <ChevronUp className="w-3 h-3" /> Show Controls
              </>
            ) : (
              <>
                <ChevronDown className="w-3 h-3" /> Hide Controls
              </>
            )}
          </button>

          {!controlsCollapsed && (
            <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 bg-[#091529]/95 border border-white/10 rounded-xl shadow-lg">
              {/* Fleet aircraft switcher */}
              {airline.fleet.length > 1 && (
                <div className="flex items-center gap-1 pr-2 border-r border-white/10">
                  {airline.fleet.map((entry) => (
                    <button
                      key={entry.model}
                      type="button"
                      onClick={() => onSelectAirframe(entry.airframeType)}
                      className={`px-2 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        selectedAirframe === entry.airframeType
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                          : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      {entry.model.replace('Airbus ', '').replace('Boeing ', '')}
                    </button>
                  ))}
                </div>
              )}

              {/* Camera Angles */}
              <div className="flex items-center gap-1 pr-2 border-r border-white/10">
                {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handlePreset(preset)}
                    className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      activePreset === preset
                        ? 'bg-sky-500/20 text-sky-200'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {CAMERA_PRESETS[preset].label}
                  </button>
                ))}
              </div>

              {/* Rotate, Zoom, Reset */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setAutoRotate((prev) => !prev)}
                  className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    autoRotate
                      ? 'bg-cyan-500/20 text-cyan-200'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                  title={autoRotate ? 'Pause 360° rotation' : 'Resume 360° rotation'}
                >
                  {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {autoRotate ? 'Rotate' : 'Paused'}
                </button>
                <button
                  type="button"
                  onClick={() => handleZoom('in')}
                  className="p-1.5 text-slate-300 hover:text-white hover:bg-white/5 rounded-md transition-colors"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleZoom('out')}
                  className="p-1.5 text-slate-300 hover:text-white hover:bg-white/5 rounded-md transition-colors"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="p-1.5 text-slate-300 hover:text-white hover:bg-white/5 rounded-md transition-colors"
                  aria-label="Reset camera"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
