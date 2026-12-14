import 'dotenv/config';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

let rateLimitedUntilMs = 0;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface CachedWeather {
  data: {
    region: string;
    condition: string;
    temperatureC: number;
    windKmh: number;
    snowfallCmPerHr: number;
    intensityMult: number;
    windMult: number;
    summary: string;
    sources: Array<{ title: string; uri: string }>;
    fetchedAtMs: number;
    isLive: boolean;
    weatherWarning?: string | null;
  };
  expiresAtMs: number;
}

const SNOWY_REGIONS = [
  'Sapporo, Japan',
  'Zermatt, Switzerland',
  'Tromsø, Norway',
  'Banff, Canada',
  'Reykjavik, Iceland',
];

const weatherCache = new Map<string, CachedWeather>();
const CACHE_TTL_MS = 10 * 60 * 1000;

function extractJsonBlock(text: string): Record<string, unknown> | null {
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function buildFallbackWeather(region: string): CachedWeather['data'] {
  const hour = new Date().getHours();
  const coldWave = Math.sin((hour / 24) * Math.PI * 2);
  const temperatureC = Number((-6 + coldWave * 3).toFixed(1));
  const windKmh = Math.round(18 + Math.abs(coldWave) * 14);
  const snowfallCmPerHr = Number((1.4 + Math.max(0, coldWave) * 1.8).toFixed(1));
  const intensityMult = Number(
    Math.max(0.65, Math.min(1.65, 0.85 + snowfallCmPerHr * 0.22)).toFixed(2)
  );
  const windMult = Number(Math.max(0.7, Math.min(1.75, 0.75 + windKmh / 42)).toFixed(2));
  const weatherWarning =
    snowfallCmPerHr >= 2.2
      ? 'Severe Blizzard Gusts Ahead'
      : windKmh >= 24
      ? 'Strong Crosswind Gusts Incoming'
      : null;
  return {
    region,
    condition: snowfallCmPerHr > 2.2 ? 'Heavy Snow Showers' : 'Crisp Alpine Flurries',
    temperatureC,
    windKmh,
    snowfallCmPerHr,
    intensityMult,
    windMult,
    summary: `Seasonal winter forecast for ${region} with steady powder and crisp mountain gusts.`,
    sources: [],
    fetchedAtMs: Date.now(),
    isLive: false,
    weatherWarning,
  };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.get('/api/weather-forecast', async (req, res) => {
    const requested = typeof req.query.region === 'string' ? req.query.region.trim() : '';
    const region =
      requested && requested.length <= 64
        ? requested
        : SNOWY_REGIONS[new Date().getHours() % SNOWY_REGIONS.length];

    const now = Date.now();
    const cached = weatherCache.get(region);
    if (cached && cached.expiresAtMs > now && req.query.force !== '1') {
      res.json(cached.data);
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || now < rateLimitedUntilMs) {
      const fallback = buildFallbackWeather(region);
      weatherCache.set(region, { data: fallback, expiresAtMs: now + CACHE_TTL_MS });
      res.json(fallback);
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = `Look up the current real-world weather right now in ${region}.
Return ONLY a single JSON object (no markdown fences) with these exact keys:
{
  "condition": short weather phrase like "Light Snow" or "Clear Cold" or "Snow Squall",
  "temperatureC": number (degrees Celsius),
  "windKmh": number (wind speed in km/h),
  "snowfallCmPerHr": number (estimated cm/hr snow intensity, 0 if not currently snowing, 0.5-5 if snowing),
  "summary": one concise friendly sentence summarizing current conditions in ${region}
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const rawText = response.text || '';
      const parsed = extractJsonBlock(rawText);

      const candidate = response.candidates?.[0];
      const chunks = candidate?.groundingMetadata?.groundingChunks || [];
      const sources: Array<{ title: string; uri: string }> = [];
      for (const ch of chunks) {
        if (ch.web?.uri) {
          sources.push({
            title: ch.web.title || ch.web.uri,
            uri: ch.web.uri,
          });
        }
      }

      const temperatureC = clampNum(parsed?.temperatureC, -45, 35, -4);
      const windKmh = Math.round(clampNum(parsed?.windKmh, 0, 120, 16));
      const snowfallCmPerHr = Number(clampNum(parsed?.snowfallCmPerHr, 0, 10, 1.2).toFixed(1));
      const condition =
        typeof parsed?.condition === 'string' && parsed.condition.trim()
          ? parsed.condition.trim().slice(0, 48)
          : 'Winter Breeze';
      const summary =
        typeof parsed?.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim().slice(0, 180)
          : `Live weather conditions in ${region}: ${condition}, ${temperatureC}°C, wind ${windKmh} km/h.`;

      const intensityMult = Number(
        Math.max(0.55, Math.min(1.85, 0.75 + snowfallCmPerHr * 0.24)).toFixed(2)
      );
      const windMult = Number(Math.max(0.6, Math.min(1.85, 0.65 + windKmh / 38)).toFixed(2));

      const condLower = condition.toLowerCase();
      const weatherWarning =
        snowfallCmPerHr >= 2.2 || condLower.includes('blizzard') || condLower.includes('squall')
          ? `Incoming Storm: ${condition} (${windKmh} km/h)`
          : windKmh >= 26 || condLower.includes('gale') || condLower.includes('wind')
          ? `Extreme Wind Gusts (${windKmh} km/h) Ahead`
          : null;

      const data: CachedWeather['data'] = {
        region,
        condition,
        temperatureC,
        windKmh,
        snowfallCmPerHr,
        intensityMult,
        windMult,
        summary,
        sources: sources.slice(0, 4),
        fetchedAtMs: now,
        isLive: true,
        weatherWarning,
      };

      weatherCache.set(region, { data, expiresAtMs: now + CACHE_TTL_MS });
      res.json(data);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const isQuota =
        errMsg.includes('429') ||
        errMsg.includes('RESOURCE_EXHAUSTED') ||
        errMsg.toLowerCase().includes('quota');
      if (isQuota) {
        rateLimitedUntilMs = Date.now() + 15 * 60 * 1000;
        console.warn('Gemini weather quota paused for 15m; serving seasonal weather fallback.');
      } else {
        console.warn('Weather forecast lookup unavailable, using seasonal fallback:', errMsg);
      }
      const fallback = buildFallbackWeather(region);
      weatherCache.set(region, {
        data: fallback,
        expiresAtMs: now + (isQuota ? 15 * 60 * 1000 : 120_000),
      });
      res.json(fallback);
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Snowdrift Lane server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
