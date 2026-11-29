import React, { useState } from 'react';
import { calculateChoiceImpact, IMPACT_ACTIONS } from '../domain/airQuality';

interface ImpactSimulatorProps {
  ambientPm25: number;
  cityName: string;
}

export const ImpactSimulator: React.FC<ImpactSimulatorProps> = ({
  ambientPm25,
  cityName,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([
    'hepa_filtration',
    'afternoon_window',
    'transit_commute',
  ]);

  const toggleAction = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const result = calculateChoiceImpact(selectedIds, ambientPm25);
  const maxBar = Math.max(20, result.ambientPm25);

  const categoryLabel: Record<'routine' | 'indoor' | 'sustainable', string> = {
    routine: 'Routine',
    indoor: 'Indoor Air',
    sustainable: 'Low-Emission Swap',
  };

  return (
    <section
      id="impact-simulator"
      aria-labelledby="impact-simulator-heading"
      className="rounded-xl border border-slate-200 bg-white p-6"
    >
      <div className="border-b border-slate-200 pb-5">
        <h2
          id="impact-simulator-heading"
          className="font-display text-2xl font-semibold text-slate-900"
        >
          Household Choice &amp; Emissions Impact Simulator
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Toggle daily habits below to see how your choices directly cut inhaled PM2.5 in {cityName} and lower community emissions.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {IMPACT_ACTIONS.map((action) => {
            const checked = selectedIds.includes(action.id);
            const checkboxId = `impact-action-${action.id}`;
            return (
              <div
                key={action.id}
                className={`flex items-start gap-3.5 rounded-lg border p-4 transition-colors ${
                  checked
                    ? 'border-teal-700 bg-teal-50/40'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleAction(action.id)}
                  className="mt-1 h-4 w-4 cursor-pointer rounded border-slate-300 accent-teal-700"
                />
                <label htmlFor={checkboxId} className="flex-1 cursor-pointer">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {action.title}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-600">
                      {categoryLabel[action.category]} · -{action.personalExposureReductionPct}% exposure
                      {action.co2AvoidedKgPerDay > 0
                        ? ` · -${action.co2AvoidedKgPerDay} kg CO2/day`
                        : ''}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{action.description}</p>
                  <p className="mt-1.5 text-xs text-teal-800">
                    <span className="font-semibold">Direct impact:</span>{' '}
                    {action.directImpactReason}
                  </p>
                </label>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-6 lg:col-span-5">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Quantified Daily Impact
            </h3>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <span className="text-xs text-slate-600">Exposure Reduction</span>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-teal-800">
                  -{result.totalExposureReductionPct}%
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <span className="text-xs text-slate-600">CO2e Avoided / Month</span>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {result.monthlyCo2AvoidedKg} kg
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Outdoor Ambient PM2.5</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {result.ambientPm25} µg/m³
                  </span>
                </div>
                <div aria-hidden="true" className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-rose-600 transition-all duration-200"
                    style={{ width: `${Math.min(100, (result.ambientPm25 / maxBar) * 100)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Unmitigated Indoor PM2.5</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {result.baselineIndoorPm25} µg/m³
                  </span>
                </div>
                <div aria-hidden="true" className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-all duration-200"
                    style={{
                      width: `${Math.min(100, (result.baselineIndoorPm25 / maxBar) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-teal-900">
                    Your Protected Indoor PM2.5
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-teal-800">
                    {result.projectedIndoorPm25} µg/m³
                  </span>
                </div>
                <div aria-hidden="true" className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-teal-700 transition-all duration-200"
                    style={{
                      width: `${Math.min(100, (result.projectedIndoorPm25 / maxBar) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-600">
            With{' '}
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {result.activeActionsCount}
            </span>{' '}
            active habits, your household lowers indoor fine particulate load from{' '}
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {result.baselineIndoorPm25}
            </span>{' '}
            to{' '}
            <span className="font-mono font-semibold tabular-nums text-teal-800">
              {result.projectedIndoorPm25} µg/m³
            </span>{' '}
            and prevents{' '}
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {result.co2AvoidedKgPerDay} kg
            </span>{' '}
            CO2e per day.
          </div>
        </div>
      </div>
    </section>
  );
};
