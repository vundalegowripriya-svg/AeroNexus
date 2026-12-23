import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Globe2, MapPin, Navigation, RotateCcw, Plane, ArrowRight } from 'lucide-react';
import type { DigitalTwinAirport, PilotLiveAircraft } from '../../types/aviation';
import {
  DIGITAL_TWIN_AIRPORTS,
  buildGreatCirclePoints,
  computeBearingDeg,
  estimateFlightDurationMin,
  formatDurationLabel,
  getDigitalTwinAirport,
  haversineDistanceKm,
  splitAntimeridianSegments,
} from '../../data/digitalTwinData';

export type MapMode = 'world' | 'india';

interface DigitalTwinMapProps {
  mode: MapMode;
  onModeChange: (mode: MapMode) => void;
  selectedAirportCode: string;
  onSelectAirport: (code: string) => void;
  routeFrom: string;
  routeTo: string;
  onRouteChange: (from: string, to: string) => void;
  onClearRoute: () => void;
  liveAircraft?: PilotLiveAircraft[];
  focusAirportCode?: string | null;
  focusNonce?: number;
}

// Simplified accurate landmass outlines so the Leaflet map always looks crisp
// even when external tile servers are unavailable in offline/sandboxed environments.
const FALLBACK_CONTINENTS: Array<Array<[number, number]>> = [
  // North America
  [
    [70, -162], [70, -135], [64, -95], [60, -64], [47, -53], [41, -70],
    [35, -75], [25, -80], [29, -90], [26, -97], [20, -96], [19, -87],
    [10, -83], [8, -77], [15, -92], [23, -106], [31, -114], [38, -123],
    [49, -125], [58, -137], [60, -152], [65, -166],
  ],
  // Greenland
  [
    [77, -69], [82, -45], [81, -19], [70, -22], [60, -44], [65, -54], [72, -57],
  ],
  // South America
  [
    [11, -74], [9, -62], [4, -51], [-2, -44], [-8, -35], [-16, -39],
    [-23, -43], [-34, -53], [-42, -64], [-55, -67], [-54, -73], [-42, -74],
    [-24, -71], [-12, -77], [-4, -81], [5, -77],
  ],
  // Europe
  [
    [36, -9], [43, -9], [48, -4], [51, 2], [54, 8], [58, 8], [64, 10],
    [70, 20], [70, 32], [65, 38], [58, 30], [50, 36], [46, 30], [42, 28],
    [38, 24], [40, 18], [45, 13], [40, 14], [43, 5], [38, 0], [36, -5],
  ],
  // UK
  [[50, -5], [55, -6], [58, -4], [57, -1], [52, 2], [50, 0]],
  // Africa
  [
    [35, -6], [37, 10], [32, 20], [31, 32], [22, 37], [12, 43], [11, 51],
    [0, 42], [-10, 40], [-20, 35], [-34, 26], [-34, 18], [-22, 14], [-8, 12],
    [4, 9], [5, -4], [10, -14], [18, -16], [28, -12],
  ],
  // Eurasia / Asia
  [
    [42, 28], [46, 40], [55, 42], [68, 52], [72, 82], [73, 120], [70, 165],
    [60, 163], [52, 141], [43, 132], [35, 129], [38, 122], [30, 122], [22, 114],
    [20, 106], [10, 109], [2, 103], [12, 99], [21, 92], [22, 88], [16, 81],
    [8, 77], [15, 73], [23, 69], [25, 62], [24, 56], [14, 48], [12, 44],
    [22, 39], [31, 34], [37, 36], [40, 26],
  ],
  // India crisp peninsula highlight
  [
    [35.2, 74.0], [34.4, 78.8], [32.3, 78.6], [30.2, 80.9], [28.2, 83.4],
    [27.4, 88.2], [26.8, 89.8], [28.0, 96.4], [24.2, 94.6], [22.0, 91.8],
    [22.4, 88.8], [21.5, 87.2], [19.5, 85.2], [17.7, 83.4], [16.1, 81.2],
    [13.1, 80.3], [10.4, 79.8], [8.1, 77.5], [9.9, 76.2], [12.9, 74.8],
    [15.4, 73.8], [18.9, 72.8], [21.0, 72.6], [22.5, 69.0], [24.0, 68.7],
    [26.5, 70.2], [29.8, 73.2], [32.8, 74.5],
  ],
  // Japan
  [[31, 130], [35, 136], [40, 141], [44, 145], [43, 141], [37, 137], [33, 132]],
  // Sri Lanka
  [[9.8, 80.0], [8.6, 81.2], [6.0, 80.6], [7.2, 79.8]],
  // Indonesia / SE Asia islands
  [[5, 95], [-6, 105], [-7, 107], [2, 99]],
  [[-6, 106], [-8, 115], [-9, 114], [-7, 107]],
  // Australia
  [
    [-12, 130], [-11, 136], [-12, 142], [-18, 146], [-26, 153], [-34, 151],
    [-38, 148], [-38, 141], [-33, 134], [-35, 118], [-28, 114], [-20, 118],
    [-15, 124],
  ],
  // New Zealand
  [[-35, 173], [-38, 178], [-46, 169], [-43, 167], [-39, 174]],
];

const INDIA_BOUNDS = L.latLngBounds([6.5, 66.5], [35.8, 97.5]);
const WORLD_BOUNDS = L.latLngBounds([-55, -165], [72, 175]);

export const DigitalTwinMap: React.FC<DigitalTwinMapProps> = ({
  mode,
  onModeChange,
  selectedAirportCode,
  onSelectAirport,
  routeFrom,
  routeTo,
  onRouteChange,
  onClearRoute,
  liveAircraft = [],
  focusAirportCode = null,
  focusNonce = 0,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const networkLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const activeRouteLayerRef = useRef<L.LayerGroup | null>(null);
  const liveAircraftLayerRef = useRef<L.LayerGroup | null>(null);
  const animRafRef = useRef<number | null>(null);
  const savedViewsRef = useRef<Record<MapMode, { center: L.LatLngExpression; zoom: number } | null>>({
    world: null,
    india: null,
  });
  const prevModeRef = useRef<MapMode>(mode);
  const prevRouteKeyRef = useRef<string>('');
  const [tilesAvailable, setTilesAvailable] = useState(true);

  const visibleAirports = useMemo<DigitalTwinAirport[]>(() => {
    if (mode === 'india') {
      return DIGITAL_TWIN_AIRPORTS.filter((a) => a.isIndia);
    }
    return DIGITAL_TWIN_AIRPORTS;
  }, [mode]);

  const fromAirport = routeFrom ? getDigitalTwinAirport(routeFrom) : undefined;
  const toAirport = routeTo ? getDigitalTwinAirport(routeTo) : undefined;

  const routeMetrics = useMemo(() => {
    if (!fromAirport || !toAirport || fromAirport.code === toAirport.code) return null;
    const distanceKm = haversineDistanceKm(fromAirport, toAirport);
    const durationMin = estimateFlightDurationMin(distanceKm);
    const isDomestic = fromAirport.isIndia && toAirport.isIndia;
    return {
      from: fromAirport,
      to: toAirport,
      distanceKm,
      durationMin,
      durationLabel: formatDurationLabel(durationMin),
      isDomestic,
    };
  }, [fromAirport, toAirport]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [22, 20],
      zoom: 2,
      minZoom: 2,
      maxZoom: 11,
      worldCopyJump: true,
      zoomControl: true,
      attributionControl: false,
    });

    // Stylized vector continents underneath tiles so map is always rich & legible
    const fallbackGroup = L.layerGroup().addTo(map);
    // Subtle graticule lines
    for (let lat = -60; lat <= 75; lat += 15) {
      L.polyline([[lat, -180], [lat, 180]], {
        color: '#0e223d',
        weight: lat === 0 ? 1.2 : 0.7,
        opacity: lat === 0 ? 0.65 : 0.4,
        interactive: false,
      }).addTo(fallbackGroup);
    }
    for (let lon = -180; lon <= 180; lon += 30) {
      L.polyline([[-70, lon], [80, lon]], {
        color: '#0e223d',
        weight: 0.7,
        opacity: 0.35,
        interactive: false,
      }).addTo(fallbackGroup);
    }

    FALLBACK_CONTINENTS.forEach((ring, idx) => {
      const isIndiaPoly = idx === 7;
      L.polygon(ring, {
        color: isIndiaPoly ? '#0284c7' : '#1e3a5f',
        weight: isIndiaPoly ? 1.6 : 1,
        fillColor: isIndiaPoly ? '#0c2747' : '#09182e',
        fillOpacity: isIndiaPoly ? 0.88 : 0.72,
        interactive: false,
      }).addTo(fallbackGroup);
    });

    // CartoDB Dark Matter tiles (silently stays transparent over vector map if blocked)
    let tileErrors = 0;
    const tiles = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      subdomains: 'abcd',
      maxZoom: 18,
      opacity: 0.55,
    });
    tiles.on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors >= 4) {
        setTilesAvailable(false);
      }
    });
    tiles.addTo(map);

    networkLayerRef.current = L.layerGroup().addTo(map);
    activeRouteLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    liveAircraftLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Save current map pan/zoom per mode so switching back or closing a panel preserves view
    const persistView = () => {
      const m = prevModeRef.current;
      savedViewsRef.current[m] = { center: map.getCenter(), zoom: map.getZoom() };
    };
    map.on('moveend zoomend', persistView);

    const applyBounds = (targetMode: MapMode, animate = false) => {
      if (targetMode === 'india') {
        map.fitBounds(INDIA_BOUNDS, { padding: [26, 26], animate });
      } else {
        map.setView([20, 12], 2, { animate });
      }
    };

    applyBounds(mode, false);
    const invalidateTimer = window.setTimeout(() => {
      map.invalidateSize();
      if (!savedViewsRef.current[mode]) {
        applyBounds(mode, false);
      }
    }, 120);

    const onResize = () => map.invalidateSize();
    window.addEventListener('resize', onResize);

    return () => {
      window.clearTimeout(invalidateTimer);
      window.removeEventListener('resize', onResize);
      map.off('moveend zoomend', persistView);
      if (animRafRef.current) cancelAnimationFrame(animRafRef.current);
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch cleanly between independent WORLD MAP and INDIA MAP views
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (prevModeRef.current === mode) return;

    // Save view of the mode we are leaving
    savedViewsRef.current[prevModeRef.current] = {
      center: map.getCenter(),
      zoom: map.getZoom(),
    };
    prevModeRef.current = mode;

    const restored = savedViewsRef.current[mode];
    if (restored) {
      map.flyTo(restored.center, restored.zoom, { duration: 0.65 });
    } else if (mode === 'india') {
      map.flyToBounds(INDIA_BOUNDS, { padding: [28, 28], duration: 0.7 });
    } else {
      map.flyTo([20, 12], 2, { duration: 0.7 });
    }
  }, [mode]);

  // Draw network route curves differentiating domestic vs international
  useEffect(() => {
    const group = networkLayerRef.current;
    if (!group) return;
    group.clearLayers();

    const drawnPairs = new Set<string>();
    const visibleSet = new Set(visibleAirports.map((a) => a.code));

    visibleAirports.forEach((origin) => {
      origin.connections.forEach((destCode) => {
        if (!visibleSet.has(destCode)) return;
        const pairKey = [origin.code, destCode].sort().join('-');
        if (drawnPairs.has(pairKey)) return;
        drawnPairs.add(pairKey);

        const dest = getDigitalTwinAirport(destCode);
        if (!dest) return;

        const isDomesticIndia = origin.isIndia && dest.isIndia;
        const isDomesticSameCountry = origin.country === dest.country;
        const isDomestic = isDomesticIndia || isDomesticSameCountry;

        // In world mode keep India-internal density light so intercontinental arcs shine
        if (mode === 'world' && isDomesticIndia && origin.code !== 'DEL' && dest.code !== 'DEL') {
          return;
        }

        const isConnectedToSelected =
          origin.code === selectedAirportCode || dest.code === selectedAirportCode;

        const points = buildGreatCirclePoints(origin, dest, mode === 'india' ? 28 : 40);
        const segments = splitAntimeridianSegments(points);
        segments.forEach((seg) => {
          L.polyline(seg, {
            color: isDomestic ? '#38bdf8' : '#818cf8',
            weight: isConnectedToSelected ? 2.1 : mode === 'india' ? 1.5 : 1.1,
            opacity: isConnectedToSelected ? 0.78 : mode === 'india' ? 0.48 : 0.28,
            dashArray: isDomestic ? '6 6' : undefined,
            className: 'route-arc-animated',
            interactive: false,
          }).addTo(group);
        });
      });
    });
  }, [visibleAirports, mode, selectedAirportCode]);

  // Draw clickable airport markers
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();

    visibleAirports.forEach((airport) => {
      const isSelected = airport.code === selectedAirportCode;
      const isFrom = airport.code === routeFrom;
      const isTo = airport.code === routeTo;
      const hasAlert = airport.operationalStatus === 'Weather Advisory';

      const dotColor = isFrom
        ? '#34d399'
        : isTo
        ? '#f59e0b'
        : isSelected
        ? '#38bdf8'
        : hasAlert
        ? '#fb923c'
        : airport.isIndia
        ? '#22d3ee'
        : '#60a5fa';

      const labelHtml =
        mode === 'india' || isSelected || isFrom || isTo
          ? `<div style="margin-left:8px;padding:1px 6px;border-radius:4px;background:rgba(4,12,26,0.88);border:1px solid ${isSelected || isFrom || isTo ? dotColor : 'rgba(56,189,248,0.28)'};color:#e2e8f0;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:600;white-space:nowrap;letter-spacing:0.03em;">${airport.code}${mode === 'india' ? ` · ${airport.city}` : ''}</div>`
          : `<div style="margin-left:6px;color:#94a3b8;font-family:'JetBrains Mono',monospace;font-size:9px;font-weight:600;text-shadow:0 1px 4px #000;white-space:nowrap;">${airport.code}</div>`;

      const icon = L.divIcon({
        className: 'skynex-airport-marker',
        html: `
          <div style="display:flex;align-items:center;cursor:pointer;transform:translate(-6px,-6px);">
            <div style="position:relative;width:12px;height:12px;display:flex;align-items:center;justify-content:center;">
              ${isSelected || isFrom || isTo ? `<span style="position:absolute;inset:-5px;border-radius:9999px;border:1.5px solid ${dotColor};opacity:0.75;"></span>` : ''}
              <span style="width:${isSelected || isFrom || isTo ? 10 : 8}px;height:${isSelected || isFrom || isTo ? 10 : 8}px;border-radius:9999px;background:${dotColor};box-shadow:0 0 12px ${dotColor};border:1.5px solid #041022;"></span>
            </div>
            ${labelHtml}
          </div>
        `,
        iconSize: [12, 12],
        iconAnchor: [6, 6],
      });

      const marker = L.marker([airport.lat, airport.lon], { icon });
      marker.on('click', () => {
        onSelectAirport(airport.code);
      });
      marker.bindTooltip(
        `<div style="font-family:'DM Sans',sans-serif;">
          <div style="font-weight:700;color:#fff;font-size:12px;">${airport.code} — ${airport.city}</div>
          <div style="color:#94a3b8;font-size:11px;">${airport.name}</div>
          <div style="color:#38bdf8;font-size:10px;margin-top:2px;">Click to open Airport Info Panel</div>
        </div>`,
        {
          direction: 'top',
          offset: [0, -10],
          opacity: 0.96,
        },
      );
      marker.addTo(group);
    });
  }, [visibleAirports, mode, selectedAirportCode, routeFrom, routeTo, onSelectAirport]);

  // Draw highlighted FROM -> TO route with animated moving aircraft icon
  useEffect(() => {
    const group = activeRouteLayerRef.current;
    const map = mapRef.current;
    if (animRafRef.current) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    if (!group || !map) return;
    group.clearLayers();

    if (!routeMetrics) return;

    const points = buildGreatCirclePoints(routeMetrics.from, routeMetrics.to, 90);
    const segments = splitAntimeridianSegments(points);

    // Outer glow curve + inner sharp electric-blue curve
    segments.forEach((seg) => {
      L.polyline(seg, {
        color: '#0ea5e9',
        weight: 8,
        opacity: 0.25,
        interactive: false,
      }).addTo(group);
      L.polyline(seg, {
        color: '#38bdf8',
        weight: 3,
        opacity: 0.98,
        className: 'route-arc-animated',
        interactive: false,
      }).addTo(group);
    });

    // Moving aircraft marker along great circle
    const planeIcon = (bearing: number) =>
      L.divIcon({
        className: 'skynex-moving-plane',
        html: `<div style="width:26px;height:26px;display:flex;align-items:center;justify-content:center;transform:rotate(${bearing - 90}deg);filter:drop-shadow(0 0 8px #38bdf8);">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.2">
            <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" transform="rotate(90 12 12)"/>
          </svg>
        </div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

    const initialBearing = computeBearingDeg(points[0], points[1]);
    const planeMarker = L.marker(points[0], {
      icon: planeIcon(initialBearing),
      zIndexOffset: 1000,
      interactive: false,
    }).addTo(group);

    const routeKey = `${routeMetrics.from.code}-${routeMetrics.to.code}`;
    // Only auto-fly to the route bounds when the user selects a new route corridor
    if (prevRouteKeyRef.current !== routeKey) {
      prevRouteKeyRef.current = routeKey;
      try {
        const routeBounds = L.latLngBounds([
          [routeMetrics.from.lat, routeMetrics.from.lon],
          [routeMetrics.to.lat, routeMetrics.to.lon],
        ]);
        map.flyToBounds(routeBounds, { padding: [70, 70], maxZoom: 6, duration: 0.7 });
      } catch {
        // Ignore if map unmounted
      }
    }

    const startTime = performance.now();
    const cycleMs = 6500;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const midIdx = Math.floor(points.length / 2);
      const midBearing = computeBearingDeg(points[midIdx - 1], points[midIdx]);
      planeMarker.setLatLng(points[midIdx]);
      planeMarker.setIcon(planeIcon(midBearing));
      return;
    }

    let lastDraw = 0;
    const tick = (now: number) => {
      if (now - lastDraw >= 33) {
        lastDraw = now;
        const progress = ((now - startTime) % cycleMs) / cycleMs;
        const exactIdx = progress * (points.length - 1);
        const idx = Math.min(points.length - 2, Math.floor(exactIdx));
        const frac = exactIdx - idx;
        const p1 = points[idx];
        const p2 = points[idx + 1];
        if (Math.abs(p2[1] - p1[1]) <= 180) {
          const lat = p1[0] + (p2[0] - p1[0]) * frac;
          const lon = p1[1] + (p2[1] - p1[1]) * frac;
          const bearing = computeBearingDeg(p1, p2);
          planeMarker.setLatLng([lat, lon]);
          const el = planeMarker.getElement();
          const rotor = el?.firstElementChild as HTMLElement | null;
          if (rotor) {
            rotor.style.transform = `rotate(${bearing - 90}deg)`;
          }
        }
      }
      animRafRef.current = requestAnimationFrame(tick);
    };

    animRafRef.current = requestAnimationFrame(tick);

    return () => {
      if (animRafRef.current) {
        cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }
    };
  }, [routeMetrics]);

  // Render live ADS-B aircraft markers returned by OpenSky Network via AeroNexus Pilot
  useEffect(() => {
    const layer = liveAircraftLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!liveAircraft || liveAircraft.length === 0) return;

    liveAircraft.forEach((ac) => {
      const heading = ac.headingDeg ?? 0;
      const icon = L.divIcon({
        className: 'aeronexus-live-adsb-marker',
        html: `<div style="width:24px;height:24px;display:flex;align-items:center;justify-content:center;transform:rotate(${heading - 90}deg);filter:drop-shadow(0 0 8px #34d399);">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="#6ee7b7" stroke="#064e3b" stroke-width="1.2">
            <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" transform="rotate(90 12 12)"/>
          </svg>
        </div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const marker = L.marker([ac.lat, ac.lon], { icon, zIndexOffset: 950 }).addTo(layer);
      const safeCallsign = ac.callsign.replace(/[<>&"']/g, '');
      const safeCountry = ac.originCountry.replace(/[<>&"']/g, '');
      marker.bindPopup(
        `<div style="font-family:var(--font-sans);font-size:12px;color:#0f172a;min-width:150px;">
          <div style="font-weight:700;font-family:var(--font-mono);color:#0369a1;">${safeCallsign}</div>
          <div style="font-size:11px;color:#475569;">${safeCountry}</div>
          <div style="margin-top:4px;font-size:11px;line-height:1.4;">
            Alt: <strong>${ac.altitudeM !== null ? `${ac.altitudeM} m` : 'Ground'}</strong><br/>
            Speed: <strong>${ac.velocityKmh !== null ? `${ac.velocityKmh} km/h` : '—'}</strong><br/>
            Heading: <strong>${ac.headingDeg !== null ? `${ac.headingDeg}°` : '—'}</strong>
          </div>
          <div style="margin-top:3px;font-size:10px;color:#059669;font-weight:600;">LIVE · OpenSky ADS-B</div>
        </div>`,
      );
    });
  }, [liveAircraft]);

  // Smoothly focus/zoom onto a requested airport region when triggered by AeroNexus Pilot
  useEffect(() => {
    if (!focusAirportCode || focusNonce === 0) return;
    const map = mapRef.current;
    const target = getDigitalTwinAirport(focusAirportCode);
    if (!map || !target) return;
    try {
      map.flyTo([target.lat, target.lon], 7, { duration: 0.75 });
    } catch {
      // Ignore if map unmounted
    }
  }, [focusAirportCode, focusNonce]);

  return (
    <div className="space-y-4">
      {/* Top Map Controls Row */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-[#081529] border border-slate-800/90 rounded-xl p-3.5">
        {/* World / India Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onModeChange('world')}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-bold tracking-wide rounded-lg transition-all whitespace-nowrap shrink-0 border ${
              mode === 'world'
                ? 'bg-cyan-500/25 text-white border-cyan-300/75 shadow-[0_0_20px_rgba(56,189,248,0.28)]'
                : 'bg-slate-900/75 text-slate-300 hover:text-white border-slate-700/80 hover:border-cyan-500/40'
            }`}
          >
            <span aria-hidden="true">🌎</span>
            WORLD MAP
          </button>
          <button
            type="button"
            onClick={() => onModeChange('india')}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-bold tracking-wide rounded-lg transition-all whitespace-nowrap shrink-0 border ${
              mode === 'india'
                ? 'bg-cyan-500/25 text-white border-cyan-300/75 shadow-[0_0_20px_rgba(56,189,248,0.28)]'
                : 'bg-slate-900/75 text-slate-300 hover:text-white border-slate-700/80 hover:border-cyan-500/40'
            }`}
          >
            <span aria-hidden="true">🇮🇳</span>
            INDIA MAP
          </button>
          <button
            type="button"
            onClick={() => {
              const map = mapRef.current;
              if (!map) return;
              savedViewsRef.current[mode] = null;
              if (mode === 'india') {
                map.flyToBounds(INDIA_BOUNDS, { padding: [28, 28], duration: 0.6 });
              } else {
                map.flyTo([20, 12], 2, { duration: 0.6 });
              }
            }}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-900/70 hover:bg-slate-800 border border-slate-700/70 rounded-lg transition-colors whitespace-nowrap shrink-0"
            title="Reset map zoom and center"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
            Reset View
          </button>
        </div>

        {/* Route FROM -> TO Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <span>FROM</span>
            <select
              value={routeFrom}
              onChange={(e) => onRouteChange(e.target.value, routeTo)}
              aria-label="Origin Airport"
              className="bg-[#050d1b] border border-slate-700 text-slate-100 text-xs rounded-lg px-2.5 py-1.5 font-mono focus:outline-none focus:border-cyan-400"
            >
              <option value="">Select</option>
              {DIGITAL_TWIN_AIRPORTS.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code} · {a.city}
                </option>
              ))}
            </select>
          </label>

          <ArrowRight className="w-3.5 h-3.5 text-cyan-400 hidden sm:block" />

          <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <span>TO</span>
            <select
              value={routeTo}
              onChange={(e) => onRouteChange(routeFrom, e.target.value)}
              aria-label="Destination Airport"
              className="bg-[#050d1b] border border-slate-700 text-slate-100 text-xs rounded-lg px-2.5 py-1.5 font-mono focus:outline-none focus:border-cyan-400"
            >
              <option value="">Select</option>
              {DIGITAL_TWIN_AIRPORTS.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code} · {a.city}
                </option>
              ))}
            </select>
          </label>

          {(routeFrom || routeTo) && (
            <button
              type="button"
              onClick={onClearRoute}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              CLEAR ROUTE
            </button>
          )}
        </div>
      </div>

      {/* Interactive Leaflet Map Canvas */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-700/80 bg-[#040914] shadow-2xl">
        <div ref={containerRef} className="w-full h-[460px] sm:h-[520px] z-0" />

        {/* Legend Overlay */}
        <div className="pointer-events-none absolute top-3.5 right-3.5 z-[400] bg-[#040b18]/90 border border-slate-700/80 rounded-lg px-3 py-2 text-[11px] space-y-1.5">
          <div className="flex items-center gap-2 text-slate-200">
            <span className="w-5 border-t-2 border-dashed border-sky-400" />
            <span>Domestic Route</span>
          </div>
          <div className="flex items-center gap-2 text-slate-200">
            <span className="w-5 border-t-2 border-indigo-400" />
            <span>International Route</span>
          </div>
          <div className="flex items-center gap-2 text-slate-400">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-400 inline-block" />
            <span>Weather Advisory</span>
          </div>
          {liveAircraft.length > 0 && (
            <div className="flex items-center gap-2 text-emerald-300">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
              <span>Live ADS-B ({liveAircraft.length})</span>
            </div>
          )}
          {!tilesAvailable && (
            <div className="pt-1 border-t border-slate-800 text-[10px] text-cyan-300">
              Vector Aviation Base Layer Active
            </div>
          )}
        </div>

        {/* Active Route Telemetry Card */}
        {routeMetrics && (
          <div className="absolute bottom-3.5 left-3.5 right-3.5 sm:right-auto sm:w-[400px] z-[400] bg-[#061124]/95 border border-cyan-400/45 rounded-xl p-4 shadow-[0_12px_40px_rgba(0,0,0,0.65)]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <Plane className="w-4 h-4 text-cyan-300" />
                <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  {routeMetrics.isDomestic ? 'Domestic Flight Corridor' : 'International Flight Corridor'}
                </span>
              </div>
              <Navigation className="w-3.5 h-3.5 text-sky-400" />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-mono text-xl font-bold text-white tabular-nums">
                  {routeMetrics.from.code}
                </div>
                <div className="text-xs text-slate-400 truncate max-w-[130px]">
                  {routeMetrics.from.city}
                </div>
              </div>
              <div className="flex-1 flex flex-col items-center">
                <span className="text-[11px] font-mono text-cyan-300 tabular-nums">
                  {routeMetrics.distanceKm.toLocaleString()} km
                </span>
                <div className="w-full h-px bg-gradient-to-r from-emerald-400 via-cyan-400 to-amber-400 my-1" />
                <span className="text-[11px] font-mono text-slate-300 tabular-nums">
                  Est. {routeMetrics.durationLabel}
                </span>
              </div>
              <div className="text-right">
                <div className="font-mono text-xl font-bold text-white tabular-nums">
                  {routeMetrics.to.code}
                </div>
                <div className="text-xs text-slate-400 truncate max-w-[130px]">
                  {routeMetrics.to.city}
                </div>
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
              <span>Departure: {routeMetrics.from.operationalStatus}</span>
              <span>Arrival: {routeMetrics.to.operationalStatus}</span>
            </div>
          </div>
        )}
      </div>

      {/* Quick India Airport Pills Strip */}
      {mode === 'india' && (
        <div className="flex flex-wrap gap-2">
          {visibleAirports.map((a) => {
            const active = a.code === selectedAirportCode;
            return (
              <button
                key={a.code}
                type="button"
                onClick={() => onSelectAirport(a.code)}
                className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors font-medium whitespace-nowrap ${
                  active
                    ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-100'
                    : 'bg-[#081529] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                <span className="font-mono text-cyan-300 mr-1.5">{a.code}</span>
                {a.city}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
