import React, { useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { classifyUsAqi } from '../domain/airQuality';
import type { DailyAirTrend } from '../types/airQuality';

interface SevenDayTrendChartProps {
  dailyHistory: DailyAirTrend[];
  cityName: string;
}

export const SevenDayTrendChart: React.FC<SevenDayTrendChartProps> = ({
  dailyHistory,
  cityName,
}) => {
  const [metric, setMetric] = useState<'aqi' | 'pm25'>('aqi');
  const [showTable, setShowTable] = useState(false);

  if (!dailyHistory || dailyHistory.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-semibold text-slate-900">
          7-Day Historical Air Quality Trend
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Refresh with live connectivity to load the 7-day historical smog trend for {cityName}.
        </p>
      </div>
    );
  }

  const unhealthyDaysCount = dailyHistory.filter((d) => d.avgAqi > 50).length;
  const peakDay = dailyHistory.reduce((best, curr) =>
    curr.maxAqi > best.maxAqi ? curr : best
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            7-Day Historical Air Quality &amp; Smog Pattern
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {unhealthyDaysCount}/{dailyHistory.length}
            </span>{' '}
            days above Healthy threshold (AQI 50) · Peak reading on{' '}
            <span className="font-medium text-slate-900">{peakDay.dateLabel}</span> (
            <span className="font-mono tabular-nums font-medium text-slate-900">
              AQI {peakDay.maxAqi}
            </span>
            )
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="7-day trend metric"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              onClick={() => setMetric('aqi')}
              aria-pressed={metric === 'aqi'}
              className={`min-h-[32px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                metric === 'aqi'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              US AQI
            </button>
            <button
              type="button"
              onClick={() => setMetric('pm25')}
              aria-pressed={metric === 'pm25'}
              className={`min-h-[32px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                metric === 'pm25'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              PM2.5 (µg/m³)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowTable((prev) => !prev)}
            aria-pressed={showTable}
            className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            {showTable ? 'Show Chart' : 'Accessible Table'}
          </button>
        </div>
      </div>

      {!showTable ? (
        <div
          className="mt-5 h-64 w-full"
          role="img"
          aria-label={`7-day historical ${metric === 'aqi' ? 'US AQI' : 'PM2.5'} trend chart for ${cityName}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={dailyHistory}
              margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
            >
              <defs>
                <linearGradient id="vayuTrendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0F766E" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#0F766E" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis
                dataKey="dateLabel"
                tick={{ fontSize: 11, fill: '#475569' }}
                tickLine={false}
                axisLine={{ stroke: '#CBD5E1' }}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#475569' }}
                tickLine={false}
                axisLine={false}
                width={42}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <ReferenceLine
                y={metric === 'aqi' ? 50 : 15}
                stroke="#059669"
                strokeDasharray="5 4"
                label={{
                  value:
                    metric === 'aqi'
                      ? 'Healthy Limit (50)'
                      : 'WHO Safe Limit (15 µg/m³)',
                  position: 'insideTopRight',
                  fill: '#065F46',
                  fontSize: 11,
                }}
              />
              <Area
                type="monotone"
                dataKey={metric === 'aqi' ? 'avgAqi' : 'avgPm25'}
                name={metric === 'aqi' ? 'Daily Avg US AQI' : 'Daily Avg PM2.5 (µg/m³)'}
                stroke="#0F766E"
                strokeWidth={2.2}
                fill="url(#vayuTrendFill)"
              />
              <Line
                type="monotone"
                dataKey={metric === 'aqi' ? 'maxAqi' : 'maxPm25'}
                name={metric === 'aqi' ? 'Daily Peak US AQI' : 'Daily Peak PM2.5 (µg/m³)'}
                stroke="#DC2626"
                strokeWidth={1.8}
                strokeDasharray="4 3"
                dot={{ r: 3, fill: '#DC2626' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">
              {`7-day historical air quality readings for ${cityName}`}
            </caption>
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Date</th>
                <th scope="col" className="px-4 py-2.5 font-medium text-right">Avg US AQI</th>
                <th scope="col" className="px-4 py-2.5 font-medium text-right">Peak US AQI</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Category</th>
                <th scope="col" className="px-4 py-2.5 font-medium text-right">Avg PM2.5 (µg/m³)</th>
                <th scope="col" className="px-4 py-2.5 font-medium text-right">Peak PM2.5 (µg/m³)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums text-slate-800">
              {dailyHistory.map((row) => {
                const cls = classifyUsAqi(row.avgAqi);
                return (
                  <tr key={row.date} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-sans font-medium text-slate-900">
                      {row.dateLabel}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold">{row.avgAqi}</td>
                    <td className="px-4 py-2.5 text-right">{row.maxAqi}</td>
                    <td className={`px-4 py-2.5 font-sans font-medium ${cls.textClass}`}>
                      {cls.label}
                    </td>
                    <td className="px-4 py-2.5 text-right">{row.avgPm25.toFixed(1)}</td>
                    <td className="px-4 py-2.5 text-right">{row.maxPm25.toFixed(1)}</td>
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
