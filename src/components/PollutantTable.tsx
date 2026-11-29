import React from 'react';
import { computeWhoRatio } from '../domain/airQuality';
import type { CurrentAirTelemetry } from '../types/airQuality';

interface PollutantTableProps {
  current: CurrentAirTelemetry;
}

/** Displays live pollutant concentrations alongside WHO 24-hour guideline ratios. */
export const PollutantTable: React.FC<PollutantTableProps> = ({ current }) => {
  const pollutants = [
    {
      name: 'PM2.5 Fine Particulate',
      value: current.pm25,
      unit: 'µg/m³',
      whoLimit: '15 µg/m³',
      ratio: computeWhoRatio('pm25', current.pm25),
      detail: 'Penetrates deep lung alveoli & bloodstream during winter smog.',
    },
    {
      name: 'PM10 Coarse Particulate',
      value: current.pm10,
      unit: 'µg/m³',
      whoLimit: '45 µg/m³',
      ratio: computeWhoRatio('pm10', current.pm10),
      detail: 'Road dust, construction debris, and resuspended soot.',
    },
    {
      name: 'Nitrogen Dioxide (NO2)',
      value: current.no2,
      unit: 'µg/m³',
      whoLimit: '25 µg/m³',
      ratio: computeWhoRatio('no2', current.no2),
      detail: 'Traffic exhaust & gas stove combustion airway irritant.',
    },
    {
      name: 'Ground Ozone (O3)',
      value: current.o3,
      unit: 'µg/m³',
      whoLimit: '100 µg/m³',
      ratio: computeWhoRatio('o3', current.o3),
      detail: 'Photochemical oxidant formed under afternoon sunlight.',
    },
    {
      name: 'Sulphur Dioxide (SO2)',
      value: current.so2,
      unit: 'µg/m³',
      whoLimit: '40 µg/m³',
      ratio: computeWhoRatio('so2', current.so2),
      detail: 'Coal, diesel, and industrial combustion emissions.',
    },
    {
      name: 'Carbon Monoxide (CO)',
      value: current.co,
      unit: 'µg/m³',
      whoLimit: '4000 µg/m³',
      ratio: Number((current.co / 4000).toFixed(2)),
      detail: 'Incomplete fuel combustion in idling traffic or enclosed heaters.',
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-6 py-4">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Live Pollutant Breakdown &amp; Health Mechanisms
        </h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Live pollutant concentrations compared against WHO 24-hour safe benchmarks
          </caption>
          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
            <tr>
              <th scope="col" className="px-6 py-3 font-medium">Pollutant</th>
              <th scope="col" className="px-6 py-3 font-medium text-right">Current Reading</th>
              <th scope="col" className="px-6 py-3 font-medium text-right">WHO 24h Benchmark</th>
              <th scope="col" className="px-6 py-3 font-medium text-right">Ratio</th>
              <th scope="col" className="px-6 py-3 font-medium">Primary Household Impact</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-slate-700">
            {pollutants.map((item) => (
              <tr key={item.name} className="hover:bg-slate-50/70">
                <td className="px-6 py-3 font-medium text-slate-900 whitespace-nowrap">
                  {item.name}
                </td>
                <td className="px-6 py-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                  {item.value.toFixed(1)} {item.unit}
                </td>
                <td className="px-6 py-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                  {item.whoLimit}
                </td>
                <td className="px-6 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                  <span
                    className={
                      item.ratio > 2
                        ? 'font-semibold text-rose-700'
                        : item.ratio > 1
                          ? 'font-semibold text-amber-700'
                          : 'text-emerald-700'
                    }
                  >
                    {item.ratio}×
                  </span>
                </td>
                <td className="px-6 py-3 text-xs text-slate-600">{item.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
