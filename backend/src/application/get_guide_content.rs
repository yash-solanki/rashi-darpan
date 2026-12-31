//! Public zodiac guide use case serving deterministic SEO sign pages.

use std::sync::Arc;

use crate::domain::entities::{AstrologySystem, Locale, SignGuide};
use crate::domain::errors::DomainError;
use crate::domain::ports::RuleRepository;

#[derive(Clone)]
pub struct GetGuideContentUseCase {
    rule_repository: Arc<dyn RuleRepository>,
}

impl GetGuideContentUseCase {
    pub fn new(rule_repository: Arc<dyn RuleRepository>) -> Self {
        Self { rule_repository }
    }

    pub async fn execute(
        &self,
        system: AstrologySystem,
        sign_key: &str,
        locale: Locale,
    ) -> Result<SignGuide, DomainError> {
        if sign_key.trim().is_empty() {
            return Err(DomainError::Validation(
                "signKey must not be empty".to_string(),
            ));
        }
        self.rule_repository
            .get_sign_guide(system, sign_key, locale)
            .await
    }
}
