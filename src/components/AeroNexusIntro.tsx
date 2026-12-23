import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Volume2, VolumeX, RotateCcw, Maximize2, Minimize2, ArrowRight } from 'lucide-react';
import { buildAeroNexusTitle } from './intro/aeroNexusLetters';
import {
  buildCloudBank,
  buildDigitalAirportNetwork,
  buildFlightPaths,
  buildFuturisticJet,
  buildFuturisticRunway,
  createGlowDotTexture,
} from './intro/aeroNexusSceneParts';
import { AeroNexusSoundEngine } from './intro/aeroNexusAudio';

interface AeroNexusIntroProps {
  onComplete: () => void;
}

const INTRO_DURATION = 8.0; // EXACT 8.0 seconds — never exceeds 8 seconds
const MORPH_PARTICLE_COUNT = 2600;
const STAR_PARTICLE_COUNT = 1400;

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

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function smoothStep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function createBurstFlareTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Central white-cyan starburst core
    const rad = ctx.createRadialGradient(256, 256, 4, 256, 256, 250);
    rad.addColorStop(0, 'rgba(255,255,255,1)');
    rad.addColorStop(0.18, 'rgba(186,230,253,0.9)');
    rad.addColorStop(0.45, 'rgba(14,165,233,0.34)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 512, 512);

    // Anamorphic horizontal streak
    const streak = ctx.createLinearGradient(0, 256, 512, 256);
    streak.addColorStop(0, 'rgba(0,0,0,0)');
    streak.addColorStop(0.32, 'rgba(56,189,248,0.55)');
    streak.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    streak.addColorStop(0.68, 'rgba(56,189,248,0.55)');
    streak.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = streak;
    ctx.fillRect(0, 240, 512, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const AeroNexusIntro: React.FC<AeroNexusIntroProps> = ({ onComplete }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const soundRef = useRef<AeroNexusSoundEngine | null>(null);
  const startTimeRef = useRef<number>(performance.now());
  const timelineRef = useRef<number>(0);

  const [audioActive, setAudioActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [introFinished, setIntroFinished] = useState(false);

  const handleEnableSound = async () => {
    const engine = soundRef.current;
    if (!engine) return;
    engine.setMuted(false);
    setMuted(false);
    const ok = await engine.unlockAndPlay(Math.min(timelineRef.current, INTRO_DURATION));
    setAudioActive(ok);
  };

  const handleToggleMute = async () => {
    const engine = soundRef.current;
    if (!engine) return;
    if (!audioActive) {
      await handleEnableSound();
      return;
    }
    const next = !muted;
    engine.setMuted(next);
    setMuted(next);
  };

  const handleReplay = () => {
    startTimeRef.current = performance.now();
    timelineRef.current = 0;
    setIntroFinished(false);
    if (soundRef.current && audioActive && !muted) {
      void soundRef.current.unlockAndPlay(0);
    }
  };

  const handleFullscreen = async () => {
    const el = rootRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } else {
        setIsFullscreen((p) => !p);
      }
    } catch {
      setIsFullscreen((p) => !p);
    }
  };

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    const engine = new AeroNexusSoundEngine();
    soundRef.current = engine;
    void engine.unlockAndPlay(0).then((ok) => {
      if (ok) setAudioActive(true);
    });

    const mount = canvasMountRef.current;
    if (!mount) {
      return () => {
        engine.stop();
      };
    }

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return () => {
        engine.stop();
      };
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const initW = Math.max(mount.clientWidth, 320);
    const initH = Math.max(mount.clientHeight, 240);
    renderer.setSize(initW, initH);
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000206);
    scene.fog = new THREE.FogExp2(0x000206, 0.022);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 180);
    camera.position.set(0, 1.2, 18);

    // Hollywood Three-Point Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x020617, 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xeef6ff, 2.5);
    keyLight.position.set(9, 12, 14);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 3.0);
    rimLight.position.set(-11, 6, -12);
    scene.add(rimLight);

    const sweepLight = new THREE.PointLight(0xffffff, 0, 20, 1.3);
    sweepLight.position.set(-11, 1.8, 3.6);
    scene.add(sweepLight);

    const allDisposables: Array<{ dispose: () => void }> = [envTex];

    // 1. Rapidly Spreading Electric-Blue & Silver Particles (0–2s)
    const glowTex = createGlowDotTexture();
    allDisposables.push(glowTex);

    const starDirs = new Float32Array(STAR_PARTICLE_COUNT * 3);
    const starPos = new Float32Array(STAR_PARTICLE_COUNT * 3);
    const starCol = new Float32Array(STAR_PARTICLE_COUNT * 3);
    const starRadii = new Float32Array(STAR_PARTICLE_COUNT);
    for (let i = 0; i < STAR_PARTICLE_COUNT; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starDirs[i * 3] = Math.sin(phi) * Math.cos(theta) * 1.4;
      starDirs[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * 0.85;
      starDirs[i * 3 + 2] = Math.cos(phi) * 1.1;
      starRadii[i] = 10 + Math.random() * 44;

      const isSilver = Math.random() > 0.62;
      starCol[i * 3] = isSilver ? 0.92 : 0.14;
      starCol[i * 3 + 1] = isSilver ? 0.96 : 0.72;
      starCol[i * 3 + 2] = 1.0;
    }
    const starGeo = new THREE.BufferGeometry();
    const starPosAttr = new THREE.BufferAttribute(starPos, 3);
    starGeo.setAttribute('position', starPosAttr);
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.3,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    allDisposables.push(starGeo, starMat);
    const starField = new THREE.Points(starGeo, starMat);
    starField.position.set(0, 1.5, -10);
    scene.add(starField);

    // 2. Futuristic Digital Runway + Radar Sweep
    const runway = buildFuturisticRunway(maxAniso);
    scene.add(runway.group);
    allDisposables.push(...runway.disposables);

    // 3. Illuminated Clouds & Luminous Flight Paths
    const clouds = buildCloudBank();
    scene.add(clouds.group);
    allDisposables.push(...clouds.disposables);

    const flightPaths = buildFlightPaths();
    scene.add(flightPaths.group);
    allDisposables.push(...flightPaths.disposables);

    // 4. Futuristic Metallic Passenger Aircraft
    const jet = buildFuturisticJet();
    scene.add(jet.group);
    allDisposables.push(...jet.disposables);

    // 5. Glowing Digital Airport Network (behind final hero title)
    const network = buildDigitalAirportNetwork();
    network.group.position.set(0, 1.5, -18.5);
    network.group.visible = false;
    scene.add(network.group);
    allDisposables.push(...network.disposables);

    // 6. Metallic 3D Title "AERO NEXUS" + Morphing Particles
    const title = buildAeroNexusTitle(MORPH_PARTICLE_COUNT);
    title.group.position.set(0, 1.6, 0);
    scene.add(title.group);
    allDisposables.push(...title.disposables);

    const morphOrigins = new Float32Array(MORPH_PARTICLE_COUNT * 3);
    const morphAngles = new Float32Array(MORPH_PARTICLE_COUNT);
    const morphPositions = new Float32Array(MORPH_PARTICLE_COUNT * 3);
    const morphColors = new Float32Array(MORPH_PARTICLE_COUNT * 3);

    for (let i = 0; i < MORPH_PARTICLE_COUNT; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 8 + Math.random() * 22;
      morphOrigins[i * 3] = Math.cos(ang) * rad;
      morphOrigins[i * 3 + 1] = (Math.random() - 0.5) * 14;
      morphOrigins[i * 3 + 2] = -12 + Math.sin(ang) * rad * 0.6;
      morphAngles[i] = ang;

      const isSilver = Math.random() > 0.45;
      morphColors[i * 3] = isSilver ? 0.94 : 0.16;
      morphColors[i * 3 + 1] = isSilver ? 0.97 : 0.78;
      morphColors[i * 3 + 2] = 1.0;
    }

    const morphGeo = new THREE.BufferGeometry();
    const morphPosAttr = new THREE.BufferAttribute(morphPositions, 3);
    morphGeo.setAttribute('position', morphPosAttr);
    morphGeo.setAttribute('color', new THREE.BufferAttribute(morphColors, 3));
    const morphMat = new THREE.PointsMaterial({
      size: 0.25,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    allDisposables.push(morphGeo, morphMat);
    const morphPoints = new THREE.Points(morphGeo, morphMat);
    morphPoints.position.set(0, 1.6, 0);
    scene.add(morphPoints);

    // 7. Cinematic Title Reveal Light Burst Flare (4.9s – 5.8s)
    const burstTex = createBurstFlareTexture();
    const burstMat = new THREE.SpriteMaterial({
      map: burstTex,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0,
    });
    allDisposables.push(burstTex, burstMat);
    const burstFlare = new THREE.Sprite(burstMat);
    burstFlare.position.set(0, 1.6, 0.8);
    scene.add(burstFlare);

    // 8. Subtle Expanding Blue Energy Waves (6.0s – 8.0s)
    const waveRings: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const rGeo = new THREE.RingGeometry(2.6, 2.74, 96);
      const rMat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0x38bdf8 : 0xbae6fd,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      allDisposables.push(rGeo, rMat);
      const ring = new THREE.Mesh(rGeo, rMat);
      ring.position.set(0, 1.6, -1.6);
      scene.add(ring);
      waveRings.push(ring);
    }

    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(mount.clientWidth, 1);
      const h = Math.max(mount.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(mount);

    const _lookTarget = new THREE.Vector3(0, 1.5, -10);

    let active = true;
    let frameId = 0;
    let markedFinished = false;
    startTimeRef.current = performance.now();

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

    const renderFrame = (rawElapsed: number) => {
      // Strictly clamp animation timeline at EXACTLY 8.0 seconds
      const elapsed = Math.min(rawElapsed, INTRO_DURATION);
      timelineRef.current = elapsed;

      if (rawElapsed >= INTRO_DURATION && !markedFinished) {
        markedFinished = true;
        setIntroFinished(true);
      }

      // ---- 0.0–2.0s: Rapidly Expanding Electric-Blue Particles & Runway ----
      const spread = easeOutCubic(smoothStep(0.05, 1.85, elapsed));
      starMat.opacity = smoothStep(0.0, 0.45, elapsed) * 0.92;
      const sArr = starPosAttr.array as Float32Array;
      for (let i = 0; i < STAR_PARTICLE_COUNT; i++) {
        const ix = i * 3;
        const r = starRadii[i] * (0.04 + spread * 0.96);
        sArr[ix] = starDirs[ix] * r;
        sArr[ix + 1] = starDirs[ix + 1] * r;
        sArr[ix + 2] = starDirs[ix + 2] * r;
      }
      starPosAttr.needsUpdate = true;
      starField.rotation.y = elapsed * 0.025;

      const runwayVis = smoothStep(0.3, 1.4, elapsed) * (1 - smoothStep(4.0, 5.2, elapsed) * 0.78);
      runway.group.visible = runwayVis > 0.02;
      runway.group.position.y = THREE.MathUtils.lerp(-0.35, 0, smoothStep(0.3, 1.5, elapsed));

      runway.approachLights.forEach((bulb, idx) => {
        const pairIdx = Math.floor(idx / 2);
        const wave = Math.sin(elapsed * 12.0 - pairIdx * 0.75);
        const mat = bulb.material as THREE.MeshBasicMaterial;
        mat.color.setRGB(
          0.12 + Math.max(0, wave) * 0.85,
          0.58 + Math.max(0, wave) * 0.42,
          1.0,
        );
      });

      // ---- 2.0–4.0s: Digital Radar Scan, Clouds, Flight Paths & Aircraft Reveal ----
      const radarMat = runway.radarMesh.material as THREE.MeshBasicMaterial;
      radarMat.opacity =
        smoothStep(1.75, 2.35, elapsed) * (1 - smoothStep(4.1, 5.3, elapsed) * 0.72) * 0.88;
      runway.radarMesh.rotation.z = -elapsed * 2.2;
      runway.radarMesh.scale.setScalar(
        THREE.MathUtils.lerp(0.3, 1.45, easeOutCubic(smoothStep(1.75, 3.2, elapsed))),
      );

      clouds.group.visible = elapsed > 1.4 && elapsed < 6.4;
      clouds.group.position.x = Math.sin(elapsed * 0.3) * 1.4;

      flightPaths.group.visible = elapsed > 1.6;
      flightPaths.group.children.forEach((child, idx) => {
        const m = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        m.opacity =
          smoothStep(1.6 + idx * 0.2, 2.4 + idx * 0.2, elapsed) *
          (elapsed > 4.8 ? 0.22 : 0.72);
      });

      // Aircraft reveal (2.0–4.0s) & fly-behind in final hero shot (6.0–8.0s)
      if (elapsed < 4.5) {
        const p = smoothStep(1.85, 4.15, elapsed);
        jet.group.visible = p > 0.01 && p < 0.99;
        jet.group.position.set(
          THREE.MathUtils.lerp(-17, 17, p),
          THREE.MathUtils.lerp(1.4, 5.8, easeOutCubic(p)),
          THREE.MathUtils.lerp(-13, -1.5, p),
        );
        jet.group.rotation.set(-0.18, 1.15, -0.24);
        jet.group.scale.setScalar(0.92);
      } else {
        const hp = smoothStep(5.85, 7.98, elapsed);
        jet.group.visible = elapsed >= 5.85;
        jet.group.position.set(
          THREE.MathUtils.lerp(-16, 4.8, hp),
          THREE.MathUtils.lerp(2.7, 3.85, Math.sin(hp * Math.PI * 0.65)),
          -7.0,
        );
        jet.group.rotation.set(-0.07, Math.PI / 2, -0.1);
        jet.group.scale.setScalar(0.76);
      }

      // ---- 4.0–6.0s: Particle Rush & Metallic 3D "AERO NEXUS" Reveal + Light Burst ----
      const convergeT = easeInOutCubic(smoothStep(3.8, 5.15, elapsed));
      const morphFadeIn = smoothStep(3.4, 4.1, elapsed);
      const morphFadeOut = 1 - smoothStep(5.2, 6.3, elapsed) * 0.68;
      morphMat.opacity = morphFadeIn * morphFadeOut;

      const mArr = morphPosAttr.array as Float32Array;
      for (let i = 0; i < MORPH_PARTICLE_COUNT; i++) {
        const ix = i * 3;
        const swirl = (1 - convergeT) * 1.15;
        const ang = morphAngles[i] + swirl * 2.5;
        const ox =
          morphOrigins[ix] * Math.cos(ang * 0.25) -
          morphOrigins[ix + 2] * Math.sin(ang * 0.25) * 0.16;
        const oy = morphOrigins[ix + 1];
        const oz = morphOrigins[ix + 2];

        mArr[ix] = THREE.MathUtils.lerp(ox, title.targetPoints[ix], convergeT);
        mArr[ix + 1] = THREE.MathUtils.lerp(oy, title.targetPoints[ix + 1], convergeT);
        mArr[ix + 2] = THREE.MathUtils.lerp(oz, title.targetPoints[ix + 2], convergeT);
      }
      morphPosAttr.needsUpdate = true;

      // Solid metallic 3D letters lock into view
      const letterAlpha = smoothStep(4.7, 5.35, elapsed);
      title.frontMaterial.opacity = letterAlpha;
      title.edgeMaterial.opacity = letterAlpha;
      title.edgeMaterial.emissiveIntensity =
        0.95 + smoothStep(5.0, 5.2, elapsed) * 1.1 * Math.exp(-Math.max(0, elapsed - 5.15) * 2.2);
      title.group.scale.setScalar(
        THREE.MathUtils.lerp(0.88, 1.0, easeOutCubic(smoothStep(4.7, 5.65, elapsed))),
      );
      (title.glowSprite.material as THREE.SpriteMaterial).opacity =
        smoothStep(4.85, 5.7, elapsed) * 0.92;

      // Specular metallic reflection sweep across AERO NEXUS
      const sweepP = smoothStep(5.1, 6.6, elapsed);
      sweepLight.position.x = THREE.MathUtils.lerp(-12, 12, sweepP);
      sweepLight.intensity = sweepP > 0 && sweepP < 1 ? Math.sin(sweepP * Math.PI) * 6.5 : 0;

      // Powerful cinematic light burst right at title transformation (4.95s – 5.85s)
      const burstP = smoothStep(4.92, 5.78, elapsed);
      if (burstP > 0 && burstP < 1) {
        burstMat.opacity = Math.sin(burstP * Math.PI) * 0.95;
        const bs = THREE.MathUtils.lerp(4, 24, easeOutCubic(burstP));
        burstFlare.scale.set(bs * 1.55, bs * 0.72, 1);
      } else {
        burstMat.opacity = 0;
      }

      // ---- 6.0–8.0s: Blue Energy Waves & Digital Airport Network Backdrop ----
      network.group.visible = elapsed > 4.9;
      network.group.rotation.y = elapsed * 0.16;
      network.group.rotation.x = 0.25;
      network.group.scale.setScalar(
        THREE.MathUtils.lerp(0.75, 1.12, smoothStep(4.9, 8.0, elapsed)),
      );

      waveRings.forEach((ring, i) => {
        const start = i === 0 ? 5.95 : 6.75;
        const duration = i === 0 ? 1.55 : 2.1;
        const wp = smoothStep(start, start + duration, elapsed);
        const rMat = ring.material as THREE.MeshBasicMaterial;
        if (wp > 0 && wp < 1) {
          rMat.opacity = (1 - wp) * 0.58;
          const s = THREE.MathUtils.lerp(0.95, 4.6, easeOutCubic(wp));
          ring.scale.set(s * 1.35, s * 0.72, 1);
        } else {
          rMat.opacity = 0;
        }
      });

      // ---- Smooth Dynamic Camera Choreography (strictly 0–8s) ----
      const zFactor = camera.aspect < 1.45 ? 1.45 / Math.max(camera.aspect, 0.58) : 1;

      if (elapsed < 2.0) {
        const t = easeInOutCubic(elapsed / 2.0);
        camera.position.set(
          0,
          THREE.MathUtils.lerp(0.7, 2.3, t),
          THREE.MathUtils.lerp(22, 12.5, t),
        );
        _lookTarget.set(0, THREE.MathUtils.lerp(0.4, 2.1, t), -16);
      } else if (elapsed < 4.0) {
        const t = easeInOutCubic((elapsed - 2.0) / 2.0);
        camera.position.set(
          Math.sin(t * Math.PI) * 3.8,
          THREE.MathUtils.lerp(2.3, 3.6, t),
          THREE.MathUtils.lerp(12.5, 14.2, t),
        );
        _lookTarget.set(Math.sin(t * Math.PI) * 1.6, THREE.MathUtils.lerp(2.1, 3.2, t), -10);
      } else if (elapsed < 6.0) {
        const t = easeInOutCubic((elapsed - 4.0) / 2.0);
        camera.position.set(
          Math.sin(t * Math.PI) * -1.2,
          THREE.MathUtils.lerp(3.6, 1.72, t),
          THREE.MathUtils.lerp(14.2, 16.0 * zFactor, t),
        );
        _lookTarget.set(0, 1.6, 0);
      } else {
        // Final hero shot: subtle push-in holding AERO NEXUS prominently centered
        const zt = easeOutCubic((elapsed - 6.0) / 2.0);
        camera.position.set(
          0,
          1.62,
          THREE.MathUtils.lerp(16.0 * zFactor, 13.4 * zFactor, zt),
        );
        _lookTarget.set(0, 1.6, 0);
      }

      camera.lookAt(_lookTarget);
      renderer.render(scene, camera);
    };

    const tick = () => {
      if (!active) return;
      const rawElapsed = (performance.now() - startTimeRef.current) / 1000;
      renderFrame(rawElapsed);

      if (rawElapsed >= INTRO_DURATION) {
        // Hold crisp exact 8.0s final hero frame without exceeding 8 seconds
        frameId = window.setTimeout(tick, 180);
        return;
      }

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
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      allDisposables.forEach((d) => d.dispose());
      renderer.dispose();
      engine.stop();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-50 bg-[#000206] flex items-center justify-center overflow-hidden"
      role="region"
      aria-label="AERO NEXUS 3D Opening Introduction"
    >
      <div className="relative w-full h-full flex items-center justify-center">
        {!webglFallback ? (
          <div ref={canvasMountRef} className="w-full h-full" />
        ) : (
          <div className="flex items-center justify-center text-center px-6 bg-radial from-[#0a1f44] via-[#020816] to-[#000206] w-full h-full">
            <h1 className="font-display text-5xl sm:text-7xl md:text-8xl font-bold tracking-[0.22em] text-transparent bg-clip-text bg-gradient-to-b from-white via-sky-200 to-cyan-500 drop-shadow-[0_0_40px_rgba(56,189,248,0.65)]">
              AERO NEXUS
            </h1>
          </div>
        )}

        {/* Quiet presentation controls — zero extra text inside the 3D scene */}
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#040c1a]/80 border border-white/10">
          <button
            type="button"
            onClick={handleToggleMute}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            aria-label={muted || !audioActive ? 'Enable sound' : 'Mute sound'}
          >
            {muted || !audioActive ? (
              <>
                <VolumeX className="w-3.5 h-3.5 text-cyan-300" />
                <span>{audioActive ? 'Muted' : 'Sound'}</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
                <span>Sound On</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReplay}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            aria-label="Replay 8-second intro"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay</span>
          </button>

          <button
            type="button"
            onClick={handleFullscreen}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onComplete}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap shrink-0 ml-1"
          >
            <span>{introFinished ? 'Enter SkyNex' : 'Skip'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
