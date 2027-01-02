//! Grounded AI Astrologer use case with prompt sanitization, bounded chat history,
//! response caching, and persistent per-user daily quota via `AiAdvisor` and `AiQuotaRepository`.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};

use crate::domain::entities::{
    AiAnswer, AiQuestion, AiQuotaStatus, ChartSummary, ChatTurn, Locale,
};
use crate::domain::errors::DomainError;
use crate::domain::ports::{AiAdvisor, AiQuotaRepository};

const MAX_QUESTION_CHARS: usize = 400;
const MAX_PLANETS: usize = 12;
const MAX_CHART_FIELD_CHARS: usize = 80;
const MAX_HISTORY_TURNS: usize = 6;
const MAX_HISTORY_MSG_CHARS: usize = 2000;
const MAX_CACHE_ENTRIES: usize = 512;

#[derive(Clone)]
pub struct AskAiAdvisorUseCase {
    advisor: Arc<dyn AiAdvisor>,
    quota_repo: Arc<dyn AiQuotaRepository>,
    daily_limit: u32,
    cache: Arc<Mutex<HashMap<String, String>>>,
}

impl AskAiAdvisorUseCase {
    pub fn new(
        advisor: Arc<dyn AiAdvisor>,
        quota_repo: Arc<dyn AiQuotaRepository>,
        daily_limit: u32,
    ) -> Self {
        Self {
            advisor,
            quota_repo,
            daily_limit: daily_limit.max(1),
            cache: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    // Reads authoritative persistent usage for the current UTC day so the frontend never guesses quota.
    pub async fn quota_status(&self, raw_user_key: &str) -> Result<AiQuotaStatus, DomainError> {
        let today = current_utc_date_string();
        let user_key = normalize_user_key(raw_user_key);
        let used = self.quota_repo.get_used(&user_key, &today).await?;
        Ok(AiQuotaStatus {
            limit: self.daily_limit,
            used_today: used,
            remaining_today: self.daily_limit.saturating_sub(used),
        })
    }

    pub async fn execute(&self, question: AiQuestion) -> Result<AiAnswer, DomainError> {
        let trimmed = question.question.trim();
        if trimmed.is_empty() {
            return Err(DomainError::Validation(localized_empty_error(
                question.locale,
            )));
        }
        if trimmed.chars().count() > MAX_QUESTION_CHARS {
            return Err(DomainError::Validation(localized_length_error(
                question.locale,
            )));
        }
        validate_chart_summary(&question.chart_summary)?;

        let bounded_history = sanitize_history(&question.history);
        let compact_chart = format_compact_chart(&question.chart_summary);
        let today = current_utc_date_string();
        let cache_key = build_cache_key(
            self.advisor.model_id(),
            question.locale,
            &today,
            &compact_chart,
            &bounded_history,
            trimmed,
        );
        let user_key = normalize_user_key(&question.user_key);

        // Return cached answers without consuming persistent user quota or AI Neurons.
        if let Some(answer) = self.lookup_cached(&cache_key) {
            let used = self.quota_repo.get_used(&user_key, &today).await?;
            return Ok(AiAnswer {
                answer,
                model: self.advisor.model_id().to_string(),
                cached: true,
                remaining_today: self.daily_limit.saturating_sub(used),
                daily_limit: self.daily_limit,
                disclaimer: disclaimer_text(question.locale).to_string(),
            });
        }

        // Consume quota atomically before hitting the LLM; refund if generation fails.
        let Some(used_after) = self
            .quota_repo
            .try_consume(&user_key, &today, self.daily_limit)
            .await?
        else {
            return Err(DomainError::RateLimited(localized_quota_error(
                question.locale,
                self.daily_limit,
            )));
        };

        let system_prompt = build_system_prompt(question.locale, &today, &compact_chart);
        let user_prompt = format!("Question: {trimmed}");
        let generated = match self
            .advisor
            .generate(&system_prompt, &bounded_history, &user_prompt)
            .await
        {
            Ok(text) => text,
            Err(err) => {
                let _ = self.quota_repo.refund(&user_key, &today).await;
                return Err(err);
            }
        };

        self.store_cached(cache_key, generated.clone());
        Ok(AiAnswer {
            answer: generated,
            model: self.advisor.model_id().to_string(),
            cached: false,
            remaining_today: self.daily_limit.saturating_sub(used_after),
            daily_limit: self.daily_limit,
            disclaimer: disclaimer_text(question.locale).to_string(),
        })
    }

    fn lookup_cached(&self, cache_key: &str) -> Option<String> {
        let guard = self.cache.lock().expect("ai cache mutex poisoned");
        guard.get(cache_key).cloned()
    }

    fn store_cached(&self, cache_key: String, answer: String) {
        let mut guard = self.cache.lock().expect("ai cache mutex poisoned");
        if guard.len() >= MAX_CACHE_ENTRIES {
            guard.clear();
        }
        guard.insert(cache_key, answer);
    }
}

// Pure integer civil-from-days conversion avoids chrono/jiff dependencies inside domain/application.
fn current_utc_date_string() -> String {
    let days_since_epoch = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| (d.as_secs() / 86_400) as i64)
        .unwrap_or(0);
    let z = days_since_epoch + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = mp + if mp < 10 { 3 } else { -9 };
    let year = y + if m <= 2 { 1 } else { 0 };
    format!("{year:04}-{m:02}-{d:02}")
}

fn normalize_user_key(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        "ip:local".to_string()
    } else {
        trimmed.to_string()
    }
}

// Keeps at most the latest 6 prior turns (3 user+assistant exchanges) with bounded message
// length so follow-up context works reliably without burning free-tier Neuron quota.
fn sanitize_history(raw: &[ChatTurn]) -> Vec<ChatTurn> {
    let cleaned: Vec<ChatTurn> = raw
        .iter()
        .filter_map(|turn| {
            let trimmed = turn.content.trim();
            if trimmed.is_empty() {
                return None;
            }
            let bounded: String = trimmed.chars().take(MAX_HISTORY_MSG_CHARS).collect();
            Some(ChatTurn {
                role: turn.role,
                content: bounded,
            })
        })
        .collect();
    let start = cleaned.len().saturating_sub(MAX_HISTORY_TURNS);
    cleaned[start..].to_vec()
}

// Bounds chart summary length, planet count, and house numbers (1-12) so oversized
// or malformed payloads cannot bloat LLM prompts or bypass schema guarantees.
fn validate_chart_summary(summary: &ChartSummary) -> Result<(), DomainError> {
    validate_required_field(&summary.lagna_or_rising, "lagnaOrRising")?;
    validate_required_field(&summary.sun_sign, "sunSign")?;
    validate_required_field(&summary.moon_sign, "moonSign")?;
    validate_optional_field(summary.nakshatra.as_deref(), "nakshatra")?;
    validate_optional_field(summary.mahadasha.as_deref(), "mahadasha")?;
    validate_optional_field(summary.antardasha.as_deref(), "antardasha")?;

    if summary.planets.len() > MAX_PLANETS {
        return Err(DomainError::Validation(format!(
            "chartSummary.planets may contain at most {MAX_PLANETS} entries"
        )));
    }
    for planet in &summary.planets {
        validate_required_field(&planet.planet, "planet.planet")?;
        validate_required_field(&planet.sign, "planet.sign")?;
        if !(1..=12).contains(&planet.house) {
            return Err(DomainError::Validation(format!(
                "planet.house must be between 1 and 12 (got {})",
                planet.house
            )));
        }
    }
    Ok(())
}

fn validate_required_field(value: &str, field: &str) -> Result<(), DomainError> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err(DomainError::Validation(format!(
            "{field} must not be empty"
        )));
    }
    if trimmed.chars().count() > MAX_CHART_FIELD_CHARS {
        return Err(DomainError::Validation(format!(
            "{field} exceeds maximum {MAX_CHART_FIELD_CHARS} characters"
        )));
    }
    Ok(())
}

fn validate_optional_field(value: Option<&str>, field: &str) -> Result<(), DomainError> {
    if let Some(raw) = value {
        if raw.trim().chars().count() > MAX_CHART_FIELD_CHARS {
            return Err(DomainError::Validation(format!(
                "{field} exceeds maximum {MAX_CHART_FIELD_CHARS} characters"
            )));
        }
    }
    Ok(())
}

// Formats only astrological placements and active Dasha windows so no PII
// (name, birth date, birth time, place, or coordinates) ever reaches the LLM.
fn format_compact_chart(summary: &ChartSummary) -> String {
    let planets: Vec<String> = summary
        .planets
        .iter()
        .map(|p| {
            let retro = if p.retrograde { " (R)" } else { "" };
            format!("{} in {} house {}{}", p.planet, p.sign, p.house, retro)
        })
        .collect();

    let mut lines = vec![
        format!("System: {}", summary.system.as_str()),
        format!("Lagna/Rising: {}", summary.lagna_or_rising),
        format!("Sun Sign: {}", summary.sun_sign),
        format!("Moon Sign: {}", summary.moon_sign),
    ];
    if let Some(nak) = summary
        .nakshatra
        .as_deref()
        .filter(|s| !s.trim().is_empty())
    {
        lines.push(format!("Moon Nakshatra: {nak}"));
    }
    if !planets.is_empty() {
        lines.push(format!("Planets: {}", planets.join(", ")));
    }
    if let Some(maha) = summary
        .mahadasha
        .as_deref()
        .filter(|s| !s.trim().is_empty())
    {
        lines.push(format!("Current Mahadasha: {maha}"));
    }
    if let Some(antar) = summary
        .antardasha
        .as_deref()
        .filter(|s| !s.trim().is_empty())
    {
        lines.push(format!("Current Antardasha: {antar}"));
    }
    lines.join("\n")
}

fn build_cache_key(
    model: &str,
    locale: Locale,
    current_date: &str,
    compact_chart: &str,
    history: &[ChatTurn],
    question: &str,
) -> String {
    let norm_q: String = question
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase();
    let history_sig: String = history
        .iter()
        .map(|t| {
            let norm_t: String = t
                .content
                .split_whitespace()
                .collect::<Vec<_>>()
                .join(" ")
                .to_lowercase();
            format!("{}:{norm_t}", t.role.as_str())
        })
        .collect::<Vec<_>>()
        .join(">");
    format!(
        "{model}|{}|{current_date}|{compact_chart}|{history_sig}|{norm_q}",
        locale.as_str()
    )
}

// Includes current UTC date alongside Dasha periods so time-relative answers stay accurate
// while keeping all birth date/place/coordinate PII stripped from the LLM prompt.
fn build_system_prompt(locale: Locale, current_date: &str, compact_chart: &str) -> String {
    let lang_rule = match locale {
        Locale::En => "Reply in clear, warm, everyday English.",
        Locale::Hi => {
            "Reply in natural, easy everyday Hindi (Devanagari script). Avoid stiff literal translations."
        }
    };
    format!(
        "You are an experienced astrology guide for Rashi Darpan.\n\
         STRICT RULES:\n\
         1. Base your answer ONLY on Today's Date ({current_date}), the chart summary below, Dasha periods, and the ongoing chat history. Never invent extra planets, houses, transits, or dates.\n\
         2. Use Today's Date ({current_date}) when judging current vs. upcoming Dasha or year timing, reference relevant placements, and directly continue context for follow-up questions.\n\
         3. Stay calm and encouraging: NO fear-mongering, NO predictions of death, tragedy, or disaster.\n\
         4. NO medical, legal, or financial investment advice.\n\
         5. NEVER suggest buying gemstones, stones, or costly rituals; offer only a simple, free everyday habit/remedy.\n\
         6. Keep the answer around 150-220 words in short, readable paragraphs.\n\
         7. {lang_rule}\n\n\
         Today's Date (UTC): {current_date}\n\n\
         Chart Summary:\n{compact_chart}"
    )
}

fn disclaimer_text(locale: Locale) -> &'static str {
    match locale {
        Locale::En => {
            "Traditional astrological guidance for reflection only — not medical, legal, or financial advice."
        }
        Locale::Hi => {
            "यह पारंपरिक ज्योतिषीय मार्गदर्शन केवल आत्म-चिंतन के लिए है — चिकित्सीय, कानूनी या वित्तीय सलाह नहीं।"
        }
    }
}

fn localized_empty_error(locale: Locale) -> String {
    match locale {
        Locale::En => "Please enter a question about your chart.".to_string(),
        Locale::Hi => "कृपया अपनी कुंडली से जुड़ा कोई प्रश्न लिखें।".to_string(),
    }
}

fn localized_length_error(locale: Locale) -> String {
    match locale {
        Locale::En => "Question is too long (maximum 400 characters).".to_string(),
        Locale::Hi => "प्रश्न बहुत लंबा है (अधिकतम 400 अक्षर)।".to_string(),
    }
}

fn localized_quota_error(locale: Locale, limit: u32) -> String {
    match locale {
        Locale::En => {
            format!(
                "Daily limit reached ({limit} free AI questions per day). Please try again tomorrow."
            )
        }
        Locale::Hi => {
            format!("आज की सीमा ({limit} मुफ्त एआई प्रश्न प्रतिदिन) पूरी हो गई है। कृपया कल फिर प्रयास करें।")
        }
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicUsize, Ordering};

    use async_trait::async_trait;

    use super::*;
    use crate::domain::entities::{AstrologySystem, ChatTurnRole, CompactPlanet};

    struct MockAdvisor {
        calls: AtomicUsize,
        last_system_prompt: Mutex<String>,
        last_history: Mutex<Vec<ChatTurn>>,
    }

    impl MockAdvisor {
        fn new() -> Self {
            Self {
                calls: AtomicUsize::new(0),
                last_system_prompt: Mutex::new(String::new()),
                last_history: Mutex::new(Vec::new()),
            }
        }
    }

    #[async_trait]
    impl AiAdvisor for MockAdvisor {
        fn model_id(&self) -> &str {
            "@cf/google/gemma-4-26b-a4b-it"
        }

        async fn generate(
            &self,
            system_prompt: &str,
            history: &[ChatTurn],
            _user_prompt: &str,
        ) -> Result<String, DomainError> {
            self.calls.fetch_add(1, Ordering::SeqCst);
            *self.last_system_prompt.lock().unwrap() = system_prompt.to_string();
            *self.last_history.lock().unwrap() = history.to_vec();
            Ok("Grounded answer based on Virgo Lagna and Mercury-Venus Dasha.".to_string())
        }
    }

    fn sample_summary() -> ChartSummary {
        ChartSummary {
            system: AstrologySystem::Vedic,
            lagna_or_rising: "Kanya (Virgo)".to_string(),
            sun_sign: "Karka (Cancer)".to_string(),
            moon_sign: "Meena (Pisces)".to_string(),
            nakshatra: Some("Revati Pada 3".to_string()),
            planets: vec![
                CompactPlanet {
                    planet: "Mars".to_string(),
                    sign: "Simha (Leo)".to_string(),
                    house: 12,
                    retrograde: false,
                },
                CompactPlanet {
                    planet: "Saturn".to_string(),
                    sign: "Kumbha (Aquarius)".to_string(),
                    house: 6,
                    retrograde: false,
                },
            ],
            mahadasha: Some("Mercury (2015-01-01 to 2032-01-01)".to_string()),
            antardasha: Some("Venus (2026-01-01 to 2028-11-01)".to_string()),
        }
    }

    #[derive(Default)]
    struct TestQuotaRepo {
        counts: Mutex<HashMap<(String, String), u32>>,
    }

    #[async_trait]
    impl AiQuotaRepository for TestQuotaRepo {
        async fn get_used(&self, user_key: &str, quota_day: &str) -> Result<u32, DomainError> {
            let guard = self.counts.lock().unwrap();
            Ok(guard
                .get(&(user_key.to_string(), quota_day.to_string()))
                .copied()
                .unwrap_or(0))
        }

        async fn try_consume(
            &self,
            user_key: &str,
            quota_day: &str,
            daily_limit: u32,
        ) -> Result<Option<u32>, DomainError> {
            let mut guard = self.counts.lock().unwrap();
            let entry = guard
                .entry((user_key.to_string(), quota_day.to_string()))
                .or_insert(0);
            if *entry >= daily_limit {
                return Ok(None);
            }
            *entry += 1;
            Ok(Some(*entry))
        }

        async fn refund(&self, user_key: &str, quota_day: &str) -> Result<(), DomainError> {
            let mut guard = self.counts.lock().unwrap();
            if let Some(val) = guard.get_mut(&(user_key.to_string(), quota_day.to_string())) {
                *val = val.saturating_sub(1);
            }
            Ok(())
        }
    }

    fn test_use_case(mock: Arc<MockAdvisor>, daily_limit: u32) -> AskAiAdvisorUseCase {
        AskAiAdvisorUseCase::new(mock, Arc::new(TestQuotaRepo::default()), daily_limit)
    }

    #[tokio::test]
    async fn prompt_contains_only_chart_summary_and_caches_identical_questions() {
        let mock = Arc::new(MockAdvisor::new());
        let use_case = test_use_case(mock.clone(), 5);

        let q = AiQuestion {
            chart_summary: sample_summary(),
            question: "  When will my career improve? ".to_string(),
            history: Vec::new(),
            locale: Locale::En,
            user_key: "dev:test-device-1".to_string(),
        };

        let first = use_case.execute(q.clone()).await.unwrap();
        assert!(!first.cached);
        assert_eq!(first.remaining_today, 4);
        assert_eq!(first.daily_limit, 5);
        assert_eq!(mock.calls.load(Ordering::SeqCst), 1);

        let prompt = mock.last_system_prompt.lock().unwrap().clone();
        let expected_date_line = format!("Today's Date (UTC): {}", current_utc_date_string());
        assert!(prompt.contains(&expected_date_line));
        assert!(prompt.contains("Kanya (Virgo)"));
        assert!(prompt.contains("Revati Pada 3"));
        assert!(!prompt.contains("1995-"));
        assert!(!prompt.contains("Ahmedabad"));

        // Normalized whitespace/case hits cache without consuming quota or provider call.
        let repeat = AiQuestion {
            question: "when will my career IMPROVE?".to_string(),
            ..q
        };
        let second = use_case.execute(repeat).await.unwrap();
        assert!(second.cached);
        assert_eq!(second.remaining_today, 4);
        assert_eq!(mock.calls.load(Ordering::SeqCst), 1);
    }

    #[tokio::test]
    async fn enforces_five_questions_per_day_per_user_key_and_reports_quota() {
        let mock = Arc::new(MockAdvisor::new());
        let use_case = test_use_case(mock, 5);

        assert_eq!(
            use_case
                .quota_status("dev:user-a")
                .await
                .unwrap()
                .remaining_today,
            5
        );

        for i in 1..=5 {
            let res = use_case
                .execute(AiQuestion {
                    chart_summary: sample_summary(),
                    question: format!("Question number {i}?"),
                    history: Vec::new(),
                    locale: Locale::En,
                    user_key: "dev:user-a".to_string(),
                })
                .await
                .unwrap();
            assert_eq!(res.remaining_today, 5 - i);
            assert_eq!(
                use_case
                    .quota_status("dev:user-a")
                    .await
                    .unwrap()
                    .remaining_today,
                5 - i
            );
        }

        let sixth = use_case
            .execute(AiQuestion {
                chart_summary: sample_summary(),
                question: "Question number 6?".to_string(),
                history: Vec::new(),
                locale: Locale::En,
                user_key: "dev:user-a".to_string(),
            })
            .await
            .expect_err("6th unique question from same user key should rate-limit");
        assert!(matches!(sixth, DomainError::RateLimited(_)));

        // Different user identity still has its own 5-question allowance.
        let other_user = use_case
            .execute(AiQuestion {
                chart_summary: sample_summary(),
                question: "Question number 6?".to_string(),
                history: Vec::new(),
                locale: Locale::Hi,
                user_key: "acct:user-b".to_string(),
            })
            .await
            .unwrap();
        assert_eq!(other_user.remaining_today, 4);
    }

    #[tokio::test]
    async fn caps_conversation_history_and_separates_follow_up_cache_keys() {
        let mock = Arc::new(MockAdvisor::new());
        let use_case = test_use_case(mock.clone(), 5);

        let long_history: Vec<ChatTurn> = (1..=10)
            .map(|i| ChatTurn {
                role: if i % 2 == 1 {
                    ChatTurnRole::User
                } else {
                    ChatTurnRole::Assistant
                },
                content: format!("Turn {i}"),
            })
            .collect();

        use_case
            .execute(AiQuestion {
                chart_summary: sample_summary(),
                question: "Uske baad kya hoga?".to_string(),
                history: long_history,
                locale: Locale::Hi,
                user_key: "dev:follow-up".to_string(),
            })
            .await
            .unwrap();

        let forwarded = mock.last_history.lock().unwrap().clone();
        assert_eq!(forwarded.len(), MAX_HISTORY_TURNS);
        assert_eq!(forwarded[0].content, "Turn 5");
        assert_eq!(forwarded[5].content, "Turn 10");

        // Same follow-up question under different prior turn does not falsely hit previous cache.
        let second = use_case
            .execute(AiQuestion {
                chart_summary: sample_summary(),
                question: "Uske baad kya hoga?".to_string(),
                history: vec![ChatTurn {
                    role: ChatTurnRole::User,
                    content: "Different topic".to_string(),
                }],
                locale: Locale::Hi,
                user_key: "dev:follow-up".to_string(),
            })
            .await
            .unwrap();
        assert!(!second.cached);
        assert_eq!(mock.calls.load(Ordering::SeqCst), 2);
    }

    #[tokio::test]
    async fn rejects_empty_and_overlong_questions() {
        let mock = Arc::new(MockAdvisor::new());
        let use_case = test_use_case(mock, 5);

        let empty = use_case
            .execute(AiQuestion {
                chart_summary: sample_summary(),
                question: "   ".to_string(),
                history: Vec::new(),
                locale: Locale::En,
                user_key: "ip:127.0.0.1".to_string(),
            })
            .await
            .unwrap_err();
        assert!(matches!(empty, DomainError::Validation(_)));

        let too_long = use_case
            .execute(AiQuestion {
                chart_summary: sample_summary(),
                question: "a".repeat(MAX_QUESTION_CHARS + 1),
                history: Vec::new(),
                locale: Locale::Hi,
                user_key: "ip:127.0.0.1".to_string(),
            })
            .await
            .unwrap_err();
        assert!(matches!(too_long, DomainError::Validation(_)));
    }

    #[tokio::test]
    async fn validates_chart_summary_bounds_and_houses() {
        let mock = Arc::new(MockAdvisor::new());
        let use_case = test_use_case(mock, 5);

        let mut too_many_planets = sample_summary();
        too_many_planets.planets = (0..13)
            .map(|i| CompactPlanet {
                planet: format!("P{i}"),
                sign: "Aries".to_string(),
                house: 1,
                retrograde: false,
            })
            .collect();
        let err = use_case
            .execute(AiQuestion {
                chart_summary: too_many_planets,
                question: "Career?".to_string(),
                history: Vec::new(),
                locale: Locale::En,
                user_key: "ip:127.0.0.1".to_string(),
            })
            .await
            .unwrap_err();
        assert!(matches!(err, DomainError::Validation(_)));

        let mut bad_house = sample_summary();
        bad_house.planets[0].house = 13;
        let err = use_case
            .execute(AiQuestion {
                chart_summary: bad_house,
                question: "Career?".to_string(),
                history: Vec::new(),
                locale: Locale::En,
                user_key: "ip:127.0.0.1".to_string(),
            })
            .await
            .unwrap_err();
        assert!(matches!(err, DomainError::Validation(_)));

        let mut long_field = sample_summary();
        long_field.lagna_or_rising = "x".repeat(MAX_CHART_FIELD_CHARS + 1);
        let err = use_case
            .execute(AiQuestion {
                chart_summary: long_field,
                question: "Career?".to_string(),
                history: Vec::new(),
                locale: Locale::En,
                user_key: "ip:127.0.0.1".to_string(),
            })
            .await
            .unwrap_err();
        assert!(matches!(err, DomainError::Validation(_)));
    }
}
