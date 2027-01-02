//! Domain port traits separating application use cases from external infrastructure.

use async_trait::async_trait;

use super::entities::{
    AstrologySystem, BirthInput, ChatTurn, City, DualChartResult, InsightItem, Locale,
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
    // Returns the active model identifier so config swaps work without changing callers.
    fn model_id(&self) -> &str;

    // Generates a grounded answer given system rules, bounded history turns, and user prompt.
    async fn generate(
        &self,
        system_prompt: &str,
        history: &[ChatTurn],
        user_prompt: &str,
    ) -> Result<String, DomainError>;
}

// Persistent per-user daily quota storage so counts survive server restarts and IP changes.
#[async_trait]
pub trait AiQuotaRepository: Send + Sync {
    async fn get_used(&self, user_key: &str, quota_day: &str) -> Result<u32, DomainError>;

    // Atomically checks and increments quota if under `daily_limit`, returning the new count.
    async fn try_consume(
        &self,
        user_key: &str,
        quota_day: &str,
        daily_limit: u32,
    ) -> Result<Option<u32>, DomainError>;

    async fn refund(&self, user_key: &str, quota_day: &str) -> Result<(), DomainError>;
}
