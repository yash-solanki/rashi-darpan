//! In-memory fallback repository combining `seed_cities` and `seed_rules`.
//! Allows full local execution and tests when `DATABASE_URL` is unset.

use async_trait::async_trait;

use crate::domain::entities::{
    AstrologySystem, BirthInput, City, DualChartResult, InsightItem, Locale, RuleType, SignGuide,
    ZodiacSign,
};
use crate::domain::errors::DomainError;
use crate::domain::ports::{ChartRepository, CityRepository, InsightLookup, RuleRepository};

use super::india_cities::india_cities;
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

        // Search curated global seeds plus the embedded India towns together.
        // This keeps small Indian birthplaces findable before any DB import runs.
        let candidates = SEED_CITIES
            .iter()
            .map(|c| c.to_city())
            .chain(india_cities().iter().map(|c| c.to_city()));
        let mut matches: Vec<(u8, i64, City)> = candidates
            .filter_map(|city| {
                let name_lc = city.name.to_ascii_lowercase();
                let state_lc = city.state.to_ascii_lowercase();
                if name_lc.starts_with(&needle) {
                    Some((0, city.population, city))
                } else if name_lc.contains(&needle) || state_lc.contains(&needle) {
                    Some((1, city.population, city))
                } else {
                    None
                }
            })
            .collect();

        // Rank prefix matches ahead of substring matches, then break ties by population.
        matches.sort_by(|a, b| a.0.cmp(&b.0).then_with(|| b.1.cmp(&a.1)));
        // Drop duplicates (same town in both datasets), keeping the best-ranked row.
        let mut seen = std::collections::HashSet::new();
        let results = matches
            .into_iter()
            .filter(|(_, _, c)| {
                seen.insert(format!(
                    "{}|{}",
                    c.name.to_ascii_lowercase(),
                    c.state.to_ascii_lowercase()
                ))
            })
            .take(limit)
            .map(|(_, _, c)| c)
            .collect();
        Ok(results)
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
