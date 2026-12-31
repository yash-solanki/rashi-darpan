//! Kundli matching use case: computes both charts, then pure Ashtakoota
//! scoring from their Moon sign/nakshatra plus a basic Mangal dosha note.

use crate::application::calculate_dual_chart::CalculateDualChartUseCase;
use crate::domain::dasha::{current_dasha, date_from_unix_days, CurrentDasha};
use crate::domain::entities::{BirthInput, DualChartResult};
use crate::domain::errors::DomainError;
use crate::domain::matching::{ashtakoota, mangal_dosha, MatchResult, MoonProfile};

#[derive(Debug, Clone, PartialEq)]
pub struct PersonSummary {
    pub name: String,
    pub lagna: String,
    pub moon_sign: String,
    pub sun_sign: String,
    pub nakshatra: String,
    pub pada: u8,
    pub mars_sign: String,
    pub mars_house: u8,
    pub mangal_dosha: bool,
    pub current_dasha: Option<CurrentDasha>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct KundliMatch {
    pub boy: PersonSummary,
    pub girl: PersonSummary,
    pub result: MatchResult,
}

#[derive(Clone)]
pub struct MatchKundliUseCase {
    calculate: CalculateDualChartUseCase,
}

impl MatchKundliUseCase {
    pub fn new(calculate: CalculateDualChartUseCase) -> Self {
        Self { calculate }
    }

    pub async fn execute(
        &self,
        boy: BirthInput,
        girl: BirthInput,
    ) -> Result<KundliMatch, DomainError> {
        // Both charts compute together so matching is not twice as slow.
        let (boy_chart, girl_chart) =
            tokio::join!(self.calculate.execute(boy), self.calculate.execute(girl));
        let (boy_chart, girl_chart) = (boy_chart?, girl_chart?);
        Ok(KundliMatch {
            result: ashtakoota(moon_profile(&boy_chart), moon_profile(&girl_chart)),
            boy: summary(&boy_chart),
            girl: summary(&girl_chart),
        })
    }
}

fn moon_profile(chart: &DualChartResult) -> MoonProfile {
    let moon_lon = chart
        .vedic
        .planets
        .iter()
        .find(|p| p.key == "moon")
        .map(|p| p.longitude.rem_euclid(360.0))
        .unwrap_or(0.0);
    MoonProfile {
        sign_index: (moon_lon / 30.0).floor() as usize % 12,
        nakshatra_index: (moon_lon / (360.0 / 27.0)).floor() as usize % 27,
    }
}

fn summary(chart: &DualChartResult) -> PersonSummary {
    let planet = |key: &str| chart.vedic.planets.iter().find(|p| p.key == key);
    let mars_house = planet("mars").map(|p| p.house).unwrap_or(0);
    PersonSummary {
        name: chart.name.clone(),
        lagna: chart.vedic.lagna.clone(),
        moon_sign: chart.vedic.moon_sign.clone(),
        sun_sign: planet("sun").map(|p| p.sign.clone()).unwrap_or_default(),
        nakshatra: chart.vedic.nakshatra.clone(),
        pada: chart.vedic.pada,
        mars_sign: planet("mars").map(|p| p.sign.clone()).unwrap_or_default(),
        mars_house,
        mangal_dosha: mangal_dosha(mars_house),
        current_dasha: chart
            .vedic
            .dasha
            .as_ref()
            .and_then(|d| current_dasha(d, &today())),
    }
}

// Today as YYYY-MM-DD from the system clock, so the domain stays pure
// and the summary can name each person's currently running dasha.
fn today() -> String {
    let days = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| (d.as_secs() / 86_400) as i64)
        .unwrap_or(0);
    date_from_unix_days(days)
}
