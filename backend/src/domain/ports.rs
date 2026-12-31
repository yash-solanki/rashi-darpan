//! Domain port traits separating application use cases from external infrastructure.

use async_trait::async_trait;

use super::entities::{
    AiAnswer, AiQuestion, AstrologySystem, BirthInput, City, DualChartResult, InsightItem, Locale,
    ResolvedTime, RuleType, SignGuide,
};
use super::errors::DomainError;

#[async_trait]
pub trait EphemerisEngine: Send + Sync {
    async fn calculate_dual_chart(
        &self,
        input: &BirthInput,
        birth_utc: &ResolvedTime,
        transit_utc: &ResolvedTime,
    ) -> Result<DualChartResult, DomainError>;
}

#[async_trait]
pub trait TimezoneResolver: Send + Sync {
    async fn resolve_birth_time(
        &self,
        latitude: f64,
        longitude: f64,
        date_of_birth: &str,
        time_of_birth: &str,
    ) -> Result<ResolvedTime, DomainError>;

    async fn current_utc_time(&self) -> Result<ResolvedTime, DomainError>;
}

#[async_trait]
pub trait CityRepository: Send + Sync {
    async fn search_cities(&self, query: &str, limit: usize) -> Result<Vec<City>, DomainError>;
}

#[derive(Debug, Clone)]
pub struct InsightLookup {
    pub system: AstrologySystem,
    pub rule_type: RuleType,
    pub sign_key: Option<String>,
    pub nakshatra_key: Option<String>,
    pub planet: Option<String>,
    pub house_num: Option<i16>,
}

#[async_trait]
pub trait RuleRepository: Send + Sync {
    async fn find_insight(
        &self,
        lookup: &InsightLookup,
        locale: Locale,
    ) -> Result<Option<InsightItem>, DomainError>;

    async fn get_sign_guide(
        &self,
        system: AstrologySystem,
        sign_key: &str,
        locale: Locale,
    ) -> Result<SignGuide, DomainError>;
}

#[async_trait]
pub trait ChartRepository: Send + Sync {
    async fn save_chart(
        &self,
        chart: &DualChartResult,
        input: &BirthInput,
    ) -> Result<(), DomainError>;
}

#[async_trait]
pub trait AiAdvisor: Send + Sync {
    async fn ask(&self, question: &AiQuestion) -> Result<AiAnswer, DomainError>;
}
