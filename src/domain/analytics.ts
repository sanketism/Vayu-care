import type {
  DailyAirTrend,
  HourlyAirReading,
  TimeWindowInsight,
} from '../types/airQuality';

/** Formats an ISO-8601 timestamp into a readable 12-hour clock label. */
export function formatHourLabel(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    const match = isoString.match(/T(\d{2}:\d{2})/);
    return match ? match[1] : isoString;
  }
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function buildWindowInsight(slice: HourlyAirReading[]): TimeWindowInsight {
  const avgAqi = Math.round(
    slice.reduce((acc, item) => acc + item.usAqi, 0) / slice.length
  );
  const avgPm25 = Number(
    (slice.reduce((acc, item) => acc + item.pm25, 0) / slice.length).toFixed(1)
  );
  const first = slice[0];
  const last = slice[slice.length - 1];
  return {
    startHourLabel: formatHourLabel(first.time),
    endHourLabel: formatHourLabel(last.time),
    avgAqi,
    avgPm25,
  };
}

function computeWinterInversionRisk(
  windowData: HourlyAirReading[]
): 'low' | 'moderate' | 'high' {
  const avgWind =
    windowData.reduce((acc, item) => acc + item.windSpeedKmh, 0) /
    windowData.length;
  const maxPm25 = Math.max(...windowData.map((d) => d.pm25));
  const minPm25 = Math.min(...windowData.map((d) => d.pm25));
  const diurnalSwing = maxPm25 - minPm25;

  if ((maxPm25 >= 75 && avgWind < 10) || (diurnalSwing >= 45 && avgWind < 12)) {
    return 'high';
  }
  if (maxPm25 >= 35 || avgWind < 12) {
    return 'moderate';
  }
  return 'low';
}

/**
 * Identifies the cleanest 3-hour ventilation window, the peak smog window,
 * and winter thermal inversion risk across the next 24 hours.
 */
export function analyzeHourlyWindows(hourly: HourlyAirReading[]): {
  bestVentilationWindow: TimeWindowInsight;
  peakSmogWindow: TimeWindowInsight;
  winterInversionRisk: 'low' | 'moderate' | 'high';
} {
  const windowData = hourly.slice(0, 24);
  if (windowData.length === 0) {
    const emptyWindow: TimeWindowInsight = {
      startHourLabel: '1:00 PM',
      endHourLabel: '4:00 PM',
      avgAqi: 0,
      avgPm25: 0,
    };
    return {
      bestVentilationWindow: emptyWindow,
      peakSmogWindow: emptyWindow,
      winterInversionRisk: 'low',
    };
  }

  const span = Math.min(3, windowData.length);
  let bestAvgPm25 = Number.POSITIVE_INFINITY;
  let peakAvgPm25 = Number.NEGATIVE_INFINITY;
  let bestIdx = 0;
  let peakIdx = 0;

  for (let i = 0; i <= windowData.length - span; i++) {
    const slice = windowData.slice(i, i + span);
    const avgPm25 = slice.reduce((acc, item) => acc + item.pm25, 0) / span;
    if (avgPm25 < bestAvgPm25) {
      bestAvgPm25 = avgPm25;
      bestIdx = i;
    }
    if (avgPm25 > peakAvgPm25) {
      peakAvgPm25 = avgPm25;
      peakIdx = i;
    }
  }

  return {
    bestVentilationWindow: buildWindowInsight(
      windowData.slice(bestIdx, bestIdx + span)
    ),
    peakSmogWindow: buildWindowInsight(
      windowData.slice(peakIdx, peakIdx + span)
    ),
    winterInversionRisk: computeWinterInversionRisk(windowData),
  };
}

/** Aggregates hourly AQI and PM2.5 arrays into up to 7 chronological daily summaries. */
export function aggregateDailyHistory(
  times: string[],
  usAqis: (number | null)[],
  pm25s: (number | null)[],
  referenceTime?: string
): DailyAirTrend[] {
  const cutoffDate = referenceTime ? referenceTime.slice(0, 10) : undefined;
  const byDay = new Map<string, { aqis: number[]; pm25s: number[] }>();

  for (let i = 0; i < times.length; i++) {
    const timeStr = times[i];
    if (!timeStr) continue;
    const day = timeStr.slice(0, 10);
    if (cutoffDate && day > cutoffDate) continue;

    const aqiVal = usAqis[i];
    const pm25Val = pm25s[i];
    if (
      (aqiVal === null || aqiVal === undefined) &&
      (pm25Val === null || pm25Val === undefined)
    ) {
      continue;
    }

    let bucket = byDay.get(day);
    if (!bucket) {
      bucket = { aqis: [], pm25s: [] };
      byDay.set(day, bucket);
    }
    if (typeof aqiVal === 'number' && Number.isFinite(aqiVal)) {
      bucket.aqis.push(aqiVal);
    }
    if (typeof pm25Val === 'number' && Number.isFinite(pm25Val)) {
      bucket.pm25s.push(pm25Val);
    }
  }

  return Array.from(byDay.entries())
    .toSorted(([a], [b]) => a.localeCompare(b))
    .slice(-7)
    .map(([day, bucket]) => {
      const aqis = bucket.aqis.length > 0 ? bucket.aqis : [0];
      const pms = bucket.pm25s.length > 0 ? bucket.pm25s : [0];

      const avgAqi = Math.round(aqis.reduce((a, b) => a + b, 0) / aqis.length);
      const maxAqi = Math.round(Math.max(...aqis));
      const minAqi = Math.round(Math.min(...aqis));
      const avgPm25 = Number(
        (pms.reduce((a, b) => a + b, 0) / pms.length).toFixed(1)
      );
      const maxPm25 = Number(Math.max(...pms).toFixed(1));

      const parsed = new Date(`${day}T12:00:00Z`);
      const dateLabel = Number.isNaN(parsed.getTime())
        ? day
        : parsed.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            timeZone: 'UTC',
          });

      return {
        date: day,
        dateLabel,
        avgAqi,
        maxAqi,
        minAqi,
        avgPm25,
        maxPm25,
      };
    });
}
