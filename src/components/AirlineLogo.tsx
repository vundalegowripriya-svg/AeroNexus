import React from 'react';
import { getAirlineById } from '../data/aviationData';

interface AirlineLogoProps {
  airlineId: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-7 h-7 text-[10px]',
  md: 'w-9 h-9 text-xs',
  lg: 'w-12 h-12 text-sm',
};

export const AirlineLogo: React.FC<AirlineLogoProps> = ({
  airlineId,
  size = 'md',
  className = '',
}) => {
  const airline = getAirlineById(airlineId);
  const { tailColor, tailAccent, tailSymbol } = airline.livery;

  const isLightTail = tailColor.toUpperCase() === '#FFFFFF' || tailColor.toUpperCase() === '#F8FAFC';
  const bg = isLightTail ? '#13223d' : tailColor;

  const renderMark = () => {
    switch (tailSymbol) {
      case 'emirates':
        return (
          <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
            <rect width="36" height="36" rx="8" fill="#B91C1C" />
            <path d="M8 23c4-7 10-11 20-11-4 4-8 6-11 11H8z" fill="#F8FAFC" opacity="0.95" />
            <path d="M10 26h16" stroke="#D9A74A" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        );
      case 'singapore':
        return (
          <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
            <rect width="36" height="36" rx="8" fill="#0B2341" />
            <path d="M9 24L25 10l-4 14-5-2-3 4-4-2z" fill="#D9A74A" />
            <path d="M21 13l7-1-5 5" fill="#F59E0B" opacity="0.85" />
          </svg>
        );
      case 'qatar':
        return (
          <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
            <rect width="36" height="36" rx="8" fill="#5C0632" />
            <path d="M10 26c1-6 4-11 10-14 2 2 4 3 6 4-4 1-7 4-9 10h-7z" fill="#F1F5F9" />
            <circle cx="22" cy="12" r="2.1" fill="#F1F5F9" />
          </svg>
        );
      case 'lufthansa':
        return (
          <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
            <rect width="36" height="36" rx="8" fill="#05164D" />
            <circle cx="18" cy="18" r="10.5" fill="none" stroke="#F8FAFC" strokeWidth="1.6" />
            <path d="M10 20l16-4-7 3-2 4-7-3z" fill="#F8FAFC" />
          </svg>
        );
      case 'delta':
        return (
          <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
            <rect width="36" height="36" rx="8" fill="#11184A" />
            <polygon points="18,8 28,26 18,22" fill="#E31837" />
            <polygon points="18,8 8,26 18,22" fill="#B91C1C" />
          </svg>
        );
      case 'british':
        return (
          <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
            <rect width="36" height="36" rx="8" fill="#012169" />
            <path d="M6 16c6-3 16-3 24 0-5 2-12 2-18 0" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <path d="M6 21c7-2 15-2 24 1l-3 2c-7-2-14-2-21-1z" fill="#C8102E" />
          </svg>
        );
      case 'ana':
        return (
          <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
            <rect width="36" height="36" rx="8" fill="#00428A" />
            <path d="M11 26L21 9h6L17 26h-6z" fill="#00A1E0" />
            <path d="M18 26l6-11h3l-6 11h-3z" fill="#F8FAFC" />
          </svg>
        );
      case 'qantas':
        return (
          <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
            <rect width="36" height="36" rx="8" fill="#DC2626" />
            <path d="M10 25l16-14c-2 6-5 10-9 12l-2 2h-5z" fill="#FFFFFF" />
          </svg>
        );
      case 'airfrance':
        return (
          <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
            <rect width="36" height="36" rx="8" fill="#F8FAFC" />
            <rect x="6" y="10" width="5" height="16" rx="1" fill="#002157" />
            <rect x="13" y="10" width="5" height="16" rx="1" fill="#002157" opacity="0.25" />
            <path d="M21 26L29 10h-5L18 26h3z" fill="#ED1C24" />
          </svg>
        );
      case 'united':
        return (
          <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
            <rect width="36" height="36" rx="8" fill="#002244" />
            <circle cx="18" cy="18" r="10" fill="none" stroke="#00A3E0" strokeWidth="1.4" />
            <path d="M9 14h18M9 18h18M9 22h18" stroke="#38BDF8" strokeWidth="1" opacity="0.85" />
            <path d="M18 8v20M13 10c2 5 2 11 0 16M23 10c-2 5-2 11 0 16" stroke="#38BDF8" strokeWidth="1" fill="none" opacity="0.85" />
          </svg>
        );
      default:
        return (
          <div
            className="w-full h-full rounded-lg flex items-center justify-center font-mono font-semibold"
            style={{ backgroundColor: bg, color: tailAccent }}
          >
            {airline.iata}
          </div>
        );
    }
  };

  return (
    <div
      className={`shrink-0 rounded-lg overflow-hidden ring-1 ring-white/10 flex items-center justify-center ${SIZE_MAP[size]} ${className}`}
      title={`${airline.name} (${airline.iata})`}
    >
      {renderMark()}
    </div>
  );
};
