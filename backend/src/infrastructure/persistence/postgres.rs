//! PostgreSQL SQLx adapters tuned for Neon serverless Postgres.
//! Falls back to `SeedFallbackRepository` when Postgres rows are not populated yet.

use std::time::Duration;

use async_trait::async_trait;
use serde::Serialize;
use sqlx::postgres::PgPoolOptions;
use sqlx::{PgPool, Row};
use tracing::{info, warn};
use uuid::Uuid;

use crate::domain::entities::{
    AstrologySystem, BirthInput, City, DualChartResult, InsightItem, Locale, PlanetPlacement,
    SignGuide,
};
use crate::domain::errors::DomainError;
use crate::domain::ports::{
    AiQuotaRepository, ChartRepository, CityRepository, InsightLookup, RuleRepository,
};

use super::in_memory_quota::InMemoryAiQuotaRepository;
use super::seed_fallback::SeedFallbackRepository;

/// Connects a tuned SQLx pool for serverless Postgres (Neon), returning `None` if `DATABASE_URL` is unset.
pub async fn maybe_connect_pool(database_url: Option<&str>) -> Option<PgPool> {
    let url = database_url.map(str::trim).filter(|s| !s.is_empty())?;

    let pool = PgPoolOptions::new()
        .max_connections(5)
        .min_connections(0)
        .acquire_timeout(Duration::from_secs(5))
        .idle_timeout(Duration::from_secs(60))
        .connect(url)
        .await;

    match pool {
        Ok(pg_pool) => {
            if let Err(err) = sqlx::migrate!("./migrations").run(&pg_pool).await {
                warn!(error = %err, "Migration step returned a warning; continuing with existing schema");
            }
            info!("Connected to PostgreSQL persistence pool");
            Some(pg_pool)
        }
        Err(err) => {
            warn!(
                error = %err,
                "PostgreSQL connection failed; falling back to in-memory seed repository"
            );
            None
        }
    }
}

#[derive(Debug, Clone)]
pub struct PostgresCityRepository {
    pool: PgPool,
    fallback: SeedFallbackRepository,
}

impl PostgresCityRepository {
    pub fn new(pool: PgPool) -> Self {
        Self {
            pool,
            fallback: SeedFallbackRepository::new(),
        }
    }
}

#[async_trait]
impl CityRepository for PostgresCityRepository {
    async fn search_cities(&self, query: &str, limit: usize) -> Result<Vec<City>, DomainError> {
        let trimmed = query.trim();
        if trimmed.is_empty() {
            return Ok(Vec::new());
        }

        let prefix_pattern = format!("{trimmed}%");
        let contains_pattern = format!("%{trimmed}%");
        let rows = sqlx::query(
            r#"
            SELECT name, ascii_name, admin1_name, country_code, latitude, longitude, population, timezone
            FROM cities
            WHERE ascii_name ILIKE $1 OR ascii_name % $2
            ORDER BY
                CASE WHEN ascii_name ILIKE $3 THEN 0 ELSE 1 END ASC,
                similarity(ascii_name, $2) DESC,
                population DESC
            LIMIT $4
            "#,
        )
        .bind(&contains_pattern)
        .bind(trimmed)
        .bind(&prefix_pattern)
        .bind(limit as i64)
        .fetch_all(&self.pool)
        .await;

        match rows {
            Ok(records) if !records.is_empty() => {
                let mut cities: Vec<City> = records
                    .into_iter()
                    .map(|r| City {
                        name: r.get("name"),
                        ascii_name: r.get("ascii_name"),
                        state: r.get("admin1_name"),
                        country_code: r.get::<String, _>("country_code").trim().to_string(),
                        latitude: r.get("latitude"),
                        longitude: r.get("longitude"),
                        population: r.get("population"),
                        timezone: r.get("timezone"),
                    })
                    .collect();
                // Fill remaining slots from embedded towns so a partial DB import
                // can never hide small birthplaces the fallback already knows.
                if cities.len() < limit {
                    let fallback = self.fallback.search_cities(query, limit).await?;
                    for city in fallback {
                        let duplicate = cities.iter().any(|c| {
                            c.name.eq_ignore_ascii_case(&city.name)
                                && c.state.eq_ignore_ascii_case(&city.state)
                        });
                        if !duplicate && cities.len() < limit {
                            cities.push(city);
                        }
                    }
                }
                Ok(cities)
            }
            Ok(_) => self.fallback.search_cities(query, limit).await,
            Err(err) => {
                warn!(error = %err, "Postgres city search failed; serving seed fallback");
                self.fallback.search_cities(query, limit).await
            }
        }
    }
}

#[derive(Debug, Clone)]
pub struct PostgresRuleRepository {
    pool: PgPool,
    fallback: SeedFallbackRepository,
}

impl PostgresRuleRepository {
    pub fn new(pool: PgPool) -> Self {
        Self {
            pool,
            fallback: SeedFallbackRepository::new(),
        }
    }
}

#[async_trait]
impl RuleRepository for PostgresRuleRepository {
    async fn find_insight(
        &self,
        lookup: &InsightLookup,
        locale: Locale,
    ) -> Result<Option<InsightItem>, DomainError> {
        let row = sqlx::query(
            r#"
            SELECT t.title, t.summary, t.strengths, t.watch_outs
            FROM interpretation_rules r
            JOIN interpretation_translations t ON t.rule_id = r.id
            WHERE r.system = $1
              AND r.rule_type = $2
              AND ($3::text IS NULL OR r.sign_key = $3)
              AND ($4::text IS NULL OR r.nakshatra_key = $4)
              AND ($5::text IS NULL OR r.planet = $5)
              AND ($6::smallint IS NULL OR r.house_num = $6)
              AND t.locale = $7
            LIMIT 1
            "#,
        )
        .bind(lookup.system.as_str())
        .bind(lookup.rule_type.as_str())
        .bind(&lookup.sign_key)
        .bind(&lookup.nakshatra_key)
        .bind(&lookup.planet)
        .bind(lookup.house_num)
        .bind(locale.as_str())
        .fetch_optional(&self.pool)
        .await;

        match row {
            Ok(Some(rec)) => Ok(Some(InsightItem {
                rule_type: lookup.rule_type.as_str().to_string(),
                title: rec.get("title"),
                summary: rec.get("summary"),
                strengths: rec.get("strengths"),
                watch_outs: rec.get("watch_outs"),
            })),
            Ok(None) => self.fallback.find_insight(lookup, locale).await,
            Err(err) => {
                warn!(error = %err, "Postgres rule lookup failed; serving seed fallback");
                self.fallback.find_insight(lookup, locale).await
            }
        }
    }

    async fn get_sign_guide(
        &self,
        system: AstrologySystem,
        sign_key: &str,
        locale: Locale,
    ) -> Result<SignGuide, DomainError> {
        self.fallback.get_sign_guide(system, sign_key, locale).await
    }
}

#[derive(Debug, Clone)]
pub struct PostgresChartRepository {
    pool: PgPool,
}

impl PostgresChartRepository {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SnapshotPlanet<'a> {
    key: &'a str,
    sign_key: &'a str,
    longitude: f64,
    house: u8,
    retrograde: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ChartSnapshot<'a> {
    locale: &'a str,
    vedic_lagna: &'a str,
    vedic_moon: &'a str,
    western_sun: &'a str,
    western_rising: &'a str,
    vedic_planets: Vec<SnapshotPlanet<'a>>,
    western_planets: Vec<SnapshotPlanet<'a>>,
}

fn map_snapshot_planets(planets: &[PlanetPlacement]) -> Vec<SnapshotPlanet<'_>> {
    planets
        .iter()
        .map(|p| SnapshotPlanet {
            key: &p.key,
            sign_key: &p.sign_key,
            longitude: p.longitude,
            house: p.house,
            retrograde: p.retrograde,
        })
        .collect()
}

#[async_trait]
impl ChartRepository for PostgresChartRepository {
    async fn save_chart(
        &self,
        chart: &DualChartResult,
        input: &BirthInput,
    ) -> Result<(), DomainError> {
        let id = Uuid::parse_str(&chart.id).unwrap_or_else(|_| Uuid::new_v4());
        let snapshot = serde_json::to_value(ChartSnapshot {
            locale: chart.locale.as_str(),
            vedic_lagna: &chart.vedic.lagna_key,
            vedic_moon: &chart.vedic.moon_sign_key,
            western_sun: &chart.western.sun_sign_key,
            western_rising: &chart.western.rising_sign_key,
            vedic_planets: map_snapshot_planets(&chart.vedic.planets),
            western_planets: map_snapshot_planets(&chart.western.planets),
        })
        .map_err(|err| DomainError::Persistence(err.to_string()))?;

        sqlx::query(
            r#"
            INSERT INTO saved_charts (
                id, name, birth_utc, iana_timezone, latitude, longitude, chart_snapshot
            )
            VALUES ($1, $2, $3::timestamptz, $4, $5, $6, $7)
            "#,
        )
        .bind(id)
        .bind(&chart.name)
        .bind(&chart.utc_timestamp)
        .bind(&chart.timezone)
        .bind(input.latitude)
        .bind(input.longitude)
        .bind(snapshot)
        .execute(&self.pool)
        .await
        .map_err(|err| DomainError::Persistence(format!("saved_charts insert failed: {err}")))?;

        Ok(())
    }
}

// Persists per-user daily AI usage in Neon Postgres so counts survive server restarts.
#[derive(Debug, Clone)]
pub struct PostgresAiQuotaRepository {
    pool: PgPool,
    fallback: InMemoryAiQuotaRepository,
}

impl PostgresAiQuotaRepository {
    pub fn new(pool: PgPool) -> Self {
        Self {
            pool,
            fallback: InMemoryAiQuotaRepository::new(),
        }
    }
}

#[async_trait]
impl AiQuotaRepository for PostgresAiQuotaRepository {
    async fn get_used(&self, user_key: &str, quota_day: &str) -> Result<u32, DomainError> {
        let row = sqlx::query(
            "SELECT used_count FROM ai_daily_quota WHERE identity_key = $1 AND quota_day = $2",
        )
        .bind(user_key)
        .bind(quota_day)
        .fetch_optional(&self.pool)
        .await;

        match row {
            Ok(Some(record)) => Ok(record.get::<i32, _>("used_count").max(0) as u32),
            Ok(None) => Ok(0),
            Err(err) => {
                warn!(error = %err, "ai_daily_quota lookup failed; using memory fallback");
                self.fallback.get_used(user_key, quota_day).await
            }
        }
    }

    async fn try_consume(
        &self,
        user_key: &str,
        quota_day: &str,
        daily_limit: u32,
    ) -> Result<Option<u32>, DomainError> {
        let seed_res = sqlx::query(
            r#"
            INSERT INTO ai_daily_quota (identity_key, quota_day, used_count)
            VALUES ($1, $2, 0)
            ON CONFLICT (identity_key, quota_day) DO NOTHING
            "#,
        )
        .bind(user_key)
        .bind(quota_day)
        .execute(&self.pool)
        .await;

        if let Err(err) = seed_res {
            warn!(error = %err, "ai_daily_quota insert failed; using memory fallback");
            return self
                .fallback
                .try_consume(user_key, quota_day, daily_limit)
                .await;
        }

        let updated = sqlx::query(
            r#"
            UPDATE ai_daily_quota
            SET used_count = used_count + 1, updated_at = NOW()
            WHERE identity_key = $1 AND quota_day = $2 AND used_count < $3
            RETURNING used_count
            "#,
        )
        .bind(user_key)
        .bind(quota_day)
        .bind(daily_limit as i32)
        .fetch_optional(&self.pool)
        .await;

        match updated {
            Ok(Some(record)) => Ok(Some(record.get::<i32, _>("used_count").max(0) as u32)),
            Ok(None) => Ok(None),
            Err(err) => {
                warn!(error = %err, "ai_daily_quota consume failed; using memory fallback");
                self.fallback
                    .try_consume(user_key, quota_day, daily_limit)
                    .await
            }
        }
    }

    async fn refund(&self, user_key: &str, quota_day: &str) -> Result<(), DomainError> {
        let res = sqlx::query(
            r#"
            UPDATE ai_daily_quota
            SET used_count = GREATEST(0, used_count - 1), updated_at = NOW()
            WHERE identity_key = $1 AND quota_day = $2
            "#,
        )
        .bind(user_key)
        .bind(quota_day)
        .execute(&self.pool)
        .await;

        if let Err(err) = res {
            warn!(error = %err, "ai_daily_quota refund failed; using memory fallback");
            return self.fallback.refund(user_key, quota_day).await;
        }
        Ok(())
    }
}
