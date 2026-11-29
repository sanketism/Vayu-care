# VayuCare — Urban Air Quality & Winter Smog Assistant

> **Hack2Skill Virtual Prompt War — Challenge 6: Urban Air Quality Assistant**

VayuCare is a full-stack, GenAI-powered web application that helps urban families and communities navigate severe winter smog and urban air pollution. It combines real-time atmospheric telemetry with household context modeling and server-side Google Gemini (`gemini-4-hydrogen`) intelligence to deliver actionable low-emission daily routines, indoor air quality hacks, sustainable alternatives, and quantified exposure/emissions impact.

---

## 1. Chosen Vertical & Persona

- **Vertical:** Urban Families & Sensitive Households (children, elderly adults, asthma/COPD patients, pregnant family members, and daily commuters).
- **Core Problem:** During winter thermal inversions, ground-level PM2.5 and NO2 spike sharply in the early morning and late evening, trapping toxic smog inside and outside homes. Generic AQI numbers do not tell families *when* it is safest to ventilate, *how* to lower indoor PM2.5 on a budget, or *how much* difference their daily commute and cooking choices make.

---

## 2. Approach & Logical Decision-Making

1. **Real-Time Atmospheric Telemetry, 7-Day Trend & Inversion Detection (`src/server/airQualityApi.ts` & `src/domain/airQuality.ts`):**
   - Fetches live hourly, 7-day historical (`past_days=7`), and forecast readings (`US AQI`, `European AQI`, `PM2.5`, `PM10`, `NO2`, `SO2`, `O3`, `CO`, plus temperature, humidity, and wind speed) from Open-Meteo CAMS Air Quality and Meteorological APIs.
   - Visualizes 7-day daily average/peak AQI and PM2.5 patterns via Recharts (`SevenDayTrendChart.tsx`) with an accessible data table toggle.
   - Automatically computes the **Safest 3-Hour Ventilation Window** and **Peak Smog Trap Window** across the next 24 hours, plus **Winter Thermal Inversion Risk** (`low` / `moderate` / `high`) from diurnal PM2.5 swing and wind dispersion.
   - Dispatches browser notifications through the custom Workbox service worker (`src/sw.ts`) whenever local air quality drops below the user's Healthy threshold (`US AQI > 50`, configurable).
2. **Deterministic Household Exposure Risk Engine (`calculateHouseholdRiskScore`):**
   - Computes a `0–100` Household Exposure Risk Index from ambient AQI/PM2.5, biological vulnerability, commute mode (e.g., open-air two-wheeler vs. metro), home filtration setup, cooking fuel, and daily outdoor duration.
3. **Structured GenAI Action Planning (`src/server/geminiService.ts`):**
   - Uses `@google/genai` (`gemini-4-hydrogen`) with strict JSON `responseSchema` to generate:
     - **Low-Emission Daily Routine:** Time-slotted actions synchronized with the city's safest ventilation window and peak smog alerts.
     - **Indoor Air Quality Hacks:** Practical, cost-tiered interventions (e.g., DIY Corsi-Rosenthal box, damp mopping, window draft sealing, kitchen exhaust scheduling) with estimated indoor PM2.5 drop percentages.
     - **Sustainable Alternatives:** Tailored commute and home-energy swaps explaining both direct household exposure benefits and neighborhood air benefits.
     - **Direct Impact Summary** & **Contextual Multi-Turn AI Advisor Chat** grounded in live station readings.
4. **Interactive Choice & Emissions Impact Simulator (`ImpactSimulator.tsx`):**
   - Lets households toggle daily actions and immediately view multiplicative indoor PM2.5 reduction (`µg/m³`), personal exposure reduction (`%`), and daily/monthly CO2e avoided (`kg`).
   - Includes a one-click **Copy Family Bulletin** generator for neighborhood/school/RWA sharing.

---

## 3. Architecture & Code Quality

```text
├── server.ts                       # Express + Vite / static server entry point on port 3000
├── src/
│   ├── types/airQuality.ts         # Shared TypeScript domain contracts
│   ├── domain/                     # Modular pure AQI, analytics, risk, impact & formatting logic
│   ├── hooks/                      # Custom hooks (useAirQualitySession, useCitySearch, PWA & online)
│   ├── server/
│   │   ├── app.ts                  # Express routes, security headers, bounded rate limiter
│   │   ├── validation.ts           # Zod request & Gemini output schemas
│   │   ├── airQualityApi.ts        # Allowlisted Open-Meteo proxy with TTL caching
│   │   ├── geminiService.ts        # Server-side @google/genai structured & chat integration
│   │   └── viteDevSetup.ts         # Isolated Vite dev middleware setup
│   ├── sw.ts                       # Workbox service worker & Notification API alerts
│   ├── components/                 # Accessible, modular React UI components + ErrorBoundary
│   └── App.tsx                     # Root client composition
└── tests/                          # Vitest unit, validation, API, PWA, & accessibility tests
```

---

## 4. Security, Efficiency, Core Web Vitals & Accessibility Highlights

- **Code Quality & Static Analysis:**
  - Enforced via `npm run lint` (`tsc --noEmit && oxlint -c .oxlintrc.json`) with strict `typescript`, `react`, `jsx-a11y`, and `unicorn` rules (`no-explicit-any`, `no-non-null-assertion`, `rules-of-hooks`, exhaustive cleanup, and immutable sorting).
- **Security:**
  - `GEMINI_API_KEY` stays strictly server-side (`process.env.GEMINI_API_KEY`), never exposed to client bundles.
  - All API payloads and query parameters are validated with `zod` (`src/server/validation.ts`), preventing malformed coordinates, oversized payloads (`100kb` JSON limit), and injection vectors.
  - Outbound API requests use fixed HTTPS Open-Meteo hostnames with `AbortSignal.timeout` (SSRF-safe).
  - Security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `x-powered-by` disabled) and per-IP sliding-window rate limiting on `/api/ai/*`.
- **Efficiency, Core Web Vitals & Offline PWA Resilience:**
  - **LCP / INP / CLS Optimization:** Code-splits the heavy Recharts bundle (`SevenDayTrendChart`) via `React.lazy` + `<Suspense>` with a fixed-height (`h-[372px]`) skeleton fallback to preserve zero Cumulative Layout Shift (`CLS = 0`) and fast initial interactivity.
  - Server-side TTL caching (5 minutes for AQI telemetry, 15 minutes for geocoding) minimizes redundant upstream calls.
  - Debounced city search with `AbortController` cancellation on the client.
  - Installable **Progressive Web App** (`manifest.json` + Workbox service worker via `vite-plugin-pwa`) with `NetworkFirst` runtime caching on `/api/air-quality` and `/api/locations/search`, precached app shell assets, an in-app install button (`PWAInstallButton`), and `localStorage` fallback persistence so families in unstable-connection areas can still inspect saved telemetry, risk scores, action plans, and the Impact Simulator offline.
- **Accessibility (WCAG 2.1 AA — 100% Target):**
  - Sequential heading hierarchy (`<h1>` → `<h2>` without skipped levels), semantic landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`), skip-to-content link, and `aria-live="polite"` telemetry & AI status regions.
  - High-contrast foreground tokens (`slate-600`/`slate-700`/`slate-900` providing >= 7.2:1 contrast on light surfaces), accessible `<label htmlFor>` associations, `<caption className="sr-only">` and `scope="col"` on all data tables, modal focus management, keyboard-navigable SVG forecast bars, and an ARIA-compliant city autocomplete listbox.
  - Never signals air quality severity by hue alone—always pairs color with explicit text labels and icons, respects `prefers-reduced-motion`, and enforces tabular numerals (`tabular-nums`).

---

## 5. Assumptions Made

- **Baseline Indoor Infiltration:** In unmitigated winter urban homes without HEPA filtration, indoor PM2.5 infiltration is modeled at `0.72 × ambient PM2.5` based on standard residential air-exchange literature; toggling indoor interventions applies multiplicative reductions capped realistically.
- **Live Telemetry Source:** Open-Meteo CAMS Air Quality provides reliable global hourly forecasts and near-real-time readings without requiring users to configure third-party weather API keys.
- **Medical Disclaimer:** VayuCare provides environmental health guidance and is not a substitute for clinical medical advice during acute respiratory distress.

---

## 6. Local Setup, Build & Testing

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set `GEMINI_API_KEY`.
3. **Run automated unit & integration tests:**
   ```bash
   npm test
   ```
4. **Type-check and build:**
   ```bash
   npm run lint
   npm run build
   ```
5. **Start the application:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.
