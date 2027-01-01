//! Cloudflare Workers AI adapter implementing `AiAdvisor`.
//! Model selection is injected from config so models can be swapped without code changes.

use std::time::Duration;

use async_trait::async_trait;
use reqwest::Client;
use serde::Serialize;
use serde_json::Value;
use tracing::warn;

use crate::domain::entities::ChatTurn;
use crate::domain::errors::DomainError;
use crate::domain::ports::AiAdvisor;

pub struct CloudflareAiAdvisor {
    client: Client,
    base_url: String,
    account_id: String,
    api_token: String,
    model: String,
}

#[derive(Serialize)]
struct Message<'a> {
    role: &'a str,
    content: &'a str,
}

#[derive(Serialize)]
struct GemmaThinkingKwargs {
    enable_thinking: bool,
}

#[derive(Serialize)]
struct GemmaRunBody<'a> {
    messages: Vec<Message<'a>>,
    chat_template_kwargs: GemmaThinkingKwargs,
    max_completion_tokens: u32,
    temperature: f32,
}

#[derive(Serialize)]
struct StandardRunBody<'a> {
    messages: Vec<Message<'a>>,
    max_tokens: u32,
    temperature: f32,
}

impl CloudflareAiAdvisor {
    pub fn new(base_url: String, account_id: String, api_token: String, model: String) -> Self {
        let client = Client::builder()
            .timeout(Duration::from_secs(25))
            .build()
            .expect("failed to build reqwest client for Cloudflare AI");
        Self {
            client,
            base_url,
            account_id,
            api_token,
            model,
        }
    }
}

#[async_trait]
impl AiAdvisor for CloudflareAiAdvisor {
    fn model_id(&self) -> &str {
        &self.model
    }

    async fn generate(
        &self,
        system_prompt: &str,
        history: &[ChatTurn],
        user_prompt: &str,
    ) -> Result<String, DomainError> {
        let url = format!(
            "{}/accounts/{}/ai/run/{}",
            self.base_url, self.account_id, self.model
        );

        let mut messages = Vec::with_capacity(history.len() + 2);
        messages.push(Message {
            role: "system",
            content: system_prompt,
        });
        for turn in history {
            messages.push(Message {
                role: turn.role.as_str(),
                content: &turn.content,
            });
        }
        messages.push(Message {
            role: "user",
            content: user_prompt,
        });

        // Gemma 4 defaults to reasoning mode and can hit token caps on long Hindi replies;
        // disabling thinking keeps answers grounded, fast (~4s), and low-Neuron (~10/query).
        let req = self.client.post(&url).bearer_auth(&self.api_token);
        let req = if self.model.contains("gemma-4") {
            req.json(&GemmaRunBody {
                messages,
                chat_template_kwargs: GemmaThinkingKwargs {
                    enable_thinking: false,
                },
                max_completion_tokens: 1024,
                temperature: 0.4,
            })
        } else {
            req.json(&StandardRunBody {
                messages,
                max_tokens: 750,
                temperature: 0.4,
            })
        };

        let response = req.send().await.map_err(|err| {
            warn!(error = %err, "Cloudflare Workers AI network error");
            DomainError::ServiceUnavailable(
                "AI service is temporarily unreachable. Please try again shortly.".to_string(),
            )
        })?;

        let status = response.status();
        if status.as_u16() == 429 {
            return Err(DomainError::RateLimited(
                "Daily AI capacity has been reached. Please try again later.".to_string(),
            ));
        }

        let body: Value = response.json().await.map_err(|err| {
            warn!(status = %status, error = %err, "Invalid JSON from Cloudflare Workers AI");
            DomainError::ServiceUnavailable("Invalid response from AI service.".to_string())
        })?;

        if !status.is_success() || body.get("success").and_then(Value::as_bool) == Some(false) {
            warn!(status = %status, body = %body, "Cloudflare Workers AI returned error");
            return Err(DomainError::ServiceUnavailable(
                "AI service could not complete this request right now.".to_string(),
            ));
        }

        extract_answer_text(&body).ok_or_else(|| {
            DomainError::ServiceUnavailable("AI service returned an empty answer.".to_string())
        })
    }
}

// Supports both OpenAI chat-completions (`result.choices[0].message.content`) and
// Cloudflare native (`result.response`) payloads so swapping models via config works cleanly.
fn extract_answer_text(body: &Value) -> Option<String> {
    let result = body.get("result")?;
    let chat_text = result
        .get("choices")
        .and_then(Value::as_array)
        .and_then(|arr| arr.first())
        .and_then(|c| c.get("message"))
        .and_then(|m| m.get("content"))
        .and_then(Value::as_str);

    let raw = chat_text
        .or_else(|| result.get("response").and_then(Value::as_str))?
        .trim();

    if raw.is_empty() {
        None
    } else {
        Some(raw.to_string())
    }
}
