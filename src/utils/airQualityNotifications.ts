import { classifyUsAqi } from '../domain/airQuality';
import type { AirQualitySnapshot } from '../types/airQuality';

export const DEFAULT_HEALTHY_AQI_THRESHOLD = 50;

const ALERT_PREFS_KEY = 'vayucare_alert_prefs_v1';
const LAST_ALERT_KEY = 'vayucare_last_alert_v1';
const ALERT_COOLDOWN_MS = 60 * 60 * 1000; // 1 hour per city & threshold

export interface AirAlertPreferences {
  enabled: boolean;
  thresholdAqi: number;
}

export function loadAlertPreferences(): AirAlertPreferences {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { enabled: false, thresholdAqi: DEFAULT_HEALTHY_AQI_THRESHOLD };
    }
    const raw = window.localStorage.getItem(ALERT_PREFS_KEY);
    if (!raw) {
      return { enabled: false, thresholdAqi: DEFAULT_HEALTHY_AQI_THRESHOLD };
    }
    const parsed = JSON.parse(raw) as Partial<AirAlertPreferences>;
    return {
      enabled: Boolean(parsed.enabled),
      thresholdAqi:
        typeof parsed.thresholdAqi === 'number' && parsed.thresholdAqi > 0
          ? parsed.thresholdAqi
          : DEFAULT_HEALTHY_AQI_THRESHOLD,
    };
  } catch {
    return { enabled: false, thresholdAqi: DEFAULT_HEALTHY_AQI_THRESHOLD };
  }
}

export function saveAlertPreferences(prefs: AirAlertPreferences): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ALERT_PREFS_KEY, JSON.stringify(prefs));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function isAirQualityBelowHealthy(
  usAqi: number,
  thresholdAqi: number = DEFAULT_HEALTHY_AQI_THRESHOLD
): boolean {
  return Number.isFinite(usAqi) && usAqi > thresholdAqi;
}

export function buildAqiAlertPayload(
  snapshot: AirQualitySnapshot,
  thresholdAqi: number = DEFAULT_HEALTHY_AQI_THRESHOLD
): {
  title: string;
  body: string;
  tag: string;
  url: string;
} {
  const roundedAqi = Math.round(snapshot.current.usAqi);
  const classification = classifyUsAqi(roundedAqi);
  const belowHealthy = isAirQualityBelowHealthy(roundedAqi, thresholdAqi);

  return {
    title: belowHealthy
      ? `Smog Alert: ${snapshot.location.name} US AQI ${roundedAqi} (${classification.label})`
      : `VayuCare Update: ${snapshot.location.name} US AQI ${roundedAqi} (${classification.label})`,
    body: belowHealthy
      ? `Air quality dropped below your Healthy threshold (${thresholdAqi}). PM2.5 is ${snapshot.current.pm25.toFixed(1)} µg/m³. Best ventilation window: ${snapshot.bestVentilationWindow.startHourLabel}–${snapshot.bestVentilationWindow.endHourLabel}.`
      : `Current PM2.5 is ${snapshot.current.pm25.toFixed(1)} µg/m³ (within your threshold of AQI ${thresholdAqi}).`,
    tag: `vayucare-aqi-${snapshot.location.name.toLowerCase().replace(/\s+/g, '-')}`,
    url: '/',
  };
}

function shouldSendWithinCooldown(cityKey: string, nowMs: number): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const raw = window.localStorage.getItem(LAST_ALERT_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as { key?: string; sentAt?: number };
    if (parsed.key !== cityKey) return true;
    return !parsed.sentAt || nowMs - parsed.sentAt >= ALERT_COOLDOWN_MS;
  } catch {
    return true;
  }
}

function recordAlertSent(cityKey: string, nowMs: number): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        LAST_ALERT_KEY,
        JSON.stringify({ key: cityKey, sentAt: nowMs })
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestAirAlertPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export async function triggerServiceWorkerAqiNotification(
  snapshot: AirQualitySnapshot,
  thresholdAqi: number,
  options: { force?: boolean } = {}
): Promise<{ sent: boolean; reason?: string }> {
  if (!isNotificationSupported()) {
    return { sent: false, reason: 'Browser Notification API is not supported.' };
  }

  if (Notification.permission !== 'granted') {
    return { sent: false, reason: 'Notification permission has not been granted.' };
  }

  if (!options.force && !isAirQualityBelowHealthy(snapshot.current.usAqi, thresholdAqi)) {
    return { sent: false, reason: 'Air quality is within the healthy threshold.' };
  }

  const cityKey = `${snapshot.location.name}_${thresholdAqi}_${classifyUsAqi(snapshot.current.usAqi).level}`;
  const nowMs = Date.now();
  if (!options.force && !shouldSendWithinCooldown(cityKey, nowMs)) {
    return { sent: false, reason: 'Alert already sent recently for this air quality level.' };
  }

  const payload = buildAqiAlertPayload(snapshot, thresholdAqi);

  if ('serviceWorker' in navigator) {
    try {
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
      ]);

      if (registration) {
        if (registration.active) {
          registration.active.postMessage({
            type: 'VAYUCARE_AQI_ALERT',
            payload,
          });
        } else {
          await registration.showNotification(payload.title, {
            body: payload.body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: payload.tag,
            data: { url: payload.url },
          });
        }
        if (!options.force) recordAlertSent(cityKey, nowMs);
        return { sent: true };
      }
    } catch {
      // Fall through to direct Notification API fallback
    }
  }

  const directNotification = new Notification(payload.title, {
    body: payload.body,
    icon: '/pwa-192x192.png',
    tag: payload.tag,
  });
  if (!options.force) recordAlertSent(cityKey, nowMs);
  return { sent: Boolean(directNotification) };
}
