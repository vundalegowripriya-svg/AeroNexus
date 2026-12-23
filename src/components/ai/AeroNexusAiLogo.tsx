import React from 'react';

interface AeroNexusAiLogoProps {
  className?: string;
  size?: number;
  animated?: boolean;
}

/**
 * Abstract geometric AeroNexus AI emblem (orbital vectors + faceted diamond core).
 * Deliberately non-human, clean, modern AI identity.
 */
export const AeroNexusAiLogo: React.FC<AeroNexusAiLogoProps> = ({
  className = '',
  size = 28,
  animated = false,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="anAiCoreGrad" x1="12" y1="8" x2="36" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
        <linearGradient id="anAiRingGrad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.95" />
          <stop offset="50%" stopColor="#3B82F6" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.9" />
        </linearGradient>
      </defs>

      {/* Subtle outer tilted orbital rings */}
      <ellipse
        cx="24"
        cy="24"
        rx="19"
        ry="9"
        transform="rotate(-32 24 24)"
        stroke="url(#anAiRingGrad)"
        strokeWidth="1.6"
        className={animated ? 'origin-center animate-spin [animation-duration:18s]' : undefined}
      />
      <ellipse
        cx="24"
        cy="24"
        rx="19"
        ry="9"
        transform="rotate(32 24 24)"
        stroke="url(#anAiRingGrad)"
        strokeWidth="1.4"
        strokeOpacity="0.7"
      />

      {/* Faceted geometric diamond neural core */}
      <path
        d="M24 9L34 24L24 39L14 24L24 9Z"
        fill="url(#anAiCoreGrad)"
        fillOpacity="0.18"
        stroke="url(#anAiCoreGrad)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M24 14L29.5 24L24 34L18.5 24L24 14Z"
        fill="url(#anAiCoreGrad)"
      />
      {/* Crisp central spark */}
      <circle cx="24" cy="24" r="2.2" fill="#F8FAFC" />

      {/* Telemetry node accents */}
      <circle cx="38.5" cy="14.5" r="2" fill="#38BDF8" />
      <circle cx="9.5" cy="33.5" r="1.8" fill="#22D3EE" />
    </svg>
  );
};
