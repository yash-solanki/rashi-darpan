//! In-memory fallback repository combining `seed_cities` and `seed_rules`.
//! Allows full local execution and tests when `DATABASE_URL` is unset.

use async_trait::async_trait;

use crate::domain::entities::{
    AstrologySystem, BirthInput, City, DualChartResult, InsightItem, Locale, RuleType, SignGuide,
    ZodiacSign,
};
use crate::domain::errors::DomainError;
use crate::domain::ports::{ChartRepository, CityRepository, InsightLookup, RuleRepository};

use super::seed_cities::SEED_CITIES;
use super::seed_rules::{build_nakshatra_insight, build_sign_guide, build_sign_insight};

#[derive(Debug, Default, Clone)]
pub struct SeedFallbackRepository;

impl SeedFallbackRepository {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl CityRepository for SeedFallbackRepository {
    async fn search_cities(&self, query: &str, limit: usize) -> Result<Vec<City>, DomainError> {
        let needle = query.trim().to_ascii_lowercase();
        if needle.is_empty() {
            return Ok(Vec::new());
        }

        let mut matches: Vec<(u8, i64, City)> = SEED_CITIES
            .iter()
            .filter_map(|c| {
                let name_lc = c.name.to_ascii_lowercase();
                let state_lc = c.state.to_ascii_lowercase();
                if name_lc.starts_with(&needle) {
                    Some((0, c.population, c.to_city()))
                } else if name_lc.contains(&needle) || state_lc.contains(&needle) {
                    Some((1, c.population, c.to_city()))
                } else {
                    None
                }
            })
            .collect();

        // Rank prefix matches ahead of substring matches, then break ties by population.
        matches.sort_by(|a, b| a.0.cmp(&b.0).then_with(|| b.1.cmp(&a.1)));
        Ok(matches.into_iter().take(limit).map(|(_, _, c)| c).collect())
    }
}

#[async_trait]
impl RuleRepository for SeedFallbackRepository {
    async fn find_insight(
        &self,
        lookup: &InsightLookup,
        locale: Locale,
    ) -> Result<Option<InsightItem>, DomainError> {
        if lookup.rule_type == RuleType::Nakshatra {
            return Ok(lookup
                .nakshatra_key
                .as_deref()
                .and_then(|key| build_nakshatra_insight(key, locale)));
        }

        Ok(lookup
            .sign_key
            .as_deref()
            .and_then(|key| build_sign_insight(lookup.system, lookup.rule_type, key, locale)))
    }

    async fn get_sign_guide(
        &self,
        system: AstrologySystem,
        sign_key: &str,
        locale: Locale,
    ) -> Result<SignGuide, DomainError> {
        let sign = ZodiacSign::from_key(sign_key)
            .ok_or_else(|| DomainError::NotFound(format!("unknown zodiac sign: {sign_key}")))?;
        Ok(build_sign_guide(system, sign, locale))
    }
}

#[async_trait]
impl ChartRepository for SeedFallbackRepository {
    async fn save_chart(
        &self,
        _chart: &DualChartResult,
        _input: &BirthInput,
    ) -> Result<(), DomainError> {
        Ok(())
    }
}
