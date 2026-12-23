import React, { useState } from 'react';
import { ArrowRight, Plane } from 'lucide-react';
import runwaySkyBg from '../assets/images/aeronexus_home_runway_sky_1798035492623.jpg';

interface AeroNexusHomeProps {
  onEnter: () => void;
}

export const AeroNexusHome: React.FC<AeroNexusHomeProps> = ({ onEnter }) => {
  const [exiting, setExiting] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);

  const handleEnterClick = () => {
    if (exiting) return;
    setExiting(true);
    // Short smooth transition — opens dashboard immediately without any reload or loading screen
    window.setTimeout(() => {
      onEnter();
    }, 220);
  };

  return (
    <div
      data-testid="aeronexus-home"
      className={`relative min-h-screen w-full overflow-hidden bg-[#040B18] text-slate-100 flex flex-col justify-between transition-all duration-200 ease-out ${
        exiting ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Background: Deep Navy Twilight Sky & Perspective Runway Lights */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {/* Instant CSS sky fallback always visible beneath the image */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_50%_62%,rgba(14,116,194,0.34),transparent_68%),linear-gradient(180deg,#030814_0%,#061329_42%,#0A2142_66%,#040A16_100%)]" />

        {!bgFailed && (
          <img
            src={runwaySkyBg}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
          />
        )}

        {/* Measured navy atmospheric scrim ensuring crisp AA+ contrast over horizon and runway */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(3,8,20,0.72)_0%,rgba(4,12,28,0.45)_38%,rgba(4,12,28,0.58)_68%,rgba(3,8,20,0.88)_100%)]" />

        {/* Subtle CSS drifting cloud veils */}
        <div className="animate-home-cloud-a absolute top-[18%] -left-[12%] w-[72vw] h-[34vh] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.14),rgba(14,116,194,0.06)_48%,transparent_72%)] blur-2xl" />
        <div className="animate-home-cloud-b absolute top-[32%] -right-[10%] w-[64vw] h-[28vh] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(96,165,250,0.13),rgba(3,105,161,0.05)_50%,transparent_72%)] blur-2xl" />

        {/* Soft electric-blue horizon glow */}
        <div className="animate-home-horizon absolute left-1/2 -translate-x-1/2 bottom-[34%] w-[92vw] max-w-[1280px] h-[160px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(34,211,238,0.22),rgba(59,130,246,0.08)_45%,transparent_75%)] blur-2xl" />

        {/* CSS runway edge lights fallback if photo fails to load */}
        {bgFailed && (
          <div className="absolute inset-x-0 bottom-0 h-[44%] flex justify-center items-end overflow-hidden">
            <div className="w-[1px] h-full bg-gradient-to-t from-cyan-300 via-cyan-400/70 to-transparent shadow-[0_0_18px_rgba(34,211,238,0.9)]" />
          </div>
        )}
      </div>

      {/* Quiet Top Bar (Brand + Skip to Dashboard) */}
      <header className="relative z-20 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 h-20 flex items-center justify-between gap-6">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
            <Plane className="w-4 h-4 -rotate-45" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
            AeroNexus
          </span>
        </div>

        <button
          type="button"
          onClick={handleEnterClick}
          data-testid="skip-to-dashboard"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-300 hover:text-cyan-200 transition-colors duration-150 whitespace-nowrap shrink-0 py-2 px-3 rounded-lg hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >
          <span>Skip to Dashboard</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </header>

      {/* Main Centered Hero Stage */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 sm:px-8 pb-10 sm:pb-14 text-center">
        {/* Lightweight Gliding Passenger Aircraft Layer (Pure SVG + GPU CSS Animation) */}
        <div
          className="pointer-events-none relative w-full max-w-[980px] h-28 sm:h-36 md:h-40 flex items-center justify-center mb-1 sm:mb-3 overflow-visible"
          aria-hidden="true"
        >
          <div className="animate-home-aircraft w-[240px] sm:w-[330px] md:w-[400px] drop-shadow-[0_14px_26px_rgba(3,8,20,0.65)]">
            <svg
              viewBox="0 0 420 120"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-full h-auto overflow-visible"
            >
              <defs>
                <linearGradient id="anFuselage" x1="60" y1="42" x2="380" y2="74" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#94a3b8" />
                  <stop offset="32%" stopColor="#e2e8f0" />
                  <stop offset="72%" stopColor="#f8fafc" />
                  <stop offset="100%" stopColor="#cbd5e1" />
                </linearGradient>
                <linearGradient id="anBelly" x1="120" y1="62" x2="360" y2="78" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#0f294a" />
                  <stop offset="55%" stopColor="#1e3a5f" />
                  <stop offset="100%" stopColor="#334155" />
                </linearGradient>
                <linearGradient id="anWing" x1="160" y1="54" x2="290" y2="92" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#cbd5e1" />
                  <stop offset="60%" stopColor="#64748b" />
                  <stop offset="100%" stopColor="#1e293b" />
                </linearGradient>
                <linearGradient id="anTail" x1="78" y1="16" x2="128" y2="56" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="48%" stopColor="#0284c7" />
                  <stop offset="100%" stopColor="#0f294a" />
                </linearGradient>
                <linearGradient id="anContrail" x1="0" y1="64" x2="210" y2="64" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="rgba(56,189,248,0)" />
                  <stop offset="65%" stopColor="rgba(56,189,248,0.22)" />
                  <stop offset="100%" stopColor="rgba(186,230,253,0.72)" />
                </linearGradient>
                <radialGradient id="anEnginePlume" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(186,230,253,0.95)" />
                  <stop offset="45%" stopColor="rgba(34,211,238,0.45)" />
                  <stop offset="100%" stopColor="rgba(34,211,238,0)" />
                </radialGradient>
                <linearGradient id="anBeam" x1="388" y1="64" x2="452" y2="64" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="rgba(224,242,254,0.28)" />
                  <stop offset="55%" stopColor="rgba(186,230,253,0.1)" />
                  <stop offset="100%" stopColor="rgba(186,230,253,0)" />
                </linearGradient>
              </defs>

              {/* Soft jet contrail streaks */}
              <path
                d="M-36 74 L212 69"
                stroke="url(#anContrail)"
                strokeWidth="3.2"
                strokeLinecap="round"
                className="animate-home-engine-glow"
              />
              <path
                d="M-12 63 L242 64"
                stroke="url(#anContrail)"
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity="0.55"
              />

              {/* Far horizontal stabilizer */}
              <path d="M98 55 L70 43 L92 43 L118 53 Z" fill="#475569" opacity="0.88" />

              {/* Swept tail fin with AeroNexus electric-blue livery */}
              <path d="M84 55 L64 17 Q68 13 78 17 L126 52 Z" fill="url(#anTail)" />
              <path d="M74 22 L106 49 L97 50 L69 24 Z" fill="#e0f2fe" opacity="0.32" />

              {/* Far wing hint */}
              <path d="M214 54 L178 36 L194 35 L248 53 Z" fill="#334155" opacity="0.82" />

              {/* Sleek widebody fuselage */}
              <path
                d="M84 57 C112 49 170 45 268 46 C318 46.5 362 50 384 58 C394 61.5 397 66 385 69 C362 74 300 76 232 76 C158 76 112 71 84 64 L73 60 Z"
                fill="url(#anFuselage)"
              />
              {/* Dark navy underside reflection */}
              <path
                d="M90 63 C128 70 184 74 252 74 C314 74 360 71 384 66 C390 65 392 66.5 385 69 C362 74 300 76 232 76 C158 76 112 71 84 64 Z"
                fill="url(#anBelly)"
                opacity="0.82"
              />

              {/* Subtle cyan cheatline stripe */}
              <path
                d="M108 61 Q238 61 360 60"
                stroke="#38bdf8"
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity="0.8"
              />

              {/* Cockpit windshield */}
              <path
                d="M354 53 C364 53.5 372 56 376 59 L358 59 C354 59 352 56.5 354 53 Z"
                fill="#0b1f3b"
                stroke="#7dd3fc"
                strokeWidth="0.6"
                opacity="0.95"
              />

              {/* Cabin passenger window dots */}
              <g fill="#bae6fd" opacity="0.72">
                {Array.from({ length: 18 }).map((_, i) => (
                  <rect key={i} x={156 + i * 10} y={54.5} width="4" height="2.4" rx="1" />
                ))}
              </g>

              {/* Foreground swept main wing */}
              <path
                d="M208 62 L274 63 L188 94 L164 93 L194 69 Z"
                fill="url(#anWing)"
              />
              {/* Winglet */}
              <path d="M164 93 L156 84 L164 84 L173 92 Z" fill="#22d3ee" opacity="0.85" />

              {/* Foreground turbofan engine nacelle + subtle cyan glow */}
              <ellipse cx="222" cy="75" rx="15" ry="6.2" fill="#0f294a" />
              <path
                d="M210 70.5 H235 C239 70.5 241 72.5 241 75 C241 77.5 239 79.5 235 79.5 H210 Z"
                fill="#cbd5e1"
              />
              <ellipse cx="238" cy="75" rx="3.4" ry="4.4" fill="#0f172a" />
              <ellipse
                cx="202"
                cy="75"
                rx="18"
                ry="6"
                fill="url(#anEnginePlume)"
                className="animate-home-engine-glow"
              />

              {/* Nose landing/approach beam glow */}
              <path
                d="M388 64 L452 79 L452 49 Z"
                fill="url(#anBeam)"
              />

              {/* Wingtip navigation light (cyan/green port/starboard accent) */}
              <circle cx="158" cy="84" r="3" fill="#22d3ee" opacity="0.95" />
              <circle cx="158" cy="84" r="6.5" fill="rgba(34,211,238,0.35)" className="animate-home-strobe" />

              {/* Tail strobe beacon */}
              <circle cx="67" cy="16" r="2.8" fill="#ffffff" className="animate-home-strobe" />
              <circle cx="67" cy="16" r="7" fill="rgba(224,242,254,0.45)" className="animate-home-strobe" />

              {/* Belly anti-collision red beacon */}
              <circle cx="242" cy="76.5" r="2.3" fill="#fb7185" className="animate-home-strobe [animation-delay:0.8s]" />
            </svg>
          </div>
        </div>

        {/* Brand Title, Subtitle & Tagline */}
        <div className="animate-home-reveal max-w-4xl mx-auto space-y-4">
          <h1 className="font-display font-bold tracking-[0.14em] text-white leading-[1.06] text-[clamp(2.75rem,7vw,5.25rem)] drop-shadow-[0_4px_28px_rgba(14,165,233,0.35)]">
            AERONEXUS
          </h1>

          <p className="font-display text-xs sm:text-sm md:text-base font-semibold tracking-[0.22em] text-cyan-300 text-balance max-w-2xl mx-auto leading-relaxed">
            INTELLIGENT AIRPORT DISRUPTION MANAGEMENT &amp; RECOVERY
          </p>

          <p className="text-base sm:text-lg text-slate-200/90 font-normal tracking-wide max-w-xl mx-auto">
            &ldquo;Connecting Flights. Predicting Disruptions. Powering Recovery.&rdquo;
          </p>
        </div>

        {/* Single Dominant Glowing Primary CTA */}
        <div className="animate-home-reveal mt-9 sm:mt-11 flex flex-col items-center gap-4 [animation-delay:80ms]">
          <button
            type="button"
            onClick={handleEnterClick}
            data-testid="enter-aeronexus-btn"
            className="group relative inline-flex items-center justify-center gap-3 min-h-[56px] px-9 sm:px-11 py-3.5 rounded-xl font-display text-sm sm:text-base font-bold tracking-[0.1em] text-slate-950 bg-gradient-to-r from-cyan-300 via-sky-300 to-cyan-400 hover:from-cyan-200 hover:via-sky-200 hover:to-cyan-300 shadow-[0_0_32px_rgba(34,211,238,0.48),0_12px_32px_rgba(2,132,199,0.35)] hover:shadow-[0_0_46px_rgba(56,189,248,0.72),0_16px_38px_rgba(2,132,199,0.45)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer whitespace-nowrap"
          >
            <span aria-hidden="true" className="text-base transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              ✈
            </span>
            <span>ENTER AERONEXUS</span>
          </button>
        </div>
      </main>

      {/* Quiet Unboxed Footer Metadata */}
      <footer className="relative z-10 w-full max-w-[1440px] mx-auto px-5 sm:px-8 pb-6 pt-2 flex flex-row flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-slate-400/90 text-center">
        <span>Global Air Traffic Map</span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span>Disruption Recovery</span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span>Live Weather Telemetry</span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span>AeroNexus Pilot</span>
      </footer>
    </div>
  );
};
