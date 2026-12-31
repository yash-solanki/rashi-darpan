//! Primary chart calculation use case: resolves timezone/UTC, computes Vedic & Western
//! charts plus live transits in one call, and enriches with deterministic EN/HI insights.

use std::sync::Arc;

use tracing::warn;

use crate::domain::entities::{
    AstrologySystem, BirthInput, DualChartResult, InsightItem, Locale, RuleType, TransitItem,
};
use crate::domain::errors::DomainError;
use crate::domain::ports::{
    ChartRepository, EphemerisEngine, InsightLookup, RuleRepository, TimezoneResolver,
};

#[derive(Clone)]
pub struct CalculateDualChartUseCase {
    ephemeris: Arc<dyn EphemerisEngine>,
    timezone_resolver: Arc<dyn TimezoneResolver>,
    rule_repository: Arc<dyn RuleRepository>,
    chart_repository: Arc<dyn ChartRepository>,
}

impl CalculateDualChartUseCase {
    pub fn new(
        ephemeris: Arc<dyn EphemerisEngine>,
        timezone_resolver: Arc<dyn TimezoneResolver>,
        rule_repository: Arc<dyn RuleRepository>,
        chart_repository: Arc<dyn ChartRepository>,
    ) -> Self {
        Self {
            ephemeris,
            timezone_resolver,
            rule_repository,
            chart_repository,
        }
    }

    pub async fn execute(&self, input: BirthInput) -> Result<DualChartResult, DomainError> {
        validate_birth_input(&input)?;

        let birth_utc = self
            .timezone_resolver
            .resolve_birth_time(
                input.latitude,
                input.longitude,
                &input.date_of_birth,
                &input.time_of_birth,
            )
            .await?;
        let transit_utc = self.timezone_resolver.current_utc_time().await?;

        let mut chart = self
            .ephemeris
            .calculate_dual_chart(&input, &birth_utc, &transit_utc)
            .await?;

        self.attach_vedic_insights(&mut chart, input.locale).await?;
        self.attach_western_insights(&mut chart, input.locale)
            .await?;

        // Persistence is best-effort so transient DB errors never block chart calculation.
        if let Err(err) = self.chart_repository.save_chart(&chart, &input).await {
            warn!(error = %err, "Failed to persist chart snapshot; returning computed chart");
        }

        Ok(chart)
    }

    async fn attach_vedic_insights(
        &self,
        chart: &mut DualChartResult,
        locale: Locale,
    ) -> Result<(), DomainError> {
        let mut items = Vec::with_capacity(4);
        let lookups = [
            InsightLookup {
                system: AstrologySystem::Vedic,
                rule_type: RuleType::Lagna,
                sign_key: Some(chart.vedic.lagna_key.clone()),
                nakshatra_key: None,
                planet: None,
                house_num: None,
            },
            InsightLookup {
                system: AstrologySystem::Vedic,
                rule_type: RuleType::MoonSign,
                sign_key: Some(chart.vedic.moon_sign_key.clone()),
                nakshatra_key: None,
                planet: None,
                house_num: None,
            },
            InsightLookup {
                system: AstrologySystem::Vedic,
                rule_type: RuleType::Nakshatra,
                sign_key: None,
                nakshatra_key: Some(chart.vedic.nakshatra_key.clone()),
                planet: None,
                house_num: None,
            },
        ];

        for lookup in &lookups {
            if let Some(item) = self.rule_repository.find_insight(lookup, locale).await? {
                items.push(item);
            }
        }
        if let Some(transit_item) = build_transit_insight(
            &chart.transits.vedic_transits,
            AstrologySystem::Vedic,
            locale,
        ) {
            items.push(transit_item);
        }

        chart.vedic.insights = items;
        Ok(())
    }

    async fn attach_western_insights(
        &self,
        chart: &mut DualChartResult,
        locale: Locale,
    ) -> Result<(), DomainError> {
        let mut items = Vec::with_capacity(4);
        let lookups = [
            InsightLookup {
                system: AstrologySystem::Western,
                rule_type: RuleType::SunSign,
                sign_key: Some(chart.western.sun_sign_key.clone()),
                nakshatra_key: None,
                planet: None,
                house_num: None,
            },
            InsightLookup {
                system: AstrologySystem::Western,
                rule_type: RuleType::MoonSign,
                sign_key: Some(chart.western.moon_sign_key.clone()),
                nakshatra_key: None,
                planet: None,
                house_num: None,
            },
            InsightLookup {
                system: AstrologySystem::Western,
                rule_type: RuleType::Lagna,
                sign_key: Some(chart.western.rising_sign_key.clone()),
                nakshatra_key: None,
                planet: None,
                house_num: None,
            },
        ];

        for lookup in &lookups {
            if let Some(item) = self.rule_repository.find_insight(lookup, locale).await? {
                items.push(item);
            }
        }
        if let Some(transit_item) = build_transit_insight(
            &chart.transits.western_transits,
            AstrologySystem::Western,
            locale,
        ) {
            items.push(transit_item);
        }

        chart.western.insights = items;
        Ok(())
    }
}

fn build_transit_insight(
    transits: &[TransitItem],
    system: AstrologySystem,
    locale: Locale,
) -> Option<InsightItem> {
    let jupiter = transits.iter().find(|t| t.planet_key == "jupiter")?;
    let saturn = transits.iter().find(|t| t.planet_key == "saturn");

    let (title, summary, strengths, watch_outs) = match (system, locale) {
        (AstrologySystem::Vedic, Locale::En) => (
            "Today's Gochara (Jupiter & Saturn Transits)".to_string(),
            match saturn {
                Some(sat) => format!("{} {}", jupiter.highlight, sat.highlight),
                None => jupiter.highlight.clone(),
            },
            vec!["Jupiter's Gochara highlights areas of steady expansion.".to_string()],
            vec!["Saturn's Gochara rewards patient, disciplined pacing.".to_string()],
        ),
        (AstrologySystem::Vedic, Locale::Hi) => (
            "आज का गोचर (गुरु और शनि)".to_string(),
            match saturn {
                Some(sat) => format!("{} {}", jupiter.highlight, sat.highlight),
                None => jupiter.highlight.clone(),
            },
            vec!["गुरु का गोचर विकास और सकारात्मक अवसरों को दर्शाता है।".to_string()],
            vec!["शनि का गोचर धैर्य और अनुशासन से प्रगति देता है।".to_string()],
        ),
        (AstrologySystem::Western, Locale::En) => (
            "Live Planetary Transits Today".to_string(),
            match saturn {
                Some(sat) => format!("{} {}", jupiter.highlight, sat.highlight),
                None => jupiter.highlight.clone(),
            },
            vec!["Observe active aspects to your natal Sun, Moon, and Ascendant.".to_string()],
            vec!["Use slower outer-planet transits for long-term structural planning.".to_string()],
        ),
        (AstrologySystem::Western, Locale::Hi) => (
            "आज का ग्रह गोचर".to_string(),
            match saturn {
                Some(sat) => format!("{} {}", jupiter.highlight, sat.highlight),
                None => jupiter.highlight.clone(),
            },
            vec!["अपने जन्म सूर्य, चंद्र और लग्न से बनने वाली दृष्टियों पर ध्यान दें।".to_string()],
            vec!["धीमे ग्रहों का गोचर दीर्घकालिक योजना के लिए उपयोगी होता है।".to_string()],
        ),
    };

    Some(InsightItem {
        rule_type: RuleType::Transit.as_str().to_string(),
        title,
        summary,
        strengths,
        watch_outs,
    })
}

fn validate_birth_input(input: &BirthInput) -> Result<(), DomainError> {
    if input.name.trim().is_empty() {
        return Err(DomainError::Validation(
            "name must not be empty".to_string(),
        ));
    }
    if input.place_of_birth.trim().is_empty() {
        return Err(DomainError::Validation(
            "placeOfBirth must not be empty".to_string(),
        ));
    }
    if input.date_of_birth.trim().is_empty() {
        return Err(DomainError::Validation(
            "dateOfBirth must not be empty".to_string(),
        ));
    }
    if input.time_of_birth.trim().is_empty() {
        return Err(DomainError::Validation(
            "timeOfBirth must not be empty".to_string(),
        ));
    }
    if !input.latitude.is_finite() || !(-90.0..=90.0).contains(&input.latitude) {
        return Err(DomainError::Validation(
            "latitude must be between -90 and 90".to_string(),
        ));
    }
    if !input.longitude.is_finite() || !(-180.0..=180.0).contains(&input.longitude) {
        return Err(DomainError::Validation(
            "longitude must be between -180 and 180".to_string(),
        ));
    }
    Ok(())
}
