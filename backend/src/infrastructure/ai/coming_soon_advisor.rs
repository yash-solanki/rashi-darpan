//! Reserved WIP adapter for the upcoming personalized AI Astrologer.
//! Returns a localized 501-mapped domain error while the endpoint contract is finalized.

use async_trait::async_trait;

use crate::domain::entities::{AiAnswer, AiQuestion, Locale};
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
    async fn ask(&self, question: &AiQuestion) -> Result<AiAnswer, DomainError> {
        let message = match question.locale {
            Locale::En => {
                "Personalized AI Q&A powered by your birth chart and live planetary transits is coming soon (WIP)."
            }
            Locale::Hi => {
                "आपकी जन्म कुंडली और वर्तमान ग्रह गोचर पर आधारित व्यक्तिगत एआई प्रश्नोत्तर सुविधा जल्द आ रही है (WIP)।"
            }
        };
        Err(DomainError::NotImplementedWip(message.to_string()))
    }
}
