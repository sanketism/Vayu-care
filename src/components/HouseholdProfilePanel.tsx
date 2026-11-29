import { ShieldAlert, ShieldCheck } from 'lucide-react';
import React from 'react';
import { calculateHouseholdRiskScore } from '../domain/airQuality';
import type {
  CommuteMode,
  CookingFuel,
  HomeVentilation,
  HouseholdProfile,
  HouseholdVulnerability,
} from '../types/airQuality';

interface HouseholdProfilePanelProps {
  profile: HouseholdProfile;
  onChange: (next: HouseholdProfile) => void;
  currentUsAqi: number;
  currentPm25: number;
}

export const HouseholdProfilePanel: React.FC<HouseholdProfilePanelProps> = ({
  profile,
  onChange,
  currentUsAqi,
  currentPm25,
}) => {
  const risk = calculateHouseholdRiskScore(currentUsAqi, currentPm25, profile);

  const tierStyles: Record<typeof risk.tier, string> = {
    Low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Elevated: 'bg-amber-50 text-amber-800 border-amber-200',
    High: 'bg-orange-50 text-orange-800 border-orange-200',
    Critical: 'bg-rose-50 text-rose-900 border-rose-200',
  };

  const updateField = <K extends keyof HouseholdProfile>(
    field: K,
    value: HouseholdProfile[K]
  ) => {
    onChange({ ...profile, [field]: value });
  };

  return (
    <section
      id="household-profile"
      aria-labelledby="household-profile-heading"
      className="rounded-xl border border-slate-200 bg-white p-6"
    >
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2
            id="household-profile-heading"
            className="font-display text-xl font-semibold text-slate-900"
          >
            Household Context &amp; Vulnerability Profile
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Tailors exposure risk scoring, mask guidance, and Gemini routine planning to your family.
          </p>
        </div>

        <div
          aria-live="polite"
          className={`flex items-center gap-3 rounded-lg border px-4 py-2.5 ${tierStyles[risk.tier]}`}
        >
          {risk.tier === 'Low' ? (
            <ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0" />
          ) : (
            <ShieldAlert aria-hidden="true" className="h-5 w-5 shrink-0" />
          )}
          <div>
            <div className="text-xs font-medium">
              Household Exposure Risk: {risk.tier} ({' '}
              <span className="font-mono tabular-nums font-semibold">
                {risk.score}/100
              </span>{' '}
              )
            </div>
            <div className="text-xs opacity-90">{risk.reason}</div>
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label
            htmlFor="vuln-select"
            className="block text-xs font-medium text-slate-700"
          >
            Sensitive Group in Home
          </label>
          <select
            id="vuln-select"
            value={profile.vulnerability}
            onChange={(e) =>
              updateField(
                'vulnerability',
                e.target.value as HouseholdVulnerability
              )
            }
            className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
          >
            <option value="children">Infants / School Kids</option>
            <option value="asthma_respiratory">Asthma / COPD / Respiratory</option>
            <option value="elderly">Elderly Adults (65+)</option>
            <option value="pregnant">Pregnant Household Member</option>
            <option value="general">General Healthy Adults</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="commute-select"
            className="block text-xs font-medium text-slate-700"
          >
            Primary Commute Mode
          </label>
          <select
            id="commute-select"
            value={profile.commuteMode}
            onChange={(e) =>
              updateField('commuteMode', e.target.value as CommuteMode)
            }
            className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
          >
            <option value="public_transit">Metro / Bus Transit</option>
            <option value="car_petrol">Petrol / Diesel Car</option>
            <option value="two_wheeler">Two-Wheeler / Scooter</option>
            <option value="walk_cycle">Walking / Cycling</option>
            <option value="work_from_home">Work / Study From Home</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="home-setup-select"
            className="block text-xs font-medium text-slate-700"
          >
            Indoor Air Setup
          </label>
          <select
            id="home-setup-select"
            value={profile.homeSetup}
            onChange={(e) =>
              updateField('homeSetup', e.target.value as HomeVentilation)
            }
            className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
          >
            <option value="cross_ventilation">Windows / Cross-Ventilation Only</option>
            <option value="hepa_purifier">HEPA Purifier Installed</option>
            <option value="ac_recirculate">AC Recirculation Mode</option>
            <option value="drafty_windows">Drafty Windows / No Filter</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="cooking-select"
            className="block text-xs font-medium text-slate-700"
          >
            Cooking &amp; Heating Fuel
          </label>
          <select
            id="cooking-select"
            value={profile.cookingFuel}
            onChange={(e) =>
              updateField('cookingFuel', e.target.value as CookingFuel)
            }
            className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
          >
            <option value="lpg_piped_gas">LPG / Piped Natural Gas</option>
            <option value="induction_electric">Induction / Electric</option>
            <option value="biomass_wood">Wood / Biomass / Coal</option>
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="outdoor-minutes-range"
              className="text-xs font-medium text-slate-700"
            >
              Outdoor Time / Day
            </label>
            <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
              {profile.outdoorMinutesPerDay} min
            </span>
          </div>
          <input
            id="outdoor-minutes-range"
            type="range"
            min={10}
            max={240}
            step={10}
            value={profile.outdoorMinutesPerDay}
            aria-valuetext={`${profile.outdoorMinutesPerDay} minutes per day`}
            onChange={(e) =>
              updateField('outdoorMinutesPerDay', Number(e.target.value))
            }
            className="mt-3.5 h-2 w-full cursor-pointer accent-teal-700"
          />
          <div className="mt-1 flex justify-between text-[11px] text-slate-600">
            <span>10m</span>
            <span>Family of {profile.householdSize}</span>
            <span>4h</span>
          </div>
        </div>
      </div>
    </section>
  );
};
