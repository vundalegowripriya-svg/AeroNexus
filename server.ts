import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import {
  extractAirportForWeather,
  getKnowledgeIndexSummary,
  retrieveRelevantChunks,
} from './server/aeroNexusRag.ts';
import type { PluginFlags } from './server/aeroNexusRag.ts';
import {
  fetchLiveAircraftAroundAirport,
  gatherPilotEnrichment,
} from './server/pilotIntelligence.ts';
import type { PilotConversationContext } from './src/utils/pilotQueryParser.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getApiErrorStatus(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : 'Unexpected upstream error.';
  if (/GEMINI_API_KEY is not configured/i.test(msg)) {
    return { status: 503, message: 'AI assistance is not configured yet. Please check your API key in Settings > Secrets.' };
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
    return { status: 403, message: 'AI assistance could not authenticate. Please verify your API key in Settings > Secrets.' };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return { status: 429, message: 'AI request quota has been reached temporarily. Please try again in a moment.' };
  }
  return { status: 500, message: `AI service error: ${msg}` };
}

interface AlternativeSummary {
  id: string;
  flightNumber: string;
  airlineName: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  stops: number;
  estimatedFareUsd: number;
  seatsAvailableEstimate: number;
  aircraftType: string;
}

interface DisruptedFlightSummary {
  flightNumber: string;
  airlineName: string;
  origin: string;
  destination: string;
  status: string;
  scheduledDeparture: string;
  scheduledArrival: string;
  estimatedDeparture?: string;
  estimatedArrival?: string;
  delayMinutes?: number;
  reason?: string;
  affectedPassengers: number;
  aircraftType: string;
}

interface RecoveryAnalysisBody {
  flight: DisruptedFlightSummary;
  alternatives: AlternativeSummary[];
}

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

interface ChatBody {
  messages: ChatMessage[];
  contextSummary?: string;
}

const app = express();
app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'SkyNex' });
});

app.post('/api/agents/recovery-analysis', async (req: Request, res: Response) => {
  try {
    const body = req.body as Partial<RecoveryAnalysisBody>;
    if (!body?.flight || typeof body.flight.flightNumber !== 'string') {
      res.status(400).json({ error: 'A valid disrupted flight record is required.' });
      return;
    }

    const flight = body.flight;
    const alternatives = Array.isArray(body.alternatives) ? body.alternatives.slice(0, 10) : [];

    const ai = getGeminiClient();

    const prompt = [
      'Analyze this disrupted commercial flight and propose a coordinated SkyNex passenger recovery plan across three agents: Flight Delay Agent, Passenger Agent, and Resolution Agent.',
      '',
      'IMPORTANT DATA INTEGRITY RULES:',
      '- Never claim any ticket has been booked or confirmed.',
      '- Clearly state that recommendations require operator approval for airport operations and passenger confirmation with an airline or booking provider.',
      '- Ground all flight numbers, passenger counts, durations, and prices strictly in the JSON provided below.',
      '',
      `Disrupted Flight: ${JSON.stringify(flight)}`,
      `Available Alternative Options (simulated reference inventory): ${JSON.stringify(alternatives)}`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are the SkyNex Multi-Agent Aviation Recovery Coordinator uniting the Flight Delay Agent, Passenger Agent, and Resolution Agent. Be concise, operational, accurate, and transparent about simulated reference inventory and operator approval requirements.',
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            flightDelayAgent: {
              type: 'object',
              properties: {
                severityLevel: { type: 'string', description: 'Critical, High, Moderate, or Low' },
                summary: { type: 'string' },
                operationalRisk: { type: 'string' },
              },
              required: ['severityLevel', 'summary', 'operationalRisk'],
            },
            passengerAgent: {
              type: 'object',
              properties: {
                impactSummary: { type: 'string' },
                prioritySegments: {
                  type: 'array',
                  items: { type: 'string' },
                },
                advisoryDraft: { type: 'string' },
              },
              required: ['impactSummary', 'prioritySegments', 'advisoryDraft'],
            },
            resolutionAgent: {
              type: 'object',
              properties: {
                recommendedStrategy: { type: 'string' },
                rankedOptions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      flightNumber: { type: 'string' },
                      airlineName: { type: 'string' },
                      suitabilityLabel: { type: 'string', description: 'e.g. Best Match, Fastest Recovery, Lowest Fare, High Capacity' },
                      rationale: { type: 'string' },
                    },
                    required: ['flightNumber', 'airlineName', 'suitabilityLabel', 'rationale'],
                  },
                },
                operatorApprovalItems: {
                  type: 'array',
                  items: { type: 'string' },
                },
              },
              required: ['recommendedStrategy', 'rankedOptions', 'operatorApprovalItems'],
            },
          },
          required: ['flightDelayAgent', 'passengerAgent', 'resolutionAgent'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'The AI recovery analysis returned an empty response.' });
      return;
    }

    const parsed = JSON.parse(raw);
    res.json({
      analysis: parsed,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[recovery-analysis error]', err);
    const { status, message } = getApiErrorStatus(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/agents/chat', async (req: Request, res: Response) => {
  try {
    const body = req.body as Partial<ChatBody>;
    const messages = Array.isArray(body?.messages) ? body.messages : [];
    if (messages.length === 0) {
      res.status(400).json({ error: 'Please provide a message to send.' });
      return;
    }

    const ai = getGeminiClient();

    const formattedInput = messages.slice(-12).map((m) => {
      if (m.role === 'model') {
        return {
          type: 'model_output' as const,
          content: [{ type: 'text' as const, text: String(m.text ?? '') }],
        };
      }
      return {
        type: 'user_input' as const,
        content: [{ type: 'text' as const, text: String(m.text ?? '') }],
      };
    });

    const systemInstruction = [
      'You are the SkyNex Passenger Recovery Assistant, coordinating guidance from the Flight Delay Agent, Passenger Agent, and Resolution Agent.',
      'Help passengers and airport operators understand disruptions, compare alternative flights, explore airline fleets, and prepare rebooking plans.',
      'Always be transparent that SkyNex does not issue tickets directly — bookings are completed via the airline or authorized booking provider — and airport operational actions require operator approval.',
      body.contextSummary ? `Current SkyNex operational snapshot: ${body.contextSummary}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: formattedInput,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'The assistant returned an empty response.' });
      return;
    }

    res.json({ reply });
  } catch (err) {
    console.error('[agents-chat error]', err);
    const { status, message } = getApiErrorStatus(err);
    res.status(status).json({ error: message });
  }
});

// ---- Live Weather Proxy (Open-Meteo, no API key required) ----
function decodeWmoCode(code: number): { label: string; alert?: string } {
  if (code === 0) return { label: 'Clear Sky' };
  if (code === 1 || code === 2) return { label: 'Partly Cloudy' };
  if (code === 3) return { label: 'Overcast' };
  if (code === 45 || code === 48) return { label: 'Fog / Low Visibility', alert: 'Low Visibility Fog Advisory' };
  if (code >= 51 && code <= 57) return { label: 'Drizzle' };
  if (code >= 61 && code <= 65) return { label: 'Rain', alert: code === 65 ? 'Heavy Rain Advisory' : undefined };
  if (code >= 66 && code <= 67) return { label: 'Freezing Rain', alert: 'Icing & Freezing Rain Alert' };
  if (code >= 71 && code <= 77) return { label: 'Snow', alert: 'De-Icing Operations Possible' };
  if (code >= 80 && code <= 82) return { label: 'Rain Showers', alert: code === 82 ? 'Severe Shower Cell Alert' : undefined };
  if (code >= 85 && code <= 86) return { label: 'Snow Showers', alert: 'Winter Weather Advisory' };
  if (code >= 95) return { label: 'Thunderstorm', alert: 'Thunderstorm & Ramp Lightning Alert' };
  return { label: 'Variable Conditions' };
}

function compassDirection(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return dirs[idx];
}

app.get('/api/weather', async (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    res.status(400).json({ error: 'Valid latitude and longitude parameters are required.' });
    return;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,visibility` +
      `&hourly=precipitation_probability&forecast_hours=2&timezone=auto`;
    const upstream = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!upstream.ok) {
      res.status(502).json({ error: 'Live weather provider returned an error.' });
      return;
    }

    const payload = (await upstream.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        weather_code?: number;
        cloud_cover?: number;
        wind_speed_10m?: number;
        wind_direction_10m?: number;
        visibility?: number;
      };
      hourly?: {
        precipitation_probability?: number[];
      };
    };

    const cur = payload.current;
    if (!cur) {
      res.status(502).json({ error: 'Incomplete weather payload.' });
      return;
    }

    const code = Number(cur.weather_code ?? 0);
    const decoded = decodeWmoCode(code);
    const windSpeedKmh = Math.round(Number(cur.wind_speed_10m ?? 0));
    const windDirDeg = Math.round(Number(cur.wind_direction_10m ?? 0));
    const visMeters = Number(cur.visibility ?? 10000);
    const alerts: string[] = [];
    if (decoded.alert) alerts.push(decoded.alert);
    if (windSpeedKmh >= 42) alerts.push(`Strong Crosswind Alert (${windSpeedKmh} km/h)`);
    if (visMeters < 2000) alerts.push(`Reduced Runway Visibility (${(visMeters / 1000).toFixed(1)} km)`);

    res.json({
      source: 'live',
      updatedAt: new Date().toISOString(),
      temperatureC: Math.round(Number(cur.temperature_2m ?? 20)),
      condition: decoded.label,
      weatherCode: code,
      humidityPercent: Math.round(Number(cur.relative_humidity_2m ?? 50)),
      windSpeedKmh,
      windDirection: compassDirection(windDirDeg),
      windDirectionDeg: windDirDeg,
      visibilityKm: Number((visMeters / 1000).toFixed(1)),
      cloudCoverPercent: Math.round(Number(cur.cloud_cover ?? 20)),
      rainProbabilityPercent: Math.round(Number(payload.hourly?.precipitation_probability?.[0] ?? 0)),
      alerts,
    });
  } catch (err) {
    console.error('[weather proxy error]', err);
    res.status(503).json({ error: 'Live weather service unreachable.' });
  }
});

// ---- Live Aircraft Tracking Proxy (OpenSky Network ADS-B, honest unavailable response if rate-limited) ----
app.get('/api/aircraft/live', async (req: Request, res: Response) => {
  const code = String(req.query.airport ?? req.query.code ?? '').trim().toUpperCase();
  if (!code || !/^[A-Z]{3}$/.test(code)) {
    res.status(400).json({ error: 'A valid 3-letter IATA airport code is required (e.g., ?airport=HYD).' });
    return;
  }
  const payload = await fetchLiveAircraftAroundAirport(code);
  res.json(payload);
});

// ---- AI Flight Delay Analysis ----
app.post('/api/agents/delay-analysis', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      flight?: Record<string, unknown>;
      weatherContext?: string;
    };
    if (!body?.flight) {
      res.status(400).json({ error: 'Flight record is required.' });
      return;
    }

    const ai = getGeminiClient();
    const prompt = [
      'Analyze possible delay factors and operational impact for this flight in the SkyNex Airport Digital Twin.',
      'Clearly distinguish predictive AI estimation from confirmed airline updates.',
      `Flight: ${JSON.stringify(body.flight)}`,
      body.weatherContext ? `Airport weather context: ${body.weatherContext}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are the SkyNex AI Flight Delay Analyst. Return concise, realistic aviation operational analysis strictly grounded in provided data, never inventing live airline confirmations.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            riskLevel: { type: 'string', description: 'Low, Moderate, High, or Critical' },
            primaryFactors: { type: 'array', items: { type: 'string' } },
            explanation: { type: 'string' },
            passengerGuidance: { type: 'string' },
            confirmationNote: { type: 'string' },
          },
          required: ['riskLevel', 'primaryFactors', 'explanation', 'passengerGuidance', 'confirmationNote'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Empty AI delay analysis response.' });
      return;
    }
    res.json({ analysis: JSON.parse(raw) });
  } catch (err) {
    console.error('[delay-analysis error]', err);
    const { status, message } = getApiErrorStatus(err);
    res.status(status).json({ error: message });
  }
});

// ---- Smart AI Airport Assistant with Direct UI Actions ----
app.post('/api/agents/airport-assistant', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      query?: string;
      airportsSummary?: string;
      flightsSummary?: string;
    };
    const query = String(body?.query ?? '').trim();
    if (!query) {
      res.status(400).json({ error: 'Please enter a question for the airport assistant.' });
      return;
    }

    const ai = getGeminiClient();
    const prompt = [
      `User query: "${query}"`,
      `Available airports (code, name, city, status, alert): ${body.airportsSummary ?? ''}`,
      `Sample operational flights: ${body.flightsSummary ?? ''}`,
      '',
      'Respond concisely and return optional UI navigation actions the user can click directly inside SkyNex.',
      'Valid action types: "select_airport", "show_route", "open_weather", "open_delays", "open_terminal", "open_3d_airport", "open_world_map", "open_india_map".',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are the SkyNex Smart Airport Assistant inside the Airport Digital Twin Dashboard. Answer accurately using the provided airport/flight context, clearly label demonstration data when applicable, and suggest helpful UI actions so the user can open airports, routes, weather, terminal views, or 3D airport models in one click.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            answer: { type: 'string' },
            actions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  type: { type: 'string' },
                  airportCode: { type: 'string' },
                  destinationCode: { type: 'string' },
                },
                required: ['label', 'type'],
              },
            },
          },
          required: ['answer', 'actions'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Empty airport assistant response.' });
      return;
    }
    res.json(JSON.parse(raw));
  } catch (err) {
    console.error('[airport-assistant error]', err);
    const { status, message } = getApiErrorStatus(err);
    res.status(status).json({ error: message });
  }
});

// ---- Flight Fare Provider Status (Honest Check — No Fake Live Prices) ----
app.get('/api/fares/status', (_req: Request, res: Response) => {
  const hasAmadeus = Boolean(process.env.AMADEUS_CLIENT_ID && process.env.AMADEUS_CLIENT_SECRET);
  const hasDuffel = Boolean(process.env.DUFFEL_API_TOKEN);
  if (hasAmadeus) {
    res.json({
      liveProviderConnected: true,
      provider: 'Amadeus Self-Service (Configured)',
      mode: 'live',
      checkedAt: new Date().toISOString(),
      message: 'Authorized flight-search provider key detected.',
    });
    return;
  }
  if (hasDuffel) {
    res.json({
      liveProviderConnected: true,
      provider: 'Duffel API (Configured)',
      mode: 'live',
      checkedAt: new Date().toISOString(),
      message: 'Authorized flight-search provider key detected.',
    });
    return;
  }
  res.json({
    liveProviderConnected: false,
    provider: 'None',
    mode: 'demo',
    checkedAt: new Date().toISOString(),
    message:
      'Live flight-fare provider API is not connected (no AMADEUS or DUFFEL credentials configured). Displaying clearly labeled DEMO DATA for evaluation.',
  });
});

// ---- AI Smart Fare Analysis (Gemini Interactions API) ----
app.post('/api/agents/fare-analysis', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      route?: string;
      travelDate?: string;
      tripType?: string;
      passengers?: number;
      currency?: string;
      dataMode?: string;
      fares?: Array<Record<string, unknown>>;
      calendarSummary?: Array<Record<string, unknown>>;
      historyCount?: number;
      averageObservedFare?: number;
      lowestObservedFare?: number;
    };

    if (!body?.route || !Array.isArray(body.fares) || body.fares.length === 0) {
      res.status(400).json({ error: 'Route and retrieved fare options are required for AI fare analysis.' });
      return;
    }

    const ai = getGeminiClient();
    const prompt = [
      `Analyze flight ticket fares for route ${body.route} (${body.tripType ?? 'One-Way'}, date ${body.travelDate ?? 'selected'}, ${body.passengers ?? 1} passenger(s), currency ${body.currency ?? 'INR'}).`,
      `Data source mode: ${body.dataMode === 'live' ? 'Authorized Live Provider' : 'DEMO DATA (Live fare API not connected)'}.`,
      '',
      'STRICT DATA INTEGRITY RULES:',
      '- Base every number, airline name, flight number, date, and restriction strictly on the JSON provided below.',
      '- Clearly distinguish retrieved fares from AI commentary/estimates.',
      '- NEVER guarantee that future ticket prices will drop.',
      '- If historical observations are fewer than 3 snapshots, explicitly state that historical data is insufficient for long-term trend forecasting.',
      '',
      `Retrieved Fares: ${JSON.stringify(body.fares.slice(0, 14))}`,
      `Daily Price Calendar Sample: ${JSON.stringify((body.calendarSummary ?? []).slice(0, 15))}`,
      `Historical Snapshots Recorded: ${body.historyCount ?? 0} | Lowest Observed: ${body.lowestObservedFare ?? 'N/A'} | Average Observed: ${body.averageObservedFare ?? 'N/A'}`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are the SkyNex AI Smart Fare Analyst. Deliver crisp, transparent, B2B/passenger-grade fare intelligence grounded strictly in the provided flight fare data.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            lowestPriceSummary: { type: 'string' },
            airlineComparison: { type: 'string' },
            cabinClassComparison: { type: 'string' },
            cheaperDatesInsight: { type: 'string' },
            historicalTrendInsight: { type: 'string' },
            fareRestrictionWarnings: {
              type: 'array',
              items: { type: 'string' },
            },
            recommendation: { type: 'string' },
            dataTransparencyNote: { type: 'string' },
          },
          required: [
            'lowestPriceSummary',
            'airlineComparison',
            'cabinClassComparison',
            'cheaperDatesInsight',
            'historicalTrendInsight',
            'fareRestrictionWarnings',
            'recommendation',
            'dataTransparencyNote',
          ],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'The AI fare analysis returned an empty response.' });
      return;
    }
    res.json({ analysis: JSON.parse(raw), generatedAt: new Date().toISOString() });
  } catch (err) {
    console.error('[fare-analysis error]', err);
    const { status, message } = getApiErrorStatus(err);
    res.status(status).json({ error: message });
  }
});

// ---- AeroNexus AI Knowledge Base Index Summary (RAG Transparency) ----
app.get('/api/aeronexus-ai/knowledge', (_req: Request, res: Response) => {
  res.json(getKnowledgeIndexSummary());
});

interface AeroNexusAttachmentInput {
  name: string;
  mimeType: string;
  base64?: string;
  textContent?: string;
}

interface AeroNexusChatMessageInput {
  role: 'user' | 'model';
  text: string;
}

interface AeroNexusChatRequestBody {
  messages: AeroNexusChatMessageInput[];
  attachments?: AeroNexusAttachmentInput[];
  webSearch?: boolean;
  thinkDeeper?: boolean;
  imageMode?: boolean;
  documentMode?: boolean;
  language?: string;
  plugins?: PluginFlags;
  context?: PilotConversationContext;
  pilotMode?: boolean;
}

function sendSseEvent(res: Response, event: string, data: unknown): void {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function collectCitations(
  obj: unknown,
  seen: Set<string>,
  target: Array<{ url: string; title?: string }>,
): void {
  if (!obj || typeof obj !== 'object') return;
  const rec = obj as Record<string, unknown>;
  const annotations = rec.annotations;
  if (Array.isArray(annotations)) {
    for (const ann of annotations) {
      if (ann && typeof ann === 'object') {
        const a = ann as Record<string, unknown>;
        if (a.type === 'url_citation' && typeof a.url === 'string' && /^https?:\/\//i.test(a.url)) {
          if (!seen.has(a.url)) {
            seen.add(a.url);
            target.push({
              url: a.url,
              title: typeof a.title === 'string' && a.title.trim() ? a.title.trim() : undefined,
            });
          }
        }
      }
    }
  }
  const content = rec.content;
  if (Array.isArray(content)) {
    for (const block of content) collectCitations(block, seen, target);
  }
  const steps = rec.steps;
  if (Array.isArray(steps)) {
    for (const step of steps) collectCitations(step, seen, target);
  }
  if (rec.step && typeof rec.step === 'object') {
    collectCitations(rec.step, seen, target);
  }
  if (rec.interaction && typeof rec.interaction === 'object') {
    collectCitations(rec.interaction, seen, target);
  }
}

async function fetchLiveAirportWeatherSummary(lat: number, lon: number): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,visibility` +
      `&hourly=precipitation_probability&forecast_hours=2&timezone=auto`;
    const upstream = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!upstream.ok) return null;
    const payload = (await upstream.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        weather_code?: number;
        cloud_cover?: number;
        wind_speed_10m?: number;
        wind_direction_10m?: number;
        visibility?: number;
      };
      hourly?: { precipitation_probability?: number[] };
    };
    const cur = payload.current;
    if (!cur) return null;
    const decoded = decodeWmoCode(Number(cur.weather_code ?? 0));
    const visKm = (Number(cur.visibility ?? 10000) / 1000).toFixed(1);
    const windDir = compassDirection(Math.round(Number(cur.wind_direction_10m ?? 0)));
    return [
      `Condition: ${decoded.label}${decoded.alert ? ` (${decoded.alert})` : ''}`,
      `Temperature: ${Math.round(Number(cur.temperature_2m ?? 0))}°C`,
      `Humidity: ${Math.round(Number(cur.relative_humidity_2m ?? 0))}%`,
      `Wind: ${Math.round(Number(cur.wind_speed_10m ?? 0))} km/h ${windDir}`,
      `Visibility: ${visKm} km`,
      `Cloud cover: ${Math.round(Number(cur.cloud_cover ?? 0))}%`,
      `Rain probability (next hr): ${Math.round(Number(payload.hourly?.precipitation_probability?.[0] ?? 0))}%`,
    ].join(' | ');
  } catch {
    return null;
  }
}

// ---- AeroNexus AI Streaming Multimodal Endpoint (RAG + Web Search + Voice/Multilingual) ----
app.post('/api/aeronexus-ai/chat', async (req: Request, res: Response) => {
  const body = req.body as Partial<AeroNexusChatRequestBody>;
  const messages = Array.isArray(body?.messages) ? body.messages : [];
  if (messages.length === 0) {
    res.status(400).json({ error: 'Please provide at least one message.' });
    return;
  }

  let ai: GoogleGenAI;
  try {
    ai = getGeminiClient();
  } catch (err) {
    const { status, message } = getApiErrorStatus(err);
    res.status(status).json({ error: message });
    return;
  }

  // Establish SSE stream
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  try {
    const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 6) : [];
    const webSearch = Boolean(body.webSearch);
    const thinkDeeper = Boolean(body.thinkDeeper);
    const imageMode = Boolean(body.imageMode);
    const documentMode = Boolean(body.documentMode);
    const language = typeof body.language === 'string' && body.language.trim() ? body.language.trim() : 'auto';
    const plugins: PluginFlags = body.plugins ?? {
      digitalTwin: true,
      tickets: true,
      weather: true,
      airlines: true,
    };

    const pilotMode = Boolean(body.pilotMode);
    const prevContext: PilotConversationContext =
      body.context && typeof body.context === 'object' ? body.context : {};

    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user');
    const latestQuery = String(lastUserMessage?.text ?? '').trim();

    // 1. Real RAG retrieval + structured pilot aviation enrichment in parallel
    const ragChunks = retrieveRelevantChunks(latestQuery, 4, plugins);
    if (ragChunks.length > 0) {
      sendSseEvent(res, 'rag', {
        sources: ragChunks.map((c) => ({
          id: c.id,
          title: c.title,
          category: c.category,
          score: c.score,
          excerpt: c.content.slice(0, 220) + (c.content.length > 220 ? '…' : ''),
        })),
      });
    }

    const enrichment = await gatherPilotEnrichment(latestQuery, prevContext);
    sendSseEvent(res, 'pilot_meta', {
      updatedContext: enrichment.parsed.updatedContext,
      mapAction: enrichment.mapAction,
      expression: enrichment.expression,
      suggestions: enrichment.suggestions,
    });

    if (enrichment.weatherCards.length > 0) {
      sendSseEvent(res, 'weather_cards', { cards: enrichment.weatherCards });
      const liveCards = enrichment.weatherCards.filter((w) => w.source === 'live');
      if (liveCards.length > 0) {
        sendSseEvent(res, 'tool', {
          type: 'weather',
          label: `Live Open-Meteo · ${liveCards.map((w) => w.code).join(' & ')}`,
          detail: liveCards
            .map((w) => `${w.code}: ${w.temperatureC}°C, ${w.condition}, Wind ${w.windSpeedKmh} km/h`)
            .join(' | '),
        });
      }
    }
    if (enrichment.flightCards.length > 0) {
      sendSseEvent(res, 'flights', { flights: enrichment.flightCards });
    }
    if (enrichment.airportCard) {
      sendSseEvent(res, 'airport_card', { airport: enrichment.airportCard });
    }
    if (enrichment.airlineCard) {
      sendSseEvent(res, 'airline_card', { airline: enrichment.airlineCard });
    }
    if (enrichment.liveAircraft) {
      sendSseEvent(res, 'live_aircraft', enrichment.liveAircraft);
    }
    if (enrichment.historicalNotice) {
      sendSseEvent(res, 'historical_notice', enrichment.historicalNotice);
    }

    // 2. Fallback single-airport Open-Meteo tool call only if enrichment did not already fetch weather cards
    let liveWeatherContext = '';
    if (plugins.weather && latestQuery && enrichment.weatherCards.length === 0) {
      const targetAp = extractAirportForWeather(latestQuery);
      if (targetAp) {
        const weatherSummary = await fetchLiveAirportWeatherSummary(targetAp.lat, targetAp.lon);
        if (weatherSummary) {
          liveWeatherContext = `LIVE OPEN-METEO WEATHER for ${targetAp.city} (${targetAp.code} — ${targetAp.name}), fetched ${new Date().toISOString()}: ${weatherSummary}`;
          sendSseEvent(res, 'tool', {
            type: 'weather',
            label: `Live Open-Meteo Weather · ${targetAp.code} (${targetAp.city})`,
            detail: weatherSummary,
          });
        }
      }
    }

    // 3. Build typed multimodal conversation input for Gemini Interactions API
    const history = messages.slice(-14);
    const formattedInput = history.map((msg, idx) => {
      const isLastUser = idx === history.length - 1 && msg.role === 'user';
      if (msg.role === 'model') {
        return {
          type: 'model_output' as const,
          content: [{ type: 'text' as const, text: String(msg.text ?? '') }],
        };
      }

      const contentBlocks: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'document'; mime_type: string; data: string }
      > = [];

      if (isLastUser && attachments.length > 0) {
        for (const att of attachments) {
          const mime = String(att.mimeType ?? '').toLowerCase();
          if (mime.startsWith('image/') && att.base64) {
            contentBlocks.push({
              type: 'image',
              mime_type: mime,
              data: att.base64,
            });
          } else if (mime === 'application/pdf' && att.base64) {
            contentBlocks.push({
              type: 'document',
              mime_type: 'application/pdf',
              data: att.base64,
            });
          } else if (att.textContent) {
            contentBlocks.push({
              type: 'text',
              text: `[Attached file: ${att.name}]\n\`\`\`\n${String(att.textContent).slice(0, 24000)}\n\`\`\``,
            });
          }
        }
      }

      const textBody = String(msg.text ?? '').trim();
      if (textBody) {
        contentBlocks.push({ type: 'text', text: textBody });
      } else if (contentBlocks.length === 0) {
        contentBlocks.push({ type: 'text', text: 'Please analyze the attached content.' });
      }

      return {
        type: 'user_input' as const,
        content: contentBlocks,
      };
    });

    // 4. Construct authoritative AeroNexus AI system instruction
    const enabledPluginNames = [
      plugins.digitalTwin ? 'Airport Digital Twin Context' : null,
      plugins.tickets ? 'Flight Ticket Intelligence' : null,
      plugins.weather ? 'Live Open-Meteo Weather Tool' : null,
      plugins.airlines ? 'Airlines & Hubs Knowledge' : null,
    ].filter(Boolean);

    const languageDirective =
      language === 'auto'
        ? 'Detect the language of the user\'s message automatically and respond in that same language (supporting English, Telugu, Hindi, Tamil, Kannada, Malayalam, Spanish, French, German, Arabic, Japanese, Chinese, and others fluently).'
        : `Respond clearly and naturally in ${language}. Keep standard technical aviation/aerospace terms, IATA/ICAO codes, and AeroNexus module names recognizable.`;

    const identityInstructions = pilotMode
      ? [
          'You are AeroNexus Pilot — the friendly, knowledgeable animated anime pilot assistant embedded inside the AeroNexus / SkyNex global aviation platform.',
          'PERSONA & TONE: Warmly address the user as "Captain" (concisely, naturally — don\'t overdo it). Be crisp, helpful, safety-minded, and genuinely expert across flights, airlines, weather, airports, live tracking, aerospace, and space exploration.',
          'STRUCTURED CARDS: The UI automatically renders rich visual cards directly alongside your reply for flights, dual-location live weather, airport profiles, airline profiles, live ADS-B aircraft, and 3-month historical notices. Summarize clearly and highlight key insights, earliest/direct options, weather suitability, and follow-up suggestions without dumping huge redundant raw lists.',
        ]
      : [
          'You are AeroNexus AI — the central intelligent assistant of the AeroNexus / SkyNex global aviation, aerospace, airport technology, and space exploration platform.',
          'IDENTITY RULES (STRICT): Your name is strictly "AeroNexus AI". Never call yourself Captain NEX, never roleplay as a pilot character, and never imply you are a human.',
        ];

    const systemInstructionParts = [
      ...identityInstructions,
      'EXPERTISE: Answer deeply, accurately, and clearly about (1) AeroNexus / SkyNex project modules, architecture, and how to use every feature, (2) Aerospace engineering (aerodynamics, engines, structures, flight mechanics, avionics, rocket science, satellites, spacecraft, orbital mechanics, navigation), (3) Aviation (international & domestic airports, airlines, IATA/ICAO codes, ATC, runways, terminals, delays, operations, boarding, baggage), and (4) Space exploration (ISRO, NASA, SpaceX, Moon & Mars missions, satellites, space stations, astronomy).',
      'RESPONSE STYLE: Format cleanly with Markdown — short headings, concise bullet points, and clear structured comparisons.',
      languageDirective,
      'DATA INTEGRITY (CRITICAL): Never fabricate live flight statuses, live ADS-B coordinates/altitudes, ticket prices, or 3-month historical statistics (delays, cancellations, on-time rates). Clearly label representative route schedules as DEMO DATA when no live AMADEUS/DUFFEL provider is connected. When discussing weather, evaluate whether observed conditions could affect aviation operations without claiming a confirmed disruption unless operational data supports it. Only cite live weather values and live ADS-B tracks present in the structured data below.',
      enabledPluginNames.length > 0
        ? `ACTIVE AERONEXUS PLUGINS: ${enabledPluginNames.join(', ')}.`
        : '',
      imageMode
        ? 'IMAGE UNDERSTANDING MODE IS ACTIVE: Carefully examine any attached photo/diagram (aircraft, engine, airport, map, instrument, spacecraft, chart) and provide structured technical identification and analysis.'
        : '',
      documentMode
        ? 'DOCUMENT ANALYSIS MODE IS ACTIVE: Summarize key sections, extract technical specs, tables, metrics, risks, and action items from any attached document.'
        : '',
      thinkDeeper
        ? 'THINK DEEPER MODE IS ACTIVE: Perform thorough step-by-step engineering, operational, or scientific reasoning and present a well-structured, comprehensive explanation.'
        : '',
      enrichment.promptContextBlock
        ? `\nSTRUCTURED AVIATION DATA FOR THIS TURN:\n${enrichment.promptContextBlock}`
        : '',
      ragChunks.length > 0
        ? `\nRETRIEVED AERONEXUS KNOWLEDGE BASE (RAG CONTEXT):\n${ragChunks.map((c, i) => `[Source ${i + 1}: ${c.title}]\n${c.content}`).join('\n\n')}`
        : '',
      liveWeatherContext ? `\n${liveWeatherContext}` : '',
    ].filter(Boolean);

    const buildGroundedPilotFallback = (): string => {
      const parts: string[] = [];
      if (enrichment.flightCards.length > 0) {
        const first = enrichment.flightCards[0];
        const last = enrichment.flightCards[enrichment.flightCards.length - 1];
        const airlines = Array.from(new Set(enrichment.flightCards.map((f) => f.airlineName))).join(', ');
        parts.push(
          `Here are **${enrichment.flightCards.length} scheduled option(s)** for **${first.origin} → ${last.destination}** operated by **${airlines}** *(clearly labeled DEMO DATA — live AMADEUS/DUFFEL fare provider is not connected)*. I've also zoomed the map to your route corridor.`,
        );
      }
      if (enrichment.weatherCards.length > 0) {
        parts.push(
          enrichment.weatherCards
            .map((w) =>
              w.source === 'live'
                ? `- **${w.role} (${w.code} · ${w.city}):** ${w.temperatureC}°C, ${w.condition}, Wind ${w.windSpeedKmh} km/h ${w.windDirection}, Visibility ${w.visibilityKm} km, Rain ${w.rainProbabilityPercent}% *(Live Open-Meteo)*. ${w.suitabilitySummary}`
                : `- **${w.role} (${w.code} · ${w.city}):** ${w.suitabilitySummary}`,
            )
            .join('\n'),
        );
      }
      if (enrichment.airportCard) {
        const a = enrichment.airportCard;
        parts.push(
          `**${a.name} (${a.code} / ${a.icao})** in ${a.city}, ${a.country} — ${a.terminals.length} terminal(s), ${a.runways.length} runway(s). ${a.operationsLabel}.`,
        );
      }
      if (enrichment.airlineCard) {
        const al = enrichment.airlineCard;
        parts.push(
          `**${al.name} (${al.code})** — ${al.country}. Hubs: ${al.hubs.join(', ')}. Fleet includes: ${al.fleet.slice(0, 5).join(', ')}.`,
        );
      }
      if (enrichment.liveAircraft) {
        parts.push(enrichment.liveAircraft.message);
      }
      if (enrichment.historicalNotice) {
        parts.push(enrichment.historicalNotice.message);
      }
      if (parts.length === 0) {
        return 'Standing by, Captain! Ask me about flights between any two airports, live departure and destination weather, airlines, airport details, or airspace tracking.';
      }
      return `Captain, here is your briefing from AeroNexus Pilot:\n\n${parts.join('\n\n')}`;
    };

    const seenUrls = new Set<string>();
    const citations: Array<{ url: string; title?: string }> = [];
    let emittedText = false;

    const streamTask = async () => {
      const stream = await ai.interactions.create({
        model: 'gemini-helium',
        input: formattedInput,
        system_instruction: systemInstructionParts.join('\n\n'),
        generation_config: {
          thinking_level: thinkDeeper ? 'high' : pilotMode ? 'low' : 'medium',
        },
        ...(webSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
        stream: true,
        store: false,
      });

      for await (const event of stream as AsyncIterable<Record<string, unknown>>) {
        if (clientClosed) break;

        if (
          event.event_type === 'step.delta' &&
          event.delta &&
          typeof event.delta === 'object'
        ) {
          const delta = event.delta as Record<string, unknown>;
          if (delta.type === 'text' && typeof delta.text === 'string' && delta.text.length > 0) {
            emittedText = true;
            sendSseEvent(res, 'delta', { text: delta.text });
          }
          collectCitations(delta, seenUrls, citations);
        } else {
          collectCitations(event, seenUrls, citations);
        }
      }
    };

    try {
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        streamTask(),
        new Promise<void>((_, reject) => {
          timeoutId = setTimeout(
            () => reject(new Error('LLM_STREAM_TIMEOUT')),
            pilotMode && !thinkDeeper ? 12000 : 25000,
          );
        }),
      ]);
      if (timeoutId) clearTimeout(timeoutId);
    } catch (streamErr) {
      if (!emittedText && pilotMode) {
        const fallback = buildGroundedPilotFallback();
        emittedText = true;
        sendSseEvent(res, 'delta', { text: fallback });
      } else {
        throw streamErr;
      }
    }

    if (!clientClosed) {
      if (citations.length > 0) {
        sendSseEvent(res, 'citations', { citations });
      }
      if (!emittedText) {
        if (pilotMode) {
          sendSseEvent(res, 'delta', { text: buildGroundedPilotFallback() });
          sendSseEvent(res, 'done', { ok: true, webSearchUsed: webSearch });
        } else {
          sendSseEvent(res, 'error', { error: 'AeroNexus AI returned an empty response. Please try again.' });
        }
      } else {
        sendSseEvent(res, 'done', { ok: true, webSearchUsed: webSearch });
      }
    }
  } catch (err) {
    console.error('[aeronexus-ai/chat error]', err);
    if (!clientClosed) {
      const { message } = getApiErrorStatus(err);
      sendSseEvent(res, 'error', { error: message });
    }
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (req: Request, res: Response) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'Not found' });
          return;
        }
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SkyNex server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SkyNex server:', err);
  process.exit(1);
});
