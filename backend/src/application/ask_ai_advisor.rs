//! AI Astrologer use case validating input and delegating to `AiAdvisor`.
//! Currently backed by `ComingSoonAiAdvisor` returning `NotImplementedWip`.

use std::sync::Arc;

use crate::domain::entities::{AiAnswer, AiQuestion};
use crate::domain::errors::DomainError;
use crate::domain::ports::AiAdvisor;

#[derive(Clone)]
pub struct AskAiAdvisorUseCase {
    advisor: Arc<dyn AiAdvisor>,
}

impl AskAiAdvisorUseCase {
    pub fn new(advisor: Arc<dyn AiAdvisor>) -> Self {
        Self { advisor }
    }

    pub async fn execute(&self, question: AiQuestion) -> Result<AiAnswer, DomainError> {
        if question.question.trim().is_empty() {
            return Err(DomainError::Validation(
                "question must not be empty".to_string(),
            ));
        }
        self.advisor.ask(&question).await
    }
}
