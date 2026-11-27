import { WifiOff } from 'lucide-react';
import React from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OfflineIndicatorProps {
  isShowingCachedSnapshot?: boolean;
  cachedTimestamp?: string;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  isShowingCachedSnapshot = false,
  cachedTimestamp,
}) => {
  const isOnline = useOnlineStatus();

  if (isOnline && !isShowingCachedSnapshot) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-200 bg-amber-50 text-amber-950"
    >
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-2 px-4 py-2.5 text-xs sm:px-6 lg:px-8">
        <WifiOff aria-hidden="true" className="h-4 w-4 shrink-0 text-amber-800" />
        <span className="font-semibold">
          {!isOnline
            ? 'Offline Mode — Unstable or unavailable connection.'
            : 'Using Cached Telemetry — Live atmospheric refresh timed out.'}
        </span>
        <span className="text-amber-900">
          {cachedTimestamp
            ? `Showing saved readings from ${new Date(cachedTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. `
            : ''}
          Household Risk Scoring, Impact Simulator, and saved Action Plans remain active offline.
        </span>
      </div>
    </div>
  );
};
