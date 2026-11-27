import { Bell, BellOff, BellRing } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { AirQualitySnapshot } from '../types/airQuality';
import {
  isAirQualityBelowHealthy,
  isNotificationSupported,
  loadAlertPreferences,
  requestAirAlertPermission,
  saveAlertPreferences,
  triggerServiceWorkerAqiNotification,
} from '../utils/airQualityNotifications';

interface AirAlertControlProps {
  snapshot: AirQualitySnapshot | null;
}

export const AirAlertControl: React.FC<AirAlertControlProps> = ({
  snapshot,
}) => {
  const [prefs, setPrefs] = useState(() => loadAlertPreferences());
  const [permission, setPermission] = useState<string>(() =>
    isNotificationSupported() ? Notification.permission : 'unsupported'
  );
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    if (!snapshot || !prefs.enabled || permission !== 'granted') return;
    void triggerServiceWorkerAqiNotification(snapshot, prefs.thresholdAqi).then(
      (res) => {
        if (res.sent) {
          setStatusNote(
            `Alert sent for ${snapshot.location.name} (US AQI ${snapshot.current.usAqi}).`
          );
        }
      }
    );
  }, [snapshot, prefs.enabled, prefs.thresholdAqi, permission]);

  const handleToggleAlerts = async () => {
    if (!isNotificationSupported()) {
      setStatusNote('Browser notifications are unavailable in this environment.');
      return;
    }

    if (prefs.enabled) {
      const next = { ...prefs, enabled: false };
      setPrefs(next);
      saveAlertPreferences(next);
      setStatusNote('Air quality alerts paused.');
      return;
    }

    const result = await requestAirAlertPermission();
    setPermission(result);

    if (result === 'granted') {
      const next = { ...prefs, enabled: true };
      setPrefs(next);
      saveAlertPreferences(next);
      if (snapshot && isAirQualityBelowHealthy(snapshot.current.usAqi, next.thresholdAqi)) {
        await triggerServiceWorkerAqiNotification(snapshot, next.thresholdAqi, {
          force: true,
        });
        setStatusNote(
          `Alerts enabled. Sent alert because ${snapshot.location.name} is at US AQI ${snapshot.current.usAqi}.`
        );
      } else {
        setStatusNote('Alerts enabled. You will be notified when AQI exceeds your threshold.');
      }
    } else {
      setStatusNote(
        'Notification permission was blocked. Allow notifications in browser site settings to receive smog alerts.'
      );
    }
  };

  const handleThresholdChange = (nextThreshold: number) => {
    const next = { ...prefs, thresholdAqi: nextThreshold };
    setPrefs(next);
    saveAlertPreferences(next);
  };

  const handleTestNotification = async () => {
    if (!snapshot) return;
    if (permission !== 'granted') {
      const result = await requestAirAlertPermission();
      setPermission(result);
      if (result !== 'granted') {
        setStatusNote('Allow browser notifications to send a test smog alert.');
        return;
      }
    }
    const res = await triggerServiceWorkerAqiNotification(
      snapshot,
      prefs.thresholdAqi,
      { force: true }
    );
    setStatusNote(
      res.sent
        ? 'Service worker notification dispatched.'
        : res.reason || 'Could not dispatch alert.'
    );
  };

  const isAlertActive = prefs.enabled && permission === 'granted';

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        {isAlertActive ? (
          <BellRing
            aria-hidden="true"
            className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
          />
        ) : (
          <Bell
            aria-hidden="true"
            className="mt-0.5 h-5 w-5 shrink-0 text-slate-500"
          />
        )}
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Service Worker Smog Alerts
          </h3>
          <p className="text-xs text-slate-600">
            {statusNote ??
              'Receive a browser notification whenever local air quality drops below your Healthy AQI threshold.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <label htmlFor="aqi-alert-threshold" className="sr-only">
          Alert threshold
        </label>
        <select
          id="aqi-alert-threshold"
          value={prefs.thresholdAqi}
          onChange={(e) => handleThresholdChange(Number(e.target.value))}
          className="min-h-[38px] rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
        >
          <option value={50}>Below Healthy (AQI &gt; 50)</option>
          <option value={100}>Sensitive Groups (AQI &gt; 100)</option>
          <option value={150}>Unhealthy Smog (AQI &gt; 150)</option>
        </select>

        {isAlertActive && snapshot && (
          <button
            type="button"
            onClick={() => void handleTestNotification()}
            className="inline-flex min-h-[38px] items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            Test Alert
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleToggleAlerts()}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700 ${
            isAlertActive
              ? 'border border-teal-700 bg-teal-50 text-teal-900 hover:bg-teal-100'
              : 'bg-teal-700 text-white hover:bg-teal-800'
          }`}
        >
          {isAlertActive ? (
            <>
              <BellOff aria-hidden="true" className="h-3.5 w-3.5" />
              Alerts Active
            </>
          ) : (
            <>
              <Bell aria-hidden="true" className="h-3.5 w-3.5" />
              Enable Air Alerts
            </>
          )}
        </button>
      </div>
    </div>
  );
};
