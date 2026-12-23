import React from 'react';
import { X } from 'lucide-react';

interface CloseCircleButtonProps {
  onClick: () => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * Consistent circular exit (X) button used across all SkyNex slides,
 * drawers, information panels, weather views, terminal views, and modals.
 */
export const CloseCircleButton: React.FC<CloseCircleButtonProps> = ({
  onClick,
  ariaLabel = 'Close panel',
  className = '',
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      title={`${ariaLabel} (Esc)`}
      className={`w-10 h-10 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center bg-[#061529]/95 text-white border border-cyan-400/55 shadow-[0_0_12px_rgba(56,189,248,0.18)] hover:bg-cyan-500/20 hover:border-cyan-300 hover:shadow-[0_0_18px_rgba(56,189,248,0.42)] hover:scale-105 active:scale-95 transition-all duration-150 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${className}`}
    >
      <X className="w-5 h-5" />
    </button>
  );
};
