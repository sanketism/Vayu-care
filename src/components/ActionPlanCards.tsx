import React from 'react';
import type { TailoredActionPlan } from '../types/airQuality';

const PRIORITY_LABEL: Record<'essential' | 'recommended' | 'optional', string> = {
  essential: 'Essential',
  recommended: 'Recommended',
  optional: 'Optional',
};

const COST_LABEL: Record<'free' | 'low_cost' | 'equipment', string> = {
  free: 'No-cost habit',
  low_cost: 'Low-cost DIY',
  equipment: 'Equipment',
};

interface ActionPlanCardsProps {
  plan: TailoredActionPlan;
}

/** Renders the structured daily routine, indoor air hacks, and sustainable alternatives from Gemini. */
export const ActionPlanCards: React.FC<ActionPlanCardsProps> = ({ plan }) => {
  return (
    <div aria-live="polite" className="mt-6 space-y-8">
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
        <h3 className="font-display text-lg font-semibold text-slate-900">
          {plan.headline}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
          {plan.riskSummary}
        </p>
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 text-xs sm:grid-cols-2">
          <div>
            <span className="font-semibold text-slate-900">Mask Guidance:</span>{' '}
            <span className="text-slate-700">{plan.maskGuidance}</span>
          </div>
          <div>
            <span className="font-semibold text-slate-900">
              Ventilation Directive:
            </span>{' '}
            <span className="text-slate-700">{plan.ventilationDirective}</span>
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-display text-base font-semibold text-slate-900">
          01. Low-Emission Daily Routine
        </h3>
        <div className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200">
          {plan.dailyRoutine.map((step, idx) => (
            <div
              key={`${step.timeWindow}-${idx}`}
              className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-12 sm:items-start"
            >
              <div className="sm:col-span-3">
                <div className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                  {step.timeWindow}
                </div>
                <div className="mt-0.5 text-xs text-slate-600">
                  {PRIORITY_LABEL[step.priority]} · {step.activity}
                </div>
              </div>
              <div className="sm:col-span-5 text-sm text-slate-800">
                {step.recommendation}
              </div>
              <div className="sm:col-span-4 text-xs text-teal-800">
                <span className="font-semibold">Direct impact:</span>{' '}
                {step.directImpact}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="font-display text-base font-semibold text-slate-900">
          02. Indoor Air Quality Hacks
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
          {plan.indoorHacks.map((hack, idx) => (
            <div
              key={`${hack.title}-${idx}`}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4"
            >
              <div>
                <div className="text-xs text-slate-600">
                  {COST_LABEL[hack.costTier]} ·{' '}
                  <span className="font-mono tabular-nums font-semibold text-teal-800">
                    -{hack.estimatedPm25DropPct}% indoor PM2.5
                  </span>
                </div>
                <h4 className="mt-1.5 font-display text-sm font-semibold text-slate-900">
                  {hack.title}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                  {hack.howTo}
                </p>
              </div>
              <p className="mt-3 border-t border-slate-200 pt-2.5 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Why it works:</span>{' '}
                {hack.directImpact}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="font-display text-base font-semibold text-slate-900">
          03. Sustainable Community Alternatives
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
          {plan.sustainableAlternatives.map((alt, idx) => (
            <div
              key={`${alt.lowEmissionSwap}-${idx}`}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4"
            >
              <div>
                <div className="text-xs text-slate-600">
                  Replace: {alt.currentHabit}
                </div>
                <h4 className="mt-1.5 font-display text-sm font-semibold text-slate-900">
                  {alt.lowEmissionSwap}
                </h4>
                <p className="mt-2 text-xs text-teal-800">
                  <span className="font-semibold">Direct impact:</span>{' '}
                  {alt.directImpact}
                </p>
              </div>
              <p className="mt-3 border-t border-slate-200 pt-2.5 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  Community effect:
                </span>{' '}
                {alt.communityBenefit}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-4 text-sm text-slate-800">
        <span className="font-semibold text-teal-950">Direct Impact Summary:</span>{' '}
        {plan.impactExplanation}
      </div>
    </div>
  );
};
