export type AstrologySystem = "vedic" | "western";
export type LocaleCode = "en" | "hi";

export interface CityDto {
  name: string;
  state: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  population: number;
}

export interface CitySearchResponse {
  cities: CityDto[];
}

export interface CalculateChartRequest {
  name: string;
  dateOfBirth: string;
  timeOfBirth: string;
  placeOfBirth: string;
  latitude: number;
  longitude: number;
  locale: LocaleCode;
}

export interface PlanetPlacement {
  key: string;
  name: string;
  signKey: string;
  sign: string;
  longitude: number;
  degree: number;
  degreeDisplay: string;
  house: number;
  retrograde: boolean;
  nakshatraKey?: string;
  nakshatra?: string;
  pada?: number;
}

export interface InsightItem {
  ruleType: string;
  title: string;
  summary: string;
  strengths: string[];
  watchOuts: string[];
}

export interface TransitItem {
  planetKey: string;
  planetName: string;
  signKey: string;
  sign: string;
  degreeDisplay: string;
  retrograde: boolean;
  relativeHouse?: number;
  highlight: string;
}

export interface TransitSummary {
  observedUtc: string;
  vedicTransits: TransitItem[];
  westernTransits: TransitItem[];
}

export interface VedicChart {
  lagnaKey: string;
  lagna: string;
  moonSignKey: string;
  moonSign: string;
  nakshatraKey: string;
  nakshatra: string;
  pada: number;
  ayanamsaDegrees: number;
  houseSystem: string;
  planets: PlanetPlacement[];
  insights: InsightItem[];
  dasha?: VimshottariDasha;
}

export interface Pratyantardasha {
  lord: string;
  start: string;
  end: string;
}

export interface Antardasha {
  lord: string;
  start: string;
  end: string;
  // Optional so an older backend response still renders without crashing.
  pratyantardashas?: Pratyantardasha[];
}

export interface Mahadasha {
  lord: string;
  start: string;
  end: string;
  antardashas: Antardasha[];
}

export interface VimshottariDasha {
  startingLord: string;
  balanceYears: number;
  periods: Mahadasha[];
}

export interface WesternChart {
  sunSignKey: string;
  sunSign: string;
  moonSignKey: string;
  moonSign: string;
  risingSignKey: string;
  risingSign: string;
  ascendantLongitude: number;
  mcLongitude: number;
  houseCusps: number[];
  houseSystem: string;
  planets: PlanetPlacement[];
  insights: InsightItem[];
}

export interface CalculateChartResponse {
  id: string;
  name: string;
  timezone: string;
  birthUtc: string;
  locale: LocaleCode;
  vedic: VedicChart;
  western: WesternChart;
  transits: TransitSummary;
}

export interface SignGuideResponse {
  system: AstrologySystem;
  signKey: string;
  signName: string;
  locale: LocaleCode;
  element: string;
  rulingPlanet: string;
  title: string;
  summary: string;
  strengths: string[];
  watchOuts: string[];
}

export interface CompactPlanet {
  planet: string;
  sign: string;
  house: number;
  retrograde: boolean;
}

export interface ChartSummary {
  system: AstrologySystem;
  lagnaOrRising: string;
  sunSign: string;
  moonSign: string;
  nakshatra?: string;
  planets: CompactPlanet[];
  mahadasha?: string;
  antardasha?: string;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AskAiRequest {
  chartSummary: ChartSummary;
  question: string;
  history?: ChatTurn[];
  locale: LocaleCode;
}

export interface AskAiResponse {
  answer: string;
  model: string;
  cached: boolean;
  remainingToday: number;
  dailyLimit: number;
  disclaimer: string;
}

export interface AiQuotaResponse {
  limit: number;
  usedToday: number;
  remainingToday: number;
}

export interface GeoDetectionResponse {
  country: string;
  defaultSystem: AstrologySystem;
}

export interface MatchRequest {
  boy: CalculateChartRequest;
  girl: CalculateChartRequest;
}

export interface CurrentDasha {
  mahadashaLord: string;
  mahadashaStart: string;
  mahadashaEnd: string;
  antardashaLord?: string;
  antardashaStart?: string;
  antardashaEnd?: string;
}

export interface PersonSummary {
  name: string;
  lagna: string;
  moonSign: string;
  sunSign: string;
  nakshatra: string;
  pada: number;
  marsSign: string;
  marsHouse: number;
  mangalDosha: boolean;
  currentDasha?: CurrentDasha;
}

export interface MatchResponse {
  boy: PersonSummary;
  girl: PersonSummary;
  total: number;
  max: number;
  kootas: { key: string; obtained: number; max: number }[];
  nadiDosha: boolean;
  bhakootDosha: boolean;
}
