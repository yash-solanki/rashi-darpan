//! Thread-safe in-memory AI daily quota fallback used when DATABASE_URL is unset locally.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use async_trait::async_trait;

use crate::domain::errors::DomainError;
use crate::domain::ports::AiQuotaRepository;

const MAX_TRACKED_KEYS: usize = 4096;

#[derive(Debug, Default, Clone)]
pub struct InMemoryAiQuotaRepository {
    state: Arc<Mutex<QuotaMap>>,
}

#[derive(Debug, Default)]
struct QuotaMap {
    active_day: String,
    counts: HashMap<String, u32>,
}

impl InMemoryAiQuotaRepository {
    pub fn new() -> Self {
        Self::default()
    }
}

#[async_trait]
impl AiQuotaRepository for InMemoryAiQuotaRepository {
    async fn get_used(&self, user_key: &str, quota_day: &str) -> Result<u32, DomainError> {
        let mut guard = self.state.lock().expect("quota mutex poisoned");
        rollover(&mut guard, quota_day);
        Ok(guard.counts.get(user_key).copied().unwrap_or(0))
    }

    async fn try_consume(
        &self,
        user_key: &str,
        quota_day: &str,
        daily_limit: u32,
    ) -> Result<Option<u32>, DomainError> {
        let mut guard = self.state.lock().expect("quota mutex poisoned");
        rollover(&mut guard, quota_day);
        let used = guard.counts.get(user_key).copied().unwrap_or(0);
        if used >= daily_limit {
            return Ok(None);
        }
        if guard.counts.len() >= MAX_TRACKED_KEYS && !guard.counts.contains_key(user_key) {
            guard.counts.clear();
        }
        let next = used.saturating_add(1);
        guard.counts.insert(user_key.to_string(), next);
        Ok(Some(next))
    }

    async fn refund(&self, user_key: &str, quota_day: &str) -> Result<(), DomainError> {
        let mut guard = self.state.lock().expect("quota mutex poisoned");
        rollover(&mut guard, quota_day);
        if let Some(count) = guard.counts.get_mut(user_key) {
            *count = count.saturating_sub(1);
        }
        Ok(())
    }
}

fn rollover(map: &mut QuotaMap, quota_day: &str) {
    if map.active_day != quota_day {
        map.active_day = quota_day.to_string();
        map.counts.clear();
    }
}
