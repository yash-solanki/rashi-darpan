//! Offline coordinate-to-IANA timezone resolver using `tzf-rs` and `jiff`.
//! `DefaultFinder` is initialized once via `LazyLock` to avoid reloading polygon indexes per request.

use std::sync::LazyLock;

use async_trait::async_trait;
use jiff::civil::{Date, DateTime, Time};
use jiff::tz::TimeZone;
use jiff::Timestamp;
use tzf_rs::DefaultFinder;

use crate::domain::entities::ResolvedTime;
use crate::domain::errors::DomainError;
use crate::domain::ports::TimezoneResolver;

static TZ_FINDER: LazyLock<DefaultFinder> = LazyLock::new(DefaultFinder::new);

#[derive(Debug, Default)]
pub struct TzfJiffResolver;

impl TzfJiffResolver {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl TimezoneResolver for TzfJiffResolver {
    async fn resolve_birth_time(
        &self,
        latitude: f64,
        longitude: f64,
        date_of_birth: &str,
        time_of_birth: &str,
    ) -> Result<ResolvedTime, DomainError> {
        let date: Date = date_of_birth.trim().parse().map_err(|_| {
            DomainError::Validation("dateOfBirth must be formatted as YYYY-MM-DD".to_string())
        })?;
        let time: Time = time_of_birth.trim().parse().map_err(|_| {
            DomainError::Validation(
                "timeOfBirth must be formatted as HH:MM or HH:MM:SS".to_string(),
            )
        })?;

        // NOTE: tzf-rs expects (longitude, latitude) — passing latitude first yields wrong timezones.
        let tz_name = TZ_FINDER.get_tz_name(longitude, latitude);
        let iana_name = if tz_name.is_empty() {
            "UTC".to_string()
        } else {
            tz_name.to_string()
        };

        let tz = TimeZone::get(&iana_name).unwrap_or(TimeZone::UTC);
        let local_dt = DateTime::from_parts(date, time);
        let zoned_local = tz.to_zoned_datetime(local_dt).map_err(|err| {
            DomainError::CalculationFailed(format!(
                "failed to resolve local time in timezone {iana_name}: {err}"
            ))
        })?;

        let utc = zoned_local.with_time_zone(TimeZone::UTC);
        Ok(ResolvedTime {
            timezone: iana_name,
            utc_timestamp: zoned_local.timestamp().to_string(),
            year: i32::from(utc.year()),
            month: i32::from(utc.month()),
            day: i32::from(utc.day()),
            hour: i32::from(utc.hour()),
            minute: i32::from(utc.minute()),
            second: f64::from(utc.second()),
        })
    }

    async fn current_utc_time(&self) -> Result<ResolvedTime, DomainError> {
        let utc = Timestamp::now().to_zoned_datetime(TimeZone::UTC);
        Ok(ResolvedTime {
            timezone: "UTC".to_string(),
            utc_timestamp: utc.timestamp().to_string(),
            year: i32::from(utc.year()),
            month: i32::from(utc.month()),
            day: i32::from(utc.day()),
            hour: i32::from(utc.hour()),
            minute: i32::from(utc.minute()),
            second: f64::from(utc.second()),
        })
    }
}
