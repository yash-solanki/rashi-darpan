import type {
  AiQuotaResponse,
  AskAiRequest,
  AskAiResponse,
  AstrologySystem,
  CalculateChartRequest,
  CalculateChartResponse,
  ChartSummary,
  CityDto,
  CitySearchResponse,
  LocaleCode,
  MatchRequest,
  MatchResponse,
  SignGuideResponse,
} from "../types/astro";

// Use relative /api paths when VITE_API_BASE_URL is unset so Vite dev proxy
// and single-origin tunnels (e.g. ngrok) avoid mixed-content or CORS errors.
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, "") ?? "";

export class ApiClientError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
  }
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { message?: string };
    if (data.message) {
      return data.message;
    }
  } catch {
    // Ignore invalid JSON error responses.
  }
  return `Request failed (${response.status})`;
}

export async function searchCities(
  query: string,
  limit = 8,
  signal?: AbortSignal
): Promise<CityDto[]> {
  const params = new URLSearchParams({ q: query, limit: String(limit) });
  const response = await fetch(`${API_BASE_URL}/api/v1/cities?${params.toString()}`, {
    signal,
  });
  if (!response.ok) {
    throw new ApiClientError(await readErrorMessage(response), response.status);
  }
  const data = (await response.json()) as CitySearchResponse;
  return data.cities;
}

export async function calculateDualChart(
  payload: CalculateChartRequest,
  signal?: AbortSignal
): Promise<CalculateChartResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/charts/calculate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  if (!response.ok) {
    throw new ApiClientError(await readErrorMessage(response), response.status);
  }
  return (await response.json()) as CalculateChartResponse;
}

export async function fetchSignGuide(
  system: AstrologySystem,
  signKey: string,
  locale: LocaleCode,
  signal?: AbortSignal
): Promise<SignGuideResponse> {
  const params = new URLSearchParams({ locale });
  const response = await fetch(
    `${API_BASE_URL}/api/v1/guides/${encodeURIComponent(system)}/${encodeURIComponent(signKey)}?${params.toString()}`,
    { signal }
  );
  if (!response.ok) {
    throw new ApiClientError(await readErrorMessage(response), response.status);
  }
  return (await response.json()) as SignGuideResponse;
}

// Extract only astrological placements and active dasha periods so PII
// (name, birth date/time, place, and coordinates) stays off the AI prompt.
export function buildCompactChartSummary(
  chart: CalculateChartResponse,
  system: AstrologySystem
): ChartSummary {
  const isVedic = system === "vedic";
  const planets = (isVedic ? chart.vedic.planets : chart.western.planets).map((p) => ({
    planet: p.name,
    sign: p.sign,
    house: p.house,
    retrograde: p.retrograde,
  }));

  let mahadasha: string | undefined;
  let antardasha: string | undefined;
  if (isVedic && chart.vedic.dasha) {
    const today = new Date().toISOString().slice(0, 10);
    const maha = chart.vedic.dasha.periods.find((p) => p.start <= today && today < p.end);
    const antar = maha?.antardashas.find((a) => a.start <= today && today < a.end);
    if (maha) mahadasha = `${maha.lord} (${maha.start} to ${maha.end})`;
    if (antar) antardasha = `${antar.lord} (${antar.start} to ${antar.end})`;
  }

  return {
    system,
    lagnaOrRising: isVedic ? chart.vedic.lagna : chart.western.risingSign,
    sunSign: isVedic
      ? chart.vedic.planets.find((p) => p.key === "sun")?.sign ?? chart.western.sunSign
      : chart.western.sunSign,
    moonSign: isVedic ? chart.vedic.moonSign : chart.western.moonSign,
    nakshatra: isVedic ? `${chart.vedic.nakshatra} Pada ${chart.vedic.pada}` : undefined,
    planets,
    mahadasha,
    antardasha,
  };
}

export async function askAiAstrologer(
  payload: AskAiRequest,
  userId?: string,
  signal?: AbortSignal
): Promise<AskAiResponse> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (userId) {
    headers["X-Astro-User-Id"] = userId;
  }
  const response = await fetch(`${API_BASE_URL}/api/v1/ai/ask`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    signal,
  });
  if (!response.ok) {
    throw new ApiClientError(await readErrorMessage(response), response.status);
  }
  return (await response.json()) as AskAiResponse;
}

export async function fetchAiQuota(
  userId?: string,
  signal?: AbortSignal
): Promise<AiQuotaResponse> {
  const headers: Record<string, string> = {};
  if (userId) {
    headers["X-Astro-User-Id"] = userId;
  }
  const response = await fetch(`${API_BASE_URL}/api/v1/ai/quota`, {
    headers,
    signal,
  });
  if (!response.ok) {
    throw new ApiClientError(await readErrorMessage(response), response.status);
  }
  return (await response.json()) as AiQuotaResponse;
}

// Ashtakoota matching runs server-side so scores use the same ephemeris.
export async function matchKundli(payload: MatchRequest): Promise<MatchResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/matching`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new ApiClientError(await readErrorMessage(response), response.status);
  }
  return (await response.json()) as MatchResponse;
}
