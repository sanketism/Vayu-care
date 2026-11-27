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

export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, RateLimitBucket>();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || 'local';
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (existing.count >= maxRequests) {
      return res.status(429).json({
        error: 'Rate limit exceeded. Please wait a moment before generating another AI advisory.',
      });
    }

    existing.count += 1;
    return next();
  };
}

export function createApiApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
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
        error instanceof Error ? error.message : 'Unable to search cities right now.';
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
      if (error instanceof GeminiConfigError) {
        return res.status(503).json({ error: error.message });
      }
      const status = (error as { status?: number })?.status;
      if (status === 429) {
        return res.status(429).json({
          error: 'Gemini API rate limit reached. Please retry shortly.',
        });
      }
      if (status === 400 || status === 403) {
        return res.status(status).json({
          error: 'Gemini API rejected the request. Verify your GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      const message =
        error instanceof Error ? error.message : 'Failed to generate tailored action plan.';
      return res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/chat', aiLimiter, async (req, res) => {
    const parsed = AdvisorChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid advisor question payload.',
      });
    }

    try {
      const reply = await answerAirQualityQuestion(parsed.data);
      return res.json({
        reply,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      if (error instanceof GeminiConfigError) {
        return res.status(503).json({ error: error.message });
      }
      const status = (error as { status?: number })?.status;
      if (status === 429) {
        return res.status(429).json({
          error: 'Gemini API rate limit reached. Please retry shortly.',
        });
      }
      const message =
        error instanceof Error ? error.message : 'Failed to get AI advisor response.';
      return res.status(502).json({ error: message });
    }
  });

  return app;
}
