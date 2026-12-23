import React from 'react';
import { CheckCircle2, Clock, XCircle, GitFork } from 'lucide-react';
import type { FlightStatus } from '../types/aviation';

interface StatusTextProps {
  status: FlightStatus;
  className?: string;
}

export const StatusText: React.FC<StatusTextProps> = ({ status, className = '' }) => {
  switch (status) {
    case 'On Time':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap ${className}`}>
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          On Time
        </span>
      );
    case 'Delayed':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap ${className}`}>
          <Clock className="w-3.5 h-3.5 shrink-0" />
          Delayed
        </span>
      );
    case 'Cancelled':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 whitespace-nowrap ${className}`}>
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          Cancelled
        </span>
      );
    case 'Diverted':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 whitespace-nowrap ${className}`}>
          <GitFork className="w-3.5 h-3.5 shrink-0" />
          Diverted
        </span>
      );
  }
};
