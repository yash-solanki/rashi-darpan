//! Zero-config fallback adapter used when Cloudflare AI credentials are unset locally or in tests.

use async_trait::async_trait;

use crate::domain::entities::ChatTurn;
use crate::domain::errors::DomainError;
use crate::domain::ports::AiAdvisor;

#[derive(Debug, Default)]
pub struct ComingSoonAiAdvisor;

impl ComingSoonAiAdvisor {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl AiAdvisor for ComingSoonAiAdvisor {
    fn model_id(&self) -> &str {
        "unconfigured"
    }

    async fn generate(
        &self,
        _system_prompt: &str,
        _history: &[ChatTurn],
        _user_prompt: &str,
    ) -> Result<String, DomainError> {
        Err(DomainError::ServiceUnavailable(
            "AI Astrologer is not configured on this server yet.".to_string(),
        ))
    }
}
