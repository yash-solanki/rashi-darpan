//! Pure domain entities and value objects.
//! Kept free of Axum, SQLx, HTTP, and swisseph types to enforce Clean Architecture.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AstrologySystem {
    Vedic,
    Western,
}

impl AstrologySystem {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Vedic => "vedic",
            Self::Western => "western",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum Locale {
    #[default]
    En,
    Hi,
}

impl Locale {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::En => "en",
            Self::Hi => "hi",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RuleType {
    Lagna,
    MoonSign,
    SunSign,
    Nakshatra,
    PlanetInHouse,
    Transit,
}

impl RuleType {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Lagna => "lagna",
            Self::MoonSign => "moon_sign",
            Self::SunSign => "sun_sign",
            Self::Nakshatra => "nakshatra",
            Self::PlanetInHouse => "planet_in_house",
            Self::Transit => "transit",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ZodiacSign {
    Aries,
    Taurus,
    Gemini,
    Cancer,
    Leo,
    Virgo,
    Libra,
    Scorpio,
    Sagittarius,
    Capricorn,
    Aquarius,
    Pisces,
}

impl ZodiacSign {
    pub const ALL: [Self; 12] = [
        Self::Aries,
        Self::Taurus,
        Self::Gemini,
        Self::Cancer,
        Self::Leo,
        Self::Virgo,
        Self::Libra,
        Self::Scorpio,
        Self::Sagittarius,
        Self::Capricorn,
        Self::Aquarius,
        Self::Pisces,
    ];

    pub fn index(self) -> usize {
        self as usize
    }

    pub fn key(self) -> &'static str {
        match self {
            Self::Aries => "aries",
            Self::Taurus => "taurus",
            Self::Gemini => "gemini",
            Self::Cancer => "cancer",
            Self::Leo => "leo",
            Self::Virgo => "virgo",
            Self::Libra => "libra",
            Self::Scorpio => "scorpio",
            Self::Sagittarius => "sagittarius",
            Self::Capricorn => "capricorn",
            Self::Aquarius => "aquarius",
            Self::Pisces => "pisces",
        }
    }

    pub fn from_key(raw: &str) -> Option<Self> {
        let normalized = raw.trim().to_ascii_lowercase();
        Self::ALL.into_iter().find(|s| s.key() == normalized)
    }

    pub fn label(self, system: AstrologySystem, locale: Locale) -> &'static str {
        match (system, locale, self) {
            (AstrologySystem::Vedic, Locale::En, Self::Aries) => "Mesha (Aries)",
            (AstrologySystem::Vedic, Locale::En, Self::Taurus) => "Vrishabha (Taurus)",
            (AstrologySystem::Vedic, Locale::En, Self::Gemini) => "Mithuna (Gemini)",
            (AstrologySystem::Vedic, Locale::En, Self::Cancer) => "Karka (Cancer)",
            (AstrologySystem::Vedic, Locale::En, Self::Leo) => "Simha (Leo)",
            (AstrologySystem::Vedic, Locale::En, Self::Virgo) => "Kanya (Virgo)",
            (AstrologySystem::Vedic, Locale::En, Self::Libra) => "Tula (Libra)",
            (AstrologySystem::Vedic, Locale::En, Self::Scorpio) => "Vrishchika (Scorpio)",
            (AstrologySystem::Vedic, Locale::En, Self::Sagittarius) => "Dhanu (Sagittarius)",
            (AstrologySystem::Vedic, Locale::En, Self::Capricorn) => "Makara (Capricorn)",
            (AstrologySystem::Vedic, Locale::En, Self::Aquarius) => "Kumbha (Aquarius)",
            (AstrologySystem::Vedic, Locale::En, Self::Pisces) => "Meena (Pisces)",
            (AstrologySystem::Vedic, Locale::Hi, Self::Aries) => "मेष (Aries)",
            (AstrologySystem::Vedic, Locale::Hi, Self::Taurus) => "वृषभ (Taurus)",
            (AstrologySystem::Vedic, Locale::Hi, Self::Gemini) => "मिथुन (Gemini)",
            (AstrologySystem::Vedic, Locale::Hi, Self::Cancer) => "कर्क (Cancer)",
            (AstrologySystem::Vedic, Locale::Hi, Self::Leo) => "सिंह (Leo)",
            (AstrologySystem::Vedic, Locale::Hi, Self::Virgo) => "कन्या (Virgo)",
            (AstrologySystem::Vedic, Locale::Hi, Self::Libra) => "तुला (Libra)",
            (AstrologySystem::Vedic, Locale::Hi, Self::Scorpio) => "वृश्चिक (Scorpio)",
            (AstrologySystem::Vedic, Locale::Hi, Self::Sagittarius) => "धनु (Sagittarius)",
            (AstrologySystem::Vedic, Locale::Hi, Self::Capricorn) => "मकर (Capricorn)",
            (AstrologySystem::Vedic, Locale::Hi, Self::Aquarius) => "कुंभ (Aquarius)",
            (AstrologySystem::Vedic, Locale::Hi, Self::Pisces) => "मीन (Pisces)",
            (AstrologySystem::Western, Locale::En, Self::Aries) => "Aries",
            (AstrologySystem::Western, Locale::En, Self::Taurus) => "Taurus",
            (AstrologySystem::Western, Locale::En, Self::Gemini) => "Gemini",
            (AstrologySystem::Western, Locale::En, Self::Cancer) => "Cancer",
            (AstrologySystem::Western, Locale::En, Self::Leo) => "Leo",
            (AstrologySystem::Western, Locale::En, Self::Virgo) => "Virgo",
            (AstrologySystem::Western, Locale::En, Self::Libra) => "Libra",
            (AstrologySystem::Western, Locale::En, Self::Scorpio) => "Scorpio",
            (AstrologySystem::Western, Locale::En, Self::Sagittarius) => "Sagittarius",
            (AstrologySystem::Western, Locale::En, Self::Capricorn) => "Capricorn",
            (AstrologySystem::Western, Locale::En, Self::Aquarius) => "Aquarius",
            (AstrologySystem::Western, Locale::En, Self::Pisces) => "Pisces",
            (AstrologySystem::Western, Locale::Hi, Self::Aries) => "मेष (Aries)",
            (AstrologySystem::Western, Locale::Hi, Self::Taurus) => "वृषभ (Taurus)",
            (AstrologySystem::Western, Locale::Hi, Self::Gemini) => "मिथुन (Gemini)",
            (AstrologySystem::Western, Locale::Hi, Self::Cancer) => "कर्क (Cancer)",
            (AstrologySystem::Western, Locale::Hi, Self::Leo) => "सिंह (Leo)",
            (AstrologySystem::Western, Locale::Hi, Self::Virgo) => "कन्या (Virgo)",
            (AstrologySystem::Western, Locale::Hi, Self::Libra) => "तुला (Libra)",
            (AstrologySystem::Western, Locale::Hi, Self::Scorpio) => "वृश्चिक (Scorpio)",
            (AstrologySystem::Western, Locale::Hi, Self::Sagittarius) => "धनु (Sagittarius)",
            (AstrologySystem::Western, Locale::Hi, Self::Capricorn) => "मकर (Capricorn)",
            (AstrologySystem::Western, Locale::Hi, Self::Aquarius) => "कुंभ (Aquarius)",
            (AstrologySystem::Western, Locale::Hi, Self::Pisces) => "मीन (Pisces)",
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct BirthInput {
    pub name: String,
    pub date_of_birth: String,
    pub time_of_birth: String,
    pub place_of_birth: String,
    pub latitude: f64,
    pub longitude: f64,
    pub locale: Locale,
}

#[derive(Debug, Clone, PartialEq)]
pub struct ResolvedTime {
    pub timezone: String,
    pub utc_timestamp: String,
    pub year: i32,
    pub month: i32,
    pub day: i32,
    pub hour: i32,
    pub minute: i32,
    pub second: f64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct City {
    pub name: String,
    pub ascii_name: String,
    pub state: String,
    pub country_code: String,
    pub latitude: f64,
    pub longitude: f64,
    pub population: i64,
    pub timezone: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct PlanetPlacement {
    pub key: String,
    pub name: String,
    pub sign_key: String,
    pub sign: String,
    pub longitude: f64,
    pub degree_in_sign: f64,
    pub degree_display: String,
    pub house: u8,
    pub retrograde: bool,
    pub nakshatra_key: Option<String>,
    pub nakshatra: Option<String>,
    pub pada: Option<u8>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InsightItem {
    pub rule_type: String,
    pub title: String,
    pub summary: String,
    pub strengths: Vec<String>,
    pub watch_outs: Vec<String>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct TransitItem {
    pub planet_key: String,
    pub planet_name: String,
    pub sign_key: String,
    pub sign: String,
    pub degree_display: String,
    pub retrograde: bool,
    pub relative_house: Option<u8>,
    pub highlight: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct TransitSummary {
    pub observed_utc: String,
    pub vedic_transits: Vec<TransitItem>,
    pub western_transits: Vec<TransitItem>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct VedicChart {
    pub lagna_key: String,
    pub lagna: String,
    pub moon_sign_key: String,
    pub moon_sign: String,
    pub nakshatra_key: String,
    pub nakshatra: String,
    pub pada: u8,
    pub ayanamsa_degrees: f64,
    pub house_system: String,
    pub planets: Vec<PlanetPlacement>,
    pub insights: Vec<InsightItem>,
    pub dasha: Option<crate::domain::dasha::VimshottariDasha>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct WesternChart {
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
    pub planets: Vec<PlanetPlacement>,
    pub insights: Vec<InsightItem>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct DualChartResult {
    pub id: String,
    pub name: String,
    pub timezone: String,
    pub utc_timestamp: String,
    pub locale: Locale,
    pub vedic: VedicChart,
    pub western: WesternChart,
    pub transits: TransitSummary,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SignGuide {
    pub system: AstrologySystem,
    pub sign_key: String,
    pub sign_name: String,
    pub locale: Locale,
    pub element: String,
    pub ruling_planet: String,
    pub title: String,
    pub summary: String,
    pub strengths: Vec<String>,
    pub watch_outs: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CompactPlanet {
    pub planet: String,
    pub sign: String,
    pub house: u8,
    pub retrograde: bool,
}

// Privacy-safe astrological summary sent to the AI advisor.
// Excludes name, birth date, birth time, place, and coordinates by design.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ChartSummary {
    pub system: AstrologySystem,
    pub lagna_or_rising: String,
    pub sun_sign: String,
    pub moon_sign: String,
    pub nakshatra: Option<String>,
    pub planets: Vec<CompactPlanet>,
    pub mahadasha: Option<String>,
    pub antardasha: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ChatTurnRole {
    User,
    Assistant,
}

impl ChatTurnRole {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::User => "user",
            Self::Assistant => "assistant",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ChatTurn {
    pub role: ChatTurnRole,
    pub content: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AiQuestion {
    pub chart_summary: ChartSummary,
    pub question: String,
    pub history: Vec<ChatTurn>,
    pub locale: Locale,
    pub client_ip: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AiAnswer {
    pub answer: String,
    pub model: String,
    pub cached: bool,
    pub remaining_today: u32,
    pub daily_limit: u32,
    pub disclaimer: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AiQuotaStatus {
    pub limit: u32,
    pub used_today: u32,
    pub remaining_today: u32,
}
