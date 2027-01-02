use serde::{Deserialize, Serialize};

use crate::domain::entities::{
    AiAnswer, AiQuotaStatus, AstrologySystem, BirthInput, ChartSummary, ChatTurn, ChatTurnRole,
    City, CompactPlanet, DualChartResult, InsightItem, Locale, PlanetPlacement, SignGuide,
    TransitItem, TransitSummary, VedicChart, WesternChart,
};

#[derive(Debug, Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum LocaleDto {
    En,
    Hi,
}

impl From<LocaleDto> for Locale {
    fn from(value: LocaleDto) -> Self {
        match value {
            LocaleDto::En => Locale::En,
            LocaleDto::Hi => Locale::Hi,
        }
    }
}

impl From<Locale> for LocaleDto {
    fn from(value: Locale) -> Self {
        match value {
            Locale::En => LocaleDto::En,
            Locale::Hi => LocaleDto::Hi,
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthResponse {
    pub status: &'static str,
    pub database: &'static str,
    pub service: &'static str,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CitySearchQuery {
    pub q: String,
    pub limit: Option<usize>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CityDto {
    pub name: String,
    pub state: String,
    pub country_code: String,
    pub latitude: f64,
    pub longitude: f64,
    pub population: i64,
}

impl From<City> for CityDto {
    fn from(c: City) -> Self {
        Self {
            name: c.name,
            state: c.state,
            country_code: c.country_code,
            latitude: c.latitude,
            longitude: c.longitude,
            population: c.population,
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CitySearchResponse {
    pub cities: Vec<CityDto>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CalculateChartRequest {
    pub name: String,
    pub date_of_birth: String,
    pub time_of_birth: String,
    pub place_of_birth: String,
    pub latitude: f64,
    pub longitude: f64,
    pub locale: Option<LocaleDto>,
}

impl From<CalculateChartRequest> for BirthInput {
    fn from(req: CalculateChartRequest) -> Self {
        Self {
            name: req.name,
            date_of_birth: req.date_of_birth,
            time_of_birth: req.time_of_birth,
            place_of_birth: req.place_of_birth,
            latitude: req.latitude,
            longitude: req.longitude,
            locale: req.locale.map(Into::into).unwrap_or_default(),
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanetPlacementDto {
    pub key: String,
    pub name: String,
    pub sign_key: String,
    pub sign: String,
    pub longitude: f64,
    pub degree: f64,
    pub degree_display: String,
    pub house: u8,
    pub retrograde: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub nakshatra_key: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub nakshatra: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pada: Option<u8>,
}

impl From<PlanetPlacement> for PlanetPlacementDto {
    fn from(p: PlanetPlacement) -> Self {
        Self {
            key: p.key,
            name: p.name,
            sign_key: p.sign_key,
            sign: p.sign,
            longitude: p.longitude,
            degree: p.degree_in_sign,
            degree_display: p.degree_display,
            house: p.house,
            retrograde: p.retrograde,
            nakshatra_key: p.nakshatra_key,
            nakshatra: p.nakshatra,
            pada: p.pada,
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InsightItemDto {
    pub rule_type: String,
    pub title: String,
    pub summary: String,
    pub strengths: Vec<String>,
    pub watch_outs: Vec<String>,
}

impl From<InsightItem> for InsightItemDto {
    fn from(item: InsightItem) -> Self {
        Self {
            rule_type: item.rule_type,
            title: item.title,
            summary: item.summary,
            strengths: item.strengths,
            watch_outs: item.watch_outs,
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TransitItemDto {
    pub planet_key: String,
    pub planet_name: String,
    pub sign_key: String,
    pub sign: String,
    pub degree_display: String,
    pub retrograde: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub relative_house: Option<u8>,
    pub highlight: String,
}

impl From<TransitItem> for TransitItemDto {
    fn from(t: TransitItem) -> Self {
        Self {
            planet_key: t.planet_key,
            planet_name: t.planet_name,
            sign_key: t.sign_key,
            sign: t.sign,
            degree_display: t.degree_display,
            retrograde: t.retrograde,
            relative_house: t.relative_house,
            highlight: t.highlight,
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TransitSummaryDto {
    pub observed_utc: String,
    pub vedic_transits: Vec<TransitItemDto>,
    pub western_transits: Vec<TransitItemDto>,
}

impl From<TransitSummary> for TransitSummaryDto {
    fn from(s: TransitSummary) -> Self {
        Self {
            observed_utc: s.observed_utc,
            vedic_transits: s.vedic_transits.into_iter().map(Into::into).collect(),
            western_transits: s.western_transits.into_iter().map(Into::into).collect(),
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VedicChartDto {
    pub lagna_key: String,
    pub lagna: String,
    pub moon_sign_key: String,
    pub moon_sign: String,
    pub nakshatra_key: String,
    pub nakshatra: String,
    pub pada: u8,
    pub ayanamsa_degrees: f64,
    pub house_system: String,
    pub planets: Vec<PlanetPlacementDto>,
    pub insights: Vec<InsightItemDto>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub dasha: Option<DashaDto>,
}

impl From<VedicChart> for VedicChartDto {
    fn from(c: VedicChart) -> Self {
        Self {
            lagna_key: c.lagna_key,
            lagna: c.lagna,
            moon_sign_key: c.moon_sign_key,
            moon_sign: c.moon_sign,
            nakshatra_key: c.nakshatra_key,
            nakshatra: c.nakshatra,
            pada: c.pada,
            ayanamsa_degrees: c.ayanamsa_degrees,
            house_system: c.house_system,
            planets: c.planets.into_iter().map(Into::into).collect(),
            insights: c.insights.into_iter().map(Into::into).collect(),
            dasha: c.dasha.map(Into::into),
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WesternChartDto {
    pub sun_sign_key: String,
    pub sun_sign: String,
    pub moon_sign_key: String,
    pub moon_sign: String,
    pub rising_sign_key: String,
    pub rising_sign: String,
    pub ascendant_longitude: f64,
    pub mc_longitude: f64,
    pub house_cusps: Vec<f64>,
    pub house_system: String,
    pub planets: Vec<PlanetPlacementDto>,
    pub insights: Vec<InsightItemDto>,
}

impl From<WesternChart> for WesternChartDto {
    fn from(c: WesternChart) -> Self {
        Self {
            sun_sign_key: c.sun_sign_key,
            sun_sign: c.sun_sign,
            moon_sign_key: c.moon_sign_key,
            moon_sign: c.moon_sign,
            rising_sign_key: c.rising_sign_key,
            rising_sign: c.rising_sign,
            ascendant_longitude: c.ascendant_longitude,
            mc_longitude: c.mc_longitude,
            house_cusps: c.house_cusps,
            house_system: c.house_system,
            planets: c.planets.into_iter().map(Into::into).collect(),
            insights: c.insights.into_iter().map(Into::into).collect(),
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CalculateChartResponse {
    pub id: String,
    pub name: String,
    pub timezone: String,
    pub birth_utc: String,
    pub locale: LocaleDto,
    pub vedic: VedicChartDto,
    pub western: WesternChartDto,
    pub transits: TransitSummaryDto,
}

impl From<DualChartResult> for CalculateChartResponse {
    fn from(res: DualChartResult) -> Self {
        Self {
            id: res.id,
            name: res.name,
            timezone: res.timezone,
            birth_utc: res.utc_timestamp,
            locale: res.locale.into(),
            vedic: res.vedic.into(),
            western: res.western.into(),
            transits: res.transits.into(),
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GuideQuery {
    pub locale: Option<LocaleDto>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SignGuideResponse {
    pub system: &'static str,
    pub sign_key: String,
    pub sign_name: String,
    pub locale: LocaleDto,
    pub element: String,
    pub ruling_planet: String,
    pub title: String,
    pub summary: String,
    pub strengths: Vec<String>,
    pub watch_outs: Vec<String>,
}

impl From<SignGuide> for SignGuideResponse {
    fn from(g: SignGuide) -> Self {
        Self {
            system: match g.system {
                AstrologySystem::Vedic => "vedic",
                AstrologySystem::Western => "western",
            },
            sign_key: g.sign_key,
            sign_name: g.sign_name,
            locale: g.locale.into(),
            element: g.element,
            ruling_planet: g.ruling_planet,
            title: g.title,
            summary: g.summary,
            strengths: g.strengths,
            watch_outs: g.watch_outs,
        }
    }
}

#[derive(Debug, Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum AstrologySystemDto {
    Vedic,
    Western,
}

impl From<AstrologySystemDto> for AstrologySystem {
    fn from(value: AstrologySystemDto) -> Self {
        match value {
            AstrologySystemDto::Vedic => AstrologySystem::Vedic,
            AstrologySystemDto::Western => AstrologySystem::Western,
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompactPlanetDto {
    pub planet: String,
    pub sign: String,
    pub house: u8,
    #[serde(default)]
    pub retrograde: bool,
}

impl From<CompactPlanetDto> for CompactPlanet {
    fn from(p: CompactPlanetDto) -> Self {
        Self {
            planet: p.planet,
            sign: p.sign,
            house: p.house,
            retrograde: p.retrograde,
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChartSummaryDto {
    pub system: AstrologySystemDto,
    pub lagna_or_rising: String,
    pub sun_sign: String,
    pub moon_sign: String,
    pub nakshatra: Option<String>,
    #[serde(default)]
    pub planets: Vec<CompactPlanetDto>,
    pub mahadasha: Option<String>,
    pub antardasha: Option<String>,
}

impl From<ChartSummaryDto> for ChartSummary {
    fn from(c: ChartSummaryDto) -> Self {
        Self {
            system: c.system.into(),
            lagna_or_rising: c.lagna_or_rising,
            sun_sign: c.sun_sign,
            moon_sign: c.moon_sign,
            nakshatra: c.nakshatra,
            planets: c.planets.into_iter().map(Into::into).collect(),
            mahadasha: c.mahadasha,
            antardasha: c.antardasha,
        }
    }
}

#[derive(Debug, Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum ChatRoleDto {
    User,
    Assistant,
}

impl From<ChatRoleDto> for ChatTurnRole {
    fn from(value: ChatRoleDto) -> Self {
        match value {
            ChatRoleDto::User => ChatTurnRole::User,
            ChatRoleDto::Assistant => ChatTurnRole::Assistant,
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatTurnDto {
    pub role: ChatRoleDto,
    pub content: String,
}

impl From<ChatTurnDto> for ChatTurn {
    fn from(turn: ChatTurnDto) -> Self {
        Self {
            role: turn.role.into(),
            content: turn.content,
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AskAiRequest {
    pub chart_summary: ChartSummaryDto,
    pub question: String,
    #[serde(default)]
    pub history: Vec<ChatTurnDto>,
    pub locale: Option<LocaleDto>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AskAiResponse {
    pub answer: String,
    pub model: String,
    pub cached: bool,
    pub remaining_today: u32,
    pub daily_limit: u32,
    pub disclaimer: String,
}

impl From<AiAnswer> for AskAiResponse {
    fn from(res: AiAnswer) -> Self {
        Self {
            answer: res.answer,
            model: res.model,
            cached: res.cached,
            remaining_today: res.remaining_today,
            daily_limit: res.daily_limit,
            disclaimer: res.disclaimer,
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiQuotaResponse {
    pub limit: u32,
    pub used_today: u32,
    pub remaining_today: u32,
}

impl From<AiQuotaStatus> for AiQuotaResponse {
    fn from(q: AiQuotaStatus) -> Self {
        Self {
            limit: q.limit,
            used_today: q.used_today,
            remaining_today: q.remaining_today,
        }
    }
}

// --- Dasha + matching DTOs (camelCase mirrors of domain results) ---

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PratyantardashaDto {
    pub lord: &'static str,
    pub start: String,
    pub end: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AntardashaDto {
    pub lord: &'static str,
    pub start: String,
    pub end: String,
    pub pratyantardashas: Vec<PratyantardashaDto>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MahadashaDto {
    pub lord: &'static str,
    pub start: String,
    pub end: String,
    pub antardashas: Vec<AntardashaDto>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DashaDto {
    pub starting_lord: &'static str,
    pub balance_years: f64,
    pub periods: Vec<MahadashaDto>,
}

impl From<crate::domain::dasha::VimshottariDasha> for DashaDto {
    fn from(d: crate::domain::dasha::VimshottariDasha) -> Self {
        Self {
            starting_lord: d.starting_lord,
            balance_years: d.balance_years,
            periods: d
                .periods
                .into_iter()
                .map(|p| MahadashaDto {
                    lord: p.lord,
                    start: p.start,
                    end: p.end,
                    antardashas: p
                        .antardashas
                        .into_iter()
                        .map(|a| AntardashaDto {
                            lord: a.lord,
                            start: a.start,
                            end: a.end,
                            pratyantardashas: a
                                .pratyantardashas
                                .into_iter()
                                .map(|p| PratyantardashaDto {
                                    lord: p.lord,
                                    start: p.start,
                                    end: p.end,
                                })
                                .collect(),
                        })
                        .collect(),
                })
                .collect(),
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchRequest {
    pub boy: CalculateChartRequest,
    pub girl: CalculateChartRequest,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PersonSummaryDto {
    pub name: String,
    pub lagna: String,
    pub moon_sign: String,
    pub sun_sign: String,
    pub nakshatra: String,
    pub pada: u8,
    pub mars_sign: String,
    pub mars_house: u8,
    pub mangal_dosha: bool,
    pub current_dasha: Option<CurrentDashaDto>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CurrentDashaDto {
    pub mahadasha_lord: &'static str,
    pub mahadasha_start: String,
    pub mahadasha_end: String,
    pub antardasha_lord: Option<&'static str>,
    pub antardasha_start: Option<String>,
    pub antardasha_end: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KootaDto {
    pub key: &'static str,
    pub obtained: f64,
    pub max: f64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchResponse {
    pub boy: PersonSummaryDto,
    pub girl: PersonSummaryDto,
    pub total: f64,
    pub max: f64,
    pub kootas: Vec<KootaDto>,
    pub nadi_dosha: bool,
    pub bhakoot_dosha: bool,
}

impl From<crate::application::match_kundli::KundliMatch> for MatchResponse {
    fn from(m: crate::application::match_kundli::KundliMatch) -> Self {
        let person = |p: crate::application::match_kundli::PersonSummary| PersonSummaryDto {
            name: p.name,
            lagna: p.lagna,
            moon_sign: p.moon_sign,
            sun_sign: p.sun_sign,
            nakshatra: p.nakshatra,
            pada: p.pada,
            mars_sign: p.mars_sign,
            mars_house: p.mars_house,
            mangal_dosha: p.mangal_dosha,
            current_dasha: p.current_dasha.map(|d| CurrentDashaDto {
                mahadasha_lord: d.mahadasha_lord,
                mahadasha_start: d.mahadasha_start,
                mahadasha_end: d.mahadasha_end,
                antardasha_lord: d.antardasha_lord,
                antardasha_start: d.antardasha_start,
                antardasha_end: d.antardasha_end,
            }),
        };
        Self {
            boy: person(m.boy),
            girl: person(m.girl),
            total: m.result.total,
            max: m.result.max,
            nadi_dosha: m.result.nadi_dosha,
            bhakoot_dosha: m.result.bhakoot_dosha,
            kootas: m
                .result
                .kootas
                .into_iter()
                .map(|k| KootaDto {
                    key: k.key,
                    obtained: k.obtained,
                    max: k.max,
                })
                .collect(),
        }
    }
}
