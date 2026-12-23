import React, { useState } from 'react';
import type { PilotExpression } from '../../utils/pilotQueryParser';
import pilotNeutral from '../../assets/images/anime_pilot_neutral_1798033327930.jpg';
import pilotTalking from '../../assets/images/anime_pilot_talking_1798033327854.jpg';
import pilotThinking from '../../assets/images/anime_pilot_thinking_1798033328832.jpg';
import pilotHappy from '../../assets/images/anime_pilot_happy_1798033326038.jpg';
import pilotSurprised from '../../assets/images/anime_pilot_surprised_1798033329760.jpg';
import pilotWarning from '../../assets/images/anime_pilot_warning_1798033330061.jpg';

const PILOT_PORTRAITS: Record<PilotExpression, string> = {
  neutral: pilotNeutral,
  talking: pilotTalking,
  thinking: pilotThinking,
  happy: pilotHappy,
  surprised: pilotSurprised,
  warning: pilotWarning,
};

const AURA_STYLES: Record<PilotExpression, { ring: string; glow: string; border: string }> = {
  neutral: {
    ring: 'bg-cyan-400/30',
    glow: 'shadow-[0_0_24px_rgba(34,211,238,0.42)]',
    border: 'border-cyan-300/70',
  },
  talking: {
    ring: 'bg-sky-400/40',
    glow: 'shadow-[0_0_28px_rgba(56,189,248,0.55)]',
    border: 'border-sky-300/85',
  },
  thinking: {
    ring: 'bg-indigo-400/35',
    glow: 'shadow-[0_0_24px_rgba(129,140,248,0.45)]',
    border: 'border-indigo-300/75',
  },
  happy: {
    ring: 'bg-emerald-400/35',
    glow: 'shadow-[0_0_26px_rgba(52,211,153,0.48)]',
    border: 'border-emerald-300/80',
  },
  surprised: {
    ring: 'bg-sky-400/35',
    glow: 'shadow-[0_0_26px_rgba(56,189,248,0.48)]',
    border: 'border-sky-300/80',
  },
  warning: {
    ring: 'bg-amber-400/40',
    glow: 'shadow-[0_0_26px_rgba(251,191,36,0.5)]',
    border: 'border-amber-300/85',
  },
};

interface AnimePilotAvatarProps {
  expression: PilotExpression;
  size?: 'sm' | 'md' | 'launcher';
  isSpeaking?: boolean;
  isThinking?: boolean;
  showWaveBadge?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'launcher', string> = {
  sm: 'w-11 h-11',
  md: 'w-14 h-14',
  launcher: 'w-[74px] h-[74px] sm:w-[82px] sm:h-[82px]',
};

export const AnimePilotAvatar: React.FC<AnimePilotAvatarProps> = ({
  expression,
  size = 'launcher',
  isSpeaking = false,
  isThinking = false,
  showWaveBadge = false,
  className = '',
}) => {
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const activeExpression: PilotExpression = isSpeaking
    ? 'talking'
    : isThinking
    ? 'thinking'
    : expression;
  const aura = AURA_STYLES[activeExpression];
  const activeSrc = PILOT_PORTRAITS[activeExpression];

  const handleImgError = (src: string) => {
    setFailedSrcs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${SIZE_CLASSES[size]} ${
        size === 'launcher' ? 'animate-pilot-float' : ''
      } ${className}`}
    >
      {/* Subtle breathing aura halo */}
      <span
        aria-hidden="true"
        className={`absolute -inset-1.5 rounded-full blur-md pointer-events-none animate-pilot-aura ${aura.ring}`}
      />

      {/* Expanding talking voice rings */}
      {isSpeaking && (
        <>
          <span
            aria-hidden="true"
            className="absolute -inset-1 rounded-full border-2 border-cyan-300/70 pointer-events-none animate-pilot-talk-ring"
          />
          <span
            aria-hidden="true"
            className="absolute -inset-1 rounded-full border border-sky-300/50 pointer-events-none animate-pilot-talk-ring [animation-delay:0.55s]"
          />
        </>
      )}

      {/* Main animated portrait frame */}
      <div
        className={`relative w-full h-full rounded-full overflow-hidden border-2 bg-[#071326] transition-all duration-300 ${
          aura.border
        } ${aura.glow} ${activeExpression === 'thinking' || size === 'launcher' ? 'animate-pilot-sway' : ''}`}
      >
        {(Object.keys(PILOT_PORTRAITS) as PilotExpression[]).map((exprKey) => {
          const src = PILOT_PORTRAITS[exprKey];
          const isActive = exprKey === activeExpression;
          if (failedSrcs[src]) return null;
          return (
            <img
              key={exprKey}
              src={src}
              alt={isActive ? `AeroNexus Pilot (${exprKey})` : ''}
              aria-hidden={!isActive}
              referrerPolicy="no-referrer"
              onError={() => handleImgError(src)}
              className={`absolute inset-0 w-full h-full object-cover object-[50%_18%] transition-opacity duration-300 ease-out ${
                isActive ? 'opacity-100 scale-[1.06]' : 'opacity-0 scale-100 pointer-events-none'
              }`}
            />
          );
        })}

        {/* Graceful SVG fallback if image assets fail */}
        {failedSrcs[activeSrc] && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#091830] text-cyan-200">
            <svg viewBox="0 0 64 64" className="w-3/4 h-3/4" aria-hidden="true">
              <circle cx="32" cy="34" r="16" fill="#fde6d2" />
              <path d="M16 26 Q32 8 48 26 L46 31 Q32 19 18 31 Z" fill="#0f2544" />
              <rect x="26" y="15" width="12" height="5" rx="2" fill="#38bdf8" />
              <circle cx="26" cy="34" r="2.6" fill="#0ea5e9" />
              <circle cx="38" cy="34" r="2.6" fill="#0ea5e9" />
              <path d="M27 42 Q32 46 37 42" stroke="#c2410c" strokeWidth="2" fill="none" strokeLinecap="round" />
            </svg>
          </div>
        )}

        {/* Subtle natural eye-blink shimmer overlay */}
        {activeExpression !== 'talking' && activeExpression !== 'surprised' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-[28%] right-[28%] top-[43%] h-[6%] rounded-full bg-gradient-to-b from-[#0a192f]/25 via-[#d9b8a2]/35 to-[#0a192f]/20 animate-pilot-blink"
          />
        )}

        {/* Glossy cockpit glass rim */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/20 bg-gradient-to-t from-[#060d1a]/35 via-transparent to-white/10"
        />
      </div>

      {/* Cute waving hand micro-badge on launcher */}
      {showWaveBadge && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#081529] border border-cyan-300/60 shadow-lg flex items-center justify-center text-[13px] animate-pilot-wave"
        >
          👋
        </span>
      )}

      {/* Thinking dots indicator */}
      {isThinking && (
        <span
          aria-hidden="true"
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#081529] border border-indigo-400/60 shadow"
        >
          <span className="w-1 h-1 rounded-full bg-cyan-300 animate-bounce [animation-delay:-0.2s]" />
          <span className="w-1 h-1 rounded-full bg-cyan-300 animate-bounce [animation-delay:-0.1s]" />
          <span className="w-1 h-1 rounded-full bg-cyan-300 animate-bounce" />
        </span>
      )}
    </div>
  );
};
