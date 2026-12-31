import type {
  AskAiRequest,
  AstrologySystem,
  CalculateChartRequest,
  CalculateChartResponse,
  CityDto,
  CitySearchResponse,
  ComingSoonResponse,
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

// Reserved WIP contract returning HTTP 501 coming_soon until Phase 2 AI integration.
export async function pingAiAdvisorContract(
  payload: AskAiRequest
): Promise<ComingSoonResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/ai/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as ComingSoonResponse;
  if (response.status === 501 || response.ok) {
    return data;
  }
  throw new ApiClientError(
    data.message || `Unexpected status (${response.status})`,
    response.status
  );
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
