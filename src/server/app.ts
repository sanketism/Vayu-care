import express, { type NextFunction, type Request, type Response } from 'express';
import { fetchAirQualitySnapshot, searchCities } from './airQualityApi';
import {
  answerAirQualityQuestion,
  GeminiConfigError,
  generateTailoredActionPlan,
} from './geminiService';
import {
  ActionPlanRequestSchema,
  AdvisorChatRequestSchema,
  CitySearchQuerySchema,
  CoordinatesQuerySchema,
} from './validation';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const MAX_RATE_LIMIT_BUCKETS = 1000;

/** Extracts an HTTP status code from unknown thrown errors without unsafe casts. */
function extractErrorStatus(error: unknown): number | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof error.status === 'number'
  ) {
    return error.status;
  }
  return undefined;
}

/** Shared Express error responder for Gemini-backed AI routes. */
function handleAiRouteError(
  res: Response,
  error: unknown,
  fallbackMessage: string
) {
  if (error instanceof GeminiConfigError) {
    return res.status(503).json({ error: error.message });
  }
  const status = extractErrorStatus(error);
  if (status === 429) {
    return res.status(429).json({
      error: 'Gemini API rate limit reached. Please retry shortly.',
    });
  }
  if (status === 400 || status === 403) {
    return res.status(status).json({
      error:
        'Gemini API rejected the request. Verify your GEMINI_API_KEY in Settings > Secrets.',
    });
  }
  const message = error instanceof Error ? error.message : fallbackMessage;
  return res.status(502).json({ error: message });
}

/** Removes expired IP buckets to prevent unbounded memory growth under sustained traffic. */
function pruneExpiredBuckets(
  buckets: Map<string, RateLimitBucket>,
  now: number
): void {
  for (const [bucketKey, bucket] of buckets.entries()) {
    if (bucket.resetAt <= now) {
      buckets.delete(bucketKey);
    }
  }
}

/**
 * Creates a sliding-window in-memory rate limiter middleware keyed by client IP.
 */
export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, RateLimitBucket>();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || 'local';
    const now = Date.now();

    if (buckets.size >= MAX_RATE_LIMIT_BUCKETS) {
      pruneExpiredBuckets(buckets, now);
      if (buckets.size >= MAX_RATE_LIMIT_BUCKETS) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey) buckets.delete(oldestKey);
      }
    }

    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (existing.count >= maxRequests) {
      return res.status(429).json({
        error:
          'Rate limit exceeded. Please wait a moment before generating another AI advisory.',
      });
    }

    existing.count += 1;
    return next();
  };
}

/** Creates and configures the VayuCare Express API application with validation and security headers. */
export function createApiApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(self)'
    );
    next();
  });

  const aiLimiter = createRateLimiter(25, 60 * 1000);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/locations/search', async (req, res) => {
    const parsed = CitySearchQuerySchema.safeParse({ q: req.query.q });
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid city search query.',
      });
    }

    try {
      const results = await searchCities(parsed.data.q);
      return res.json({ results });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to search cities right now.';
      return res.status(502).json({ error: message });
    }
  });

  app.get('/api/air-quality', async (req, res) => {
    const parsed = CoordinatesQuerySchema.safeParse({
      lat: req.query.lat,
      lon: req.query.lon,
      name: req.query.name,
      country: req.query.country,
      admin1: req.query.admin1,
      timezone: req.query.timezone,
    });

    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid location coordinates.',
      });
    }

    const { lat, lon, name, country, admin1, timezone } = parsed.data;
    try {
      const snapshot = await fetchAirQualitySnapshot({
        id: `${lat.toFixed(3)},${lon.toFixed(3)}`,
        name: name || 'Selected Location',
        country: country || 'Local Sensor Grid',
        admin1,
        latitude: lat,
        longitude: lon,
        timezone,
      });
      return res.json(snapshot);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to fetch real-time air quality telemetry.';
      return res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/action-plan', aiLimiter, async (req, res) => {
    const parsed = ActionPlanRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid action plan payload.',
      });
    }

    try {
      const plan = await generateTailoredActionPlan(parsed.data);
      return res.json(plan);
    } catch (error) {
      return handleAiRouteError(
        res,
        error,
        'Failed to generate tailored action plan.'
      );
    }
  });

  app.post('/api/ai/chat', aiLimiter, async (req, res) => {
    const parsed = AdvisorChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error:
          parsed.error.issues[0]?.message ?? 'Invalid advisor question payload.',
      });
    }

    try {
      const reply = await answerAirQualityQuestion(parsed.data);
      return res.json({
        reply,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      return handleAiRouteError(
        res,
        error,
        'Failed to get AI advisor response.'
      );
    }
  });

  return app;
}
