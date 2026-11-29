import React, { useState } from 'react';
import { classifyUsAqi, formatHourLabel } from '../domain/airQuality';
import type { HourlyAirReading } from '../types/airQuality';

interface HourlyForecastChartProps {
  hourly: HourlyAirReading[];
  cityName: string;
}

export const HourlyForecastChart: React.FC<HourlyForecastChartProps> = ({
  hourly,
  cityName,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');

  const data = hourly.slice(0, 24);
  if (data.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
        Hourly forecast data is unavailable for this station right now.
      </div>
    );
  }

  const maxPm25 = Math.max(40, ...data.map((d) => d.pm25));
  const chartWidth = 860;
  const chartHeight = 220;
  const padLeft = 44;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 34;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;
  const barGap = 4;
  const barWidth = Math.max(8, plotW / data.length - barGap);

  const activePoint = data[Math.min(selectedIndex, data.length - 1)];
  const activeClass = classifyUsAqi(activePoint.usAqi);

  // WHO 24h PM2.5 benchmark line (15 ug/m3)
  const whoY =
    padTop + plotH - Math.min(1, 15 / maxPm25) * plotH;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            24-Hour PM2.5 &amp; Smog Dispersion Trajectory
          </h2>
          <p className="text-xs text-slate-600">
            Select or hover any hour to inspect PM2.5 concentration, wind speed, and US AQI in {cityName}.
          </p>
        </div>

        <div
          role="group"
          aria-label="Forecast view mode"
          className="inline-flex items-center gap-1 self-start rounded-lg bg-slate-100 p-1"
        >
          <button
            type="button"
            onClick={() => setViewMode('chart')}
            aria-pressed={viewMode === 'chart'}
            className={`min-h-[32px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              viewMode === 'chart'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Chart View
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            aria-pressed={viewMode === 'table'}
            className={`min-h-[32px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              viewMode === 'table'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Accessible Table
          </button>
        </div>
      </div>

      {viewMode === 'chart' ? (
        <div className="mt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-700">
              <span className="font-semibold text-slate-900">
                {formatHourLabel(activePoint.time)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                US AQI {activePoint.usAqi}
              </span>
              <span aria-hidden="true">·</span>
              <span className={`font-medium ${activeClass.textClass}`}>
                {activeClass.label}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-slate-700">
              <span>PM2.5: {activePoint.pm25.toFixed(1)} µg/m³</span>
              <span>Wind: {activePoint.windSpeedKmh.toFixed(1)} km/h</span>
              <span>Temp: {activePoint.temperatureC.toFixed(1)}°C</span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              role="img"
              aria-label={`24-hour PM2.5 air quality forecast chart for ${cityName}`}
              className="h-56 w-full min-w-[600px]"
            >
              <title>{`24-hour PM2.5 Forecast for ${cityName}`}</title>
              <desc>
                Hourly bars showing PM2.5 concentration in micrograms per cubic meter compared against the WHO 15 micrograms per cubic meter guideline.
              </desc>

              {[0, 0.5, 1].map((ratio) => {
                const y = padTop + plotH - ratio * plotH;
                const val = Math.round(maxPm25 * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartWidth - padRight}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-600 text-[10px] font-mono"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* WHO 24h Guideline line */}
              <line
                x1={padLeft}
                y1={whoY}
                x2={chartWidth - padRight}
                y2={whoY}
                stroke="#0F766E"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              <text
                x={chartWidth - padRight}
                y={Math.max(12, whoY - 5)}
                textAnchor="end"
                className="fill-teal-800 text-[10px] font-medium"
              >
                WHO Safe Limit (15 µg/m³)
              </text>

              {data.map((point, idx) => {
                const x = padLeft + idx * (plotW / data.length);
                const h = Math.max(4, (point.pm25 / maxPm25) * plotH);
                const y = padTop + plotH - h;
                const cls = classifyUsAqi(point.usAqi);
                const isSelected = idx === selectedIndex;
                const isFocused = idx === focusedIndex;

                return (
                  <g
                    key={point.time}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isSelected}
                    aria-label={`${formatHourLabel(point.time)}: US AQI ${point.usAqi} (${cls.label}), PM2.5 ${point.pm25.toFixed(1)} µg/m³`}
                    className="cursor-pointer focus:outline-none"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onFocus={() => {
                      setSelectedIndex(idx);
                      setFocusedIndex(idx);
                    }}
                    onBlur={() => setFocusedIndex(null)}
                    onClick={() => setSelectedIndex(idx)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedIndex(idx);
                      } else if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        setSelectedIndex((idx + 1) % data.length);
                      } else if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        setSelectedIndex((idx - 1 + data.length) % data.length);
                      }
                    }}
                  >
                    <rect
                      x={x}
                      y={padTop}
                      width={barWidth}
                      height={plotH}
                      fill="transparent"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={h}
                      rx={3}
                      fill={cls.accentHex}
                      opacity={isSelected || isFocused ? 1 : 0.72}
                      stroke={isFocused ? '#0F766E' : isSelected ? '#0F172A' : 'none'}
                      strokeWidth={isFocused ? 2.5 : isSelected ? 1.5 : 0}
                    />
                    {idx % 4 === 0 && (
                      <text
                        x={x + barWidth / 2}
                        y={chartHeight - 10}
                        textAnchor="middle"
                        className="fill-slate-600 text-[10px] font-mono"
                      >
                        {formatHourLabel(point.time).replace(':00 ', '')}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      ) : (
        <div className="mt-4 max-h-72 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">
              {`24-hour hourly air quality and weather forecast for ${cityName}`}
            </caption>
            <thead className="sticky top-0 bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th scope="col" className="px-3 py-2.5 font-medium">Hour</th>
                <th scope="col" className="px-3 py-2.5 font-medium text-right">US AQI</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                <th scope="col" className="px-3 py-2.5 font-medium text-right">PM2.5 (µg/m³)</th>
                <th scope="col" className="px-3 py-2.5 font-medium text-right">Wind (km/h)</th>
                <th scope="col" className="px-3 py-2.5 font-medium text-right">Temp (°C)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums text-slate-800">
              {data.map((row) => {
                const cls = classifyUsAqi(row.usAqi);
                return (
                  <tr key={row.time} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-sans font-medium text-slate-900">
                      {formatHourLabel(row.time)}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold">{row.usAqi}</td>
                    <td className={`px-3 py-2 font-sans font-medium ${cls.textClass}`}>
                      {cls.label}
                    </td>
                    <td className="px-3 py-2 text-right">{row.pm25.toFixed(1)}</td>
                    <td className="px-3 py-2 text-right">{row.windSpeedKmh.toFixed(1)}</td>
                    <td className="px-3 py-2 text-right">{row.temperatureC.toFixed(1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
