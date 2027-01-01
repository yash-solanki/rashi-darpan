//! Grounded AI Astrologer use case with prompt sanitization, response caching,
//! and per-IP daily rate limiting backed by an exchangeable `AiAdvisor` port.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};

use crate::domain::entities::{AiAnswer, AiQuestion, ChartSummary, Locale};
use crate::domain::errors::DomainError;
use crate::domain::ports::AiAdvisor;

const MAX_QUESTION_CHARS: usize = 400;
const MAX_PLANETS: usize = 12;
const MAX_CHART_FIELD_CHARS: usize = 80;
const MAX_CACHE_ENTRIES: usize = 512;
const MAX_TRACKED_IPS: usize = 4096;

#[derive(Clone)]
pub struct AskAiAdvisorUseCase {
    advisor: Arc<dyn AiAdvisor>,
    daily_limit: u32,
    state: Arc<Mutex<AdvisorState>>,
}

#[derive(Default)]
struct AdvisorState {
    cache: HashMap<String, String>,
    quota_day: u64,
    ip_counts: HashMap<String, u32>,
}

impl AskAiAdvisorUseCase {
    pub fn new(advisor: Arc<dyn AiAdvisor>, daily_limit: u32) -> Self {
        Self {
            advisor,
            daily_limit: daily_limit.max(1),
            state: Arc::new(Mutex::new(AdvisorState::default())),
        }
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

        let compact_chart = format_compact_chart(&question.chart_summary);
        let cache_key = build_cache_key(
            self.advisor.model_id(),
            question.locale,
            &compact_chart,
            trimmed,
        );
        let today = current_utc_day();
        let ip = normalize_ip(&question.client_ip);

        // Return cached answers without consuming daily user quota or AI Neurons.
        if let Some((answer, remaining_today)) = self.lookup_cached(&cache_key, &ip, today) {
            return Ok(AiAnswer {
                answer,
                model: self.advisor.model_id().to_string(),
                cached: true,
                remaining_today,
                disclaimer: disclaimer_text(question.locale).to_string(),
            });
        }

        self.ensure_quota_available(&ip, today, question.locale)?;

        let system_prompt = build_system_prompt(question.locale);
        let user_prompt = format!("{compact_chart}\nQuestion: {trimmed}");
        let generated = self.advisor.generate(&system_prompt, &user_prompt).await?;

        let remaining_today = self.record_success(cache_key, generated.clone(), ip, today);
        Ok(AiAnswer {
            answer: generated,
            model: self.advisor.model_id().to_string(),
            cached: false,
            remaining_today,
            disclaimer: disclaimer_text(question.locale).to_string(),
        })
    }

    fn lookup_cached(&self, cache_key: &str, ip: &str, today: u64) -> Option<(String, u32)> {
        let mut guard = self.state.lock().expect("ai state mutex poisoned");
        rollover_day_if_needed(&mut guard, today);
        let used = guard.ip_counts.get(ip).copied().unwrap_or(0);
        let remaining = self.daily_limit.saturating_sub(used);
        guard
            .cache
            .get(cache_key)
            .cloned()
            .map(|ans| (ans, remaining))
    }

    fn ensure_quota_available(
        &self,
        ip: &str,
        today: u64,
        locale: Locale,
    ) -> Result<(), DomainError> {
        let mut guard = self.state.lock().expect("ai state mutex poisoned");
        rollover_day_if_needed(&mut guard, today);
        let used = guard.ip_counts.get(ip).copied().unwrap_or(0);
        if used >= self.daily_limit {
            return Err(DomainError::RateLimited(localized_quota_error(
                locale,
                self.daily_limit,
            )));
        }
        Ok(())
    }

    fn record_success(&self, cache_key: String, answer: String, ip: String, today: u64) -> u32 {
        let mut guard = self.state.lock().expect("ai state mutex poisoned");
        rollover_day_if_needed(&mut guard, today);

        if guard.cache.len() >= MAX_CACHE_ENTRIES {
            guard.cache.clear();
        }
        guard.cache.insert(cache_key, answer);

        if guard.ip_counts.len() >= MAX_TRACKED_IPS && !guard.ip_counts.contains_key(&ip) {
            guard.ip_counts.clear();
        }
        let entry = guard.ip_counts.entry(ip).or_insert(0);
        *entry = entry.saturating_add(1);
        self.daily_limit.saturating_sub(*entry)
    }
}

fn rollover_day_if_needed(state: &mut AdvisorState, today: u64) {
    if state.quota_day != today {
        state.quota_day = today;
        state.ip_counts.clear();
    }
}

fn current_utc_day() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() / 86_400)
        .unwrap_or(0)
}

fn normalize_ip(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        "local".to_string()
    } else {
        trimmed.to_string()
    }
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

fn build_cache_key(model: &str, locale: Locale, compact_chart: &str, question: &str) -> String {
    let norm_q: String = question
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase();
    format!("{model}|{}|{compact_chart}|{norm_q}", locale.as_str())
}

fn build_system_prompt(locale: Locale) -> String {
    let lang_rule = match locale {
        Locale::En => "Reply in clear, warm, everyday English.",
        Locale::Hi => {
            "Reply in natural, easy everyday Hindi (Devanagari script). Avoid stiff literal translations."
        }
    };
    format!(
        "You are an experienced astrology guide for Rashi Darpan.\n\
         STRICT RULES:\n\
         1. Base your answer ONLY on the given chart summary and Dasha periods. Never invent extra planets, houses, transits, or dates.\n\
         2. Reference the relevant placements and active Dasha timing when applicable.\n\
         3. Stay calm and encouraging: NO fear-mongering, NO predictions of death, tragedy, or disaster.\n\
         4. NO medical, legal, or financial investment advice.\n\
         5. NEVER suggest buying gemstones, stones, or costly rituals; offer only a simple, free everyday habit/remedy.\n\
         6. Keep the answer around 150-220 words in short, readable paragraphs.\n\
         7. {lang_rule}"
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
            format!("Daily limit reached ({limit} free AI questions per day). Please try again tomorrow.")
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
    use crate::domain::entities::{AstrologySystem, CompactPlanet};

    struct MockAdvisor {
        calls: AtomicUsize,
        last_user_prompt: Mutex<String>,
    }

    impl MockAdvisor {
        fn new() -> Self {
            Self {
                calls: AtomicUsize::new(0),
                last_user_prompt: Mutex::new(String::new()),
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
            _system_prompt: &str,
            user_prompt: &str,
        ) -> Result<String, DomainError> {
            self.calls.fetch_add(1, Ordering::SeqCst);
            *self.last_user_prompt.lock().unwrap() = user_prompt.to_string();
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

    #[tokio::test]
    async fn prompt_contains_only_chart_summary_and_caches_identical_questions() {
        let mock = Arc::new(MockAdvisor::new());
        let use_case = AskAiAdvisorUseCase::new(mock.clone(), 5);

        let q = AiQuestion {
            chart_summary: sample_summary(),
            question: "  When will my career improve? ".to_string(),
            locale: Locale::En,
            client_ip: "203.0.113.10".to_string(),
        };

        let first = use_case.execute(q.clone()).await.unwrap();
        assert!(!first.cached);
        assert_eq!(first.remaining_today, 4);
        assert_eq!(mock.calls.load(Ordering::SeqCst), 1);

        let prompt = mock.last_user_prompt.lock().unwrap().clone();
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
    async fn enforces_five_questions_per_day_per_ip() {
        let mock = Arc::new(MockAdvisor::new());
        let use_case = AskAiAdvisorUseCase::new(mock, 5);

        for i in 1..=5 {
            let res = use_case
                .execute(AiQuestion {
                    chart_summary: sample_summary(),
                    question: format!("Question number {i}?"),
                    locale: Locale::En,
                    client_ip: "198.51.100.7".to_string(),
                })
                .await
                .unwrap();
            assert_eq!(res.remaining_today, 5 - i);
        }

        let sixth = use_case
            .execute(AiQuestion {
                chart_summary: sample_summary(),
                question: "Question number 6?".to_string(),
                locale: Locale::En,
                client_ip: "198.51.100.7".to_string(),
            })
            .await
            .expect_err("6th unique question from same IP should rate-limit");
        assert!(matches!(sixth, DomainError::RateLimited(_)));

        // Different IP still has its own 5-question allowance.
        let other_ip = use_case
            .execute(AiQuestion {
                chart_summary: sample_summary(),
                question: "Question number 6?".to_string(),
                locale: Locale::Hi,
                client_ip: "198.51.100.8".to_string(),
            })
            .await
            .unwrap();
        assert_eq!(other_ip.remaining_today, 4);
    }

    #[tokio::test]
    async fn rejects_empty_and_overlong_questions() {
        let mock = Arc::new(MockAdvisor::new());
        let use_case = AskAiAdvisorUseCase::new(mock, 5);

        let empty = use_case
            .execute(AiQuestion {
                chart_summary: sample_summary(),
                question: "   ".to_string(),
                locale: Locale::En,
                client_ip: "127.0.0.1".to_string(),
            })
            .await
            .unwrap_err();
        assert!(matches!(empty, DomainError::Validation(_)));

        let too_long = use_case
            .execute(AiQuestion {
                chart_summary: sample_summary(),
                question: "a".repeat(MAX_QUESTION_CHARS + 1),
                locale: Locale::Hi,
                client_ip: "127.0.0.1".to_string(),
            })
            .await
            .unwrap_err();
        assert!(matches!(too_long, DomainError::Validation(_)));
    }

    #[tokio::test]
    async fn validates_chart_summary_bounds_and_houses() {
        let mock = Arc::new(MockAdvisor::new());
        let use_case = AskAiAdvisorUseCase::new(mock, 5);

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
                locale: Locale::En,
                client_ip: "127.0.0.1".to_string(),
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
                locale: Locale::En,
                client_ip: "127.0.0.1".to_string(),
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
                locale: Locale::En,
                client_ip: "127.0.0.1".to_string(),
            })
            .await
            .unwrap_err();
        assert!(matches!(err, DomainError::Validation(_)));
    }
}
