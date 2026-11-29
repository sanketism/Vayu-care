import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Droplets,
  Thermometer,
  Wind,
} from 'lucide-react';
import React, { lazy, Suspense } from 'react';
import { classifyUsAqi, computeWhoRatio } from '../domain/airQuality';
import type { AirQualitySnapshot } from '../types/airQuality';
import { AirAlertControl } from './AirAlertControl';
import { HourlyForecastChart } from './HourlyForecastChart';
import { PollutantTable } from './PollutantTable';

const LazySevenDayTrendChart = lazy(() =>
  import('./SevenDayTrendChart').then((mod) => ({
    default: mod.SevenDayTrendChart,
  }))
);

interface AqiDashboardProps {
  snapshot: AirQualitySnapshot | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
}

export const AqiDashboard: React.FC<AqiDashboardProps> = ({
  snapshot,
  isLoading,
  error,
  onRetry,
}) => {
  if (isLoading && !snapshot) {
    return (
      <section id="overview" aria-busy="true" className="space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-5" />
          <div className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-7" />
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </section>
    );
  }

  if (error && !snapshot) {
    return (
      <section
        id="overview"
        role="alert"
        className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-900"
      >
        <h2 className="font-display text-lg font-semibold">
          Unable to load air quality telemetry
        </h2>
        <p className="mt-1 text-sm">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-rose-900 px-4 py-2 text-xs font-medium text-white hover:bg-rose-800"
        >
          Retry Sensor Lookup
        </button>
      </section>
    );
  }

  if (!snapshot) return null;

  const { location, current, bestVentilationWindow, peakSmogWindow, winterInversionRisk } =
    snapshot;
  const classification = classifyUsAqi(current.usAqi);
  const pm25Ratio = computeWhoRatio('pm25', current.pm25);

  const inversionText =
    winterInversionRisk === 'high'
      ? 'High — Cold stagnant air traps smog near ground level.'
      : winterInversionRisk === 'moderate'
        ? 'Moderate — Evening cooling slows pollutant dispersion.'
        : 'Low — Steady airflow supports particulate dispersion.';

  return (
    <section id="overview" aria-labelledby="overview-heading" className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-600">
            {location.name}
            {location.admin1 ? `, ${location.admin1}` : ''} · {location.country} ·{' '}
            <span className="font-mono tabular-nums">
              {location.latitude.toFixed(2)}°, {location.longitude.toFixed(2)}°
            </span>
          </p>
          <h1
            id="overview-heading"
            className="text-balance font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
          >
            Urban Air Quality &amp; Winter Smog Navigator
          </h1>
        </div>

        <p className="text-xs text-slate-600 font-mono tabular-nums">
          Updated {new Date(snapshot.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {snapshot.source}
        </p>
      </div>

      {error && (
        <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          Showing last available telemetry ({error}).
        </div>
      )}

      {/* Primary Focal Anchor + Decision Windows */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div
          aria-live="polite"
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="text-xs font-medium text-slate-600">
                Current US Air Quality Index
              </span>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="font-mono text-5xl font-semibold tracking-tight tabular-nums text-slate-900">
                  {current.usAqi}
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  EU AQI {current.europeanAqi}
                </span>
              </div>
            </div>

            <div
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${classification.surfaceClass} ${classification.borderClass} ${classification.textClass}`}
            >
              {current.usAqi <= 100 ? (
                <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
              )}
              <span>{classification.label}</span>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-700">
            {classification.shortAdvice}
          </p>

          <div className="mt-5 grid grid-cols-3 gap-4 border-t border-slate-200 pt-4 text-xs">
            <div>
              <span className="flex items-center gap-1 text-slate-600">
                <Thermometer aria-hidden="true" className="h-3.5 w-3.5" />
                Temp
              </span>
              <span className="mt-1 block font-mono text-sm font-semibold tabular-nums text-slate-900">
                {current.temperatureC.toFixed(1)}°C
              </span>
            </div>
            <div>
              <span className="flex items-center gap-1 text-slate-600">
                <Wind aria-hidden="true" className="h-3.5 w-3.5" />
                Wind
              </span>
              <span className="mt-1 block font-mono text-sm font-semibold tabular-nums text-slate-900">
                {current.windSpeedKmh.toFixed(1)} km/h
              </span>
            </div>
            <div>
              <span className="flex items-center gap-1 text-slate-600">
                <Droplets aria-hidden="true" className="h-3.5 w-3.5" />
                Humidity
              </span>
              <span className="mt-1 block font-mono text-sm font-semibold tabular-nums text-slate-900">
                {current.humidityPct}%
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-teal-800">
                <Clock aria-hidden="true" className="h-4 w-4" />
                <span>Safest Ventilation &amp; Outdoor Window</span>
              </div>
              <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {bestVentilationWindow.startHourLabel} – {bestVentilationWindow.endHourLabel}
              </p>
            </div>
            <div className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-600">
              Projected avg PM2.5:{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {bestVentilationWindow.avgPm25} µg/m³
              </span>{' '}
              (US AQI{' '}
              <span className="font-mono tabular-nums">
                {bestVentilationWindow.avgAqi}
              </span>
              ). Schedule brief cross-ventilation and essential errands here.
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-rose-800">
                <AlertTriangle aria-hidden="true" className="h-4 w-4" />
                <span>Peak Smog Trap Window</span>
              </div>
              <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {peakSmogWindow.startHourLabel} – {peakSmogWindow.endHourLabel}
              </p>
            </div>
            <div className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-600">
              Projected avg PM2.5:{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {peakSmogWindow.avgPm25} µg/m³
              </span>{' '}
              (US AQI{' '}
              <span className="font-mono tabular-nums">
                {peakSmogWindow.avgAqi}
              </span>
              ). Keep exterior doors sealed and run indoor filtration.
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:col-span-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="text-xs font-medium text-slate-600">
                  PM2.5 vs. WHO 24h Safe Guideline (15 µg/m³)
                </span>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900">
                  {current.pm25.toFixed(1)} µg/m³ · {pm25Ratio}× WHO limit
                </p>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-xs font-medium text-slate-600">
                  Winter Thermal Inversion Risk
                </span>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {inversionText}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AirAlertControl snapshot={snapshot} />

      <HourlyForecastChart hourly={snapshot.hourly} cityName={location.name} />

      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="h-[372px] animate-pulse rounded-xl border border-slate-200 bg-white"
          />
        }
      >
        <LazySevenDayTrendChart
          dailyHistory={snapshot.dailyHistory ?? []}
          cityName={location.name}
        />
      </Suspense>

      <PollutantTable current={current} />
    </section>
  );
};
