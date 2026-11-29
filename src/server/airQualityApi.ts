import { aggregateDailyHistory, analyzeHourlyWindows } from '../domain/airQuality';
import type {
  AirQualitySnapshot,
  HourlyAirReading,
  LocationOption,
} from '../types/airQuality';

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const AQI_CACHE_TTL_MS = 5 * 60 * 1000;
const GEO_CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

const aqiCache = new Map<string, CacheEntry<AirQualitySnapshot>>();
const geoCache = new Map<string, CacheEntry<LocationOption[]>>();

function pruneCacheIfNeeded<T>(cache: Map<string, CacheEntry<T>>): void {
  if (cache.size <= MAX_CACHE_ENTRIES) return;
  const now = Date.now();
  for (const [key, entry] of cache.entries()) {
    if (entry.expiresAt <= now) {
      cache.delete(key);
    }
  }
  if (cache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
}

interface OpenMeteoGeoResult {
  id: number;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

interface OpenMeteoAirResponse {
  timezone?: string;
  current?: {
    time: string;
    us_aqi?: number;
    european_aqi?: number;
    pm2_5?: number;
    pm10?: number;
    nitrogen_dioxide?: number;
    sulphur_dioxide?: number;
    ozone?: number;
    carbon_monoxide?: number;
    uv_index?: number;
    dust?: number;
  };
  hourly?: {
    time: string[];
    us_aqi?: (number | null)[];
    pm2_5?: (number | null)[];
    pm10?: (number | null)[];
    nitrogen_dioxide?: (number | null)[];
    ozone?: (number | null)[];
  };
}

interface OpenMeteoWeatherResponse {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    wind_speed_10m?: number;
  };
  hourly?: {
    time: string[];
    temperature_2m?: (number | null)[];
    wind_speed_10m?: (number | null)[];
  };
}

function buildOpenMeteoUrls(location: LocationOption): {
  airUrl: string;
  weatherUrl: string;
} {
  const airUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  airUrl.searchParams.set('latitude', location.latitude.toString());
  airUrl.searchParams.set('longitude', location.longitude.toString());
  airUrl.searchParams.set(
    'current',
    'us_aqi,european_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide,uv_index,dust'
  );
  airUrl.searchParams.set(
    'hourly',
    'us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone'
  );
  airUrl.searchParams.set('past_days', '7');
  airUrl.searchParams.set('forecast_days', '2');
  airUrl.searchParams.set('timezone', 'auto');

  const weatherUrl = new URL('https://api.open-meteo.com/v1/forecast');
  weatherUrl.searchParams.set('latitude', location.latitude.toString());
  weatherUrl.searchParams.set('longitude', location.longitude.toString());
  weatherUrl.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,wind_speed_10m'
  );
  weatherUrl.searchParams.set('hourly', 'temperature_2m,wind_speed_10m');
  weatherUrl.searchParams.set('forecast_days', '2');
  weatherUrl.searchParams.set('timezone', 'auto');

  return {
    airUrl: airUrl.toString(),
    weatherUrl: weatherUrl.toString(),
  };
}

function mergeHourlyReadings(
  airData: OpenMeteoAirResponse,
  weatherData: OpenMeteoWeatherResponse
): HourlyAirReading[] {
  const currentTime = airData.current?.time;
  const hourlyTimes = airData.hourly?.time ?? [];
  const weatherTimes = weatherData.hourly?.time ?? [];

  const weatherIndexByTime = new Map<string, number>();
  for (let w = 0; w < weatherTimes.length; w++) {
    weatherIndexByTime.set(weatherTimes[w], w);
  }

  let startIdx = 0;
  if (currentTime && hourlyTimes.length > 0) {
    const foundIdx = hourlyTimes.findIndex((t) => t >= currentTime);
    if (foundIdx >= 0) startIdx = foundIdx;
  }

  const endIdx = Math.min(hourlyTimes.length, startIdx + 24);
  const hourly: HourlyAirReading[] = [];

  for (let i = startIdx; i < endIdx; i++) {
    const timeKey = hourlyTimes[i];
    const wIdx = weatherIndexByTime.get(timeKey);
    const windSpeed =
      (wIdx !== undefined ? weatherData.hourly?.wind_speed_10m?.[wIdx] : undefined) ??
      weatherData.current?.wind_speed_10m ??
      0;
    const temperature =
      (wIdx !== undefined ? weatherData.hourly?.temperature_2m?.[wIdx] : undefined) ??
      weatherData.current?.temperature_2m ??
      0;

    hourly.push({
      time: timeKey,
      usAqi: Math.round(airData.hourly?.us_aqi?.[i] ?? 0),
      pm25: Number((airData.hourly?.pm2_5?.[i] ?? 0).toFixed(1)),
      pm10: Number((airData.hourly?.pm10?.[i] ?? 0).toFixed(1)),
      no2: Number((airData.hourly?.nitrogen_dioxide?.[i] ?? 0).toFixed(1)),
      o3: Number((airData.hourly?.ozone?.[i] ?? 0).toFixed(1)),
      windSpeedKmh: Number(windSpeed.toFixed(1)),
      temperatureC: Number(temperature.toFixed(1)),
    });
  }

  return hourly;
}

function buildSnapshotFromResponses(
  location: LocationOption,
  airData: OpenMeteoAirResponse,
  weatherData: OpenMeteoWeatherResponse
): AirQualitySnapshot {
  const hourly = mergeHourlyReadings(airData, weatherData);
  const dailyHistory = aggregateDailyHistory(
    airData.hourly?.time ?? [],
    airData.hourly?.us_aqi ?? [],
    airData.hourly?.pm2_5 ?? [],
    airData.current?.time
  );
  const windowAnalysis = analyzeHourlyWindows(hourly);

  return {
    location: {
      ...location,
      timezone: airData.timezone ?? location.timezone,
    },
    current: {
      observedAt: airData.current?.time ?? new Date().toISOString(),
      usAqi: Math.round(airData.current?.us_aqi ?? hourly[0]?.usAqi ?? 0),
      europeanAqi: Math.round(airData.current?.european_aqi ?? 0),
      pm25: Number((airData.current?.pm2_5 ?? hourly[0]?.pm25 ?? 0).toFixed(1)),
      pm10: Number((airData.current?.pm10 ?? hourly[0]?.pm10 ?? 0).toFixed(1)),
      no2: Number((airData.current?.nitrogen_dioxide ?? 0).toFixed(1)),
      so2: Number((airData.current?.sulphur_dioxide ?? 0).toFixed(1)),
      o3: Number((airData.current?.ozone ?? 0).toFixed(1)),
      co: Number((airData.current?.carbon_monoxide ?? 0).toFixed(1)),
      uvIndex: Number((airData.current?.uv_index ?? 0).toFixed(1)),
      dust: Number((airData.current?.dust ?? 0).toFixed(1)),
      temperatureC: Number((weatherData.current?.temperature_2m ?? 0).toFixed(1)),
      humidityPct: Math.round(weatherData.current?.relative_humidity_2m ?? 0),
      windSpeedKmh: Number((weatherData.current?.wind_speed_10m ?? 0).toFixed(1)),
    },
    hourly,
    dailyHistory,
    bestVentilationWindow: windowAnalysis.bestVentilationWindow,
    peakSmogWindow: windowAnalysis.peakSmogWindow,
    winterInversionRisk: windowAnalysis.winterInversionRisk,
    fetchedAt: new Date().toISOString(),
    source: 'Open-Meteo CAMS Air Quality & Meteorological Telemetry',
  };
}

/** Searches global cities via Open-Meteo Geocoding API with 15-minute TTL caching. */
export async function searchCities(query: string): Promise<LocationOption[]> {
  const normalized = query.trim().toLowerCase();
  const cached = geoCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', query.trim());
  url.searchParams.set('count', '6');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const response = await fetch(url.toString(), {
    signal: AbortSignal.timeout(7000),
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Geocoding service responded with status ${response.status}`);
  }

  const data = (await response.json()) as { results?: OpenMeteoGeoResult[] };
  const mapped: LocationOption[] = (data.results ?? []).map((item) => ({
    id: `${item.id}`,
    name: item.name,
    admin1: item.admin1,
    country: item.country ?? 'Unknown',
    latitude: item.latitude,
    longitude: item.longitude,
    timezone: item.timezone,
  }));

  pruneCacheIfNeeded(geoCache);
  geoCache.set(normalized, {
    expiresAt: Date.now() + GEO_CACHE_TTL_MS,
    value: mapped,
  });

  return mapped;
}

/** Fetches merged real-time air quality, 7-day history, and meteorological telemetry with 5-minute TTL caching. */
export async function fetchAirQualitySnapshot(
  location: LocationOption
): Promise<AirQualitySnapshot> {
  const cacheKey = `${location.latitude.toFixed(2)},${location.longitude.toFixed(2)}`;
  const cached = aqiCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      ...cached.value,
      location,
    };
  }

  const { airUrl, weatherUrl } = buildOpenMeteoUrls(location);
  const [airRes, weatherRes] = await Promise.all([
    fetch(airUrl, {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: 'application/json' },
    }),
    fetch(weatherUrl, {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: 'application/json' },
    }),
  ]);

  if (!airRes.ok) {
    throw new Error(`Air quality service returned status ${airRes.status}`);
  }

  const airData = (await airRes.json()) as OpenMeteoAirResponse;
  const weatherData: OpenMeteoWeatherResponse = weatherRes.ok
    ? ((await weatherRes.json()) as OpenMeteoWeatherResponse)
    : {};

  const snapshot = buildSnapshotFromResponses(location, airData, weatherData);

  pruneCacheIfNeeded(aqiCache);
  aqiCache.set(cacheKey, {
    expiresAt: Date.now() + AQI_CACHE_TTL_MS,
    value: snapshot,
  });

  return snapshot;
}
