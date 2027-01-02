//! Comprehensive backend verification suite covering timezone DST, J2000.0 astronomy,
//! domain math invariants, city search, bilingual insights, and Axum HTTP routes.

use std::sync::Arc;

use async_trait::async_trait;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use serde_json::Value;
use tower::ServiceExt;

use crate::domain::entities::{
    AiQuestion, AstrologySystem, BirthInput, ChartSummary, ChatTurn, CompactPlanet, Locale,
    ResolvedTime, ZodiacSign,
};
use crate::domain::errors::DomainError;
use crate::domain::math::{nakshatra_and_pada, normalize_longitude, whole_sign_house};
use crate::domain::ports::{AiAdvisor, EphemerisEngine, TimezoneResolver};
use crate::infrastructure::ephemeris::swisseph_adapter::SwissephEphemerisAdapter;
use crate::infrastructure::geo::tzf_jiff_resolver::TzfJiffResolver;
use crate::presentation::routes::build_router;
use crate::{build_app_state, build_app_state_with_ai};

#[tokio::test]
async fn timezone_ahmedabad_ist_conversion() {
    let resolver = TzfJiffResolver::new();
    let resolved = resolver
        .resolve_birth_time(23.0225, 72.5714, "1990-05-15", "10:30")
        .await
        .expect("Ahmedabad timezone should resolve");

    assert_eq!(resolved.timezone, "Asia/Kolkata");
    assert_eq!(resolved.utc_timestamp, "1990-05-15T05:00:00Z");
}

#[tokio::test]
async fn timezone_new_york_summer_edt_vs_winter_est() {
    let resolver = TzfJiffResolver::new();

    let summer = resolver
        .resolve_birth_time(40.7128, -74.0060, "2024-07-15", "12:00")
        .await
        .expect("New York summer time should resolve");
    assert_eq!(summer.timezone, "America/New_York");
    assert_eq!(summer.utc_timestamp, "2024-07-15T16:00:00Z");

    let winter = resolver
        .resolve_birth_time(40.7128, -74.0060, "2024-01-15", "12:00")
        .await
        .expect("New York winter time should resolve");
    assert_eq!(winter.timezone, "America/New_York");
    assert_eq!(winter.utc_timestamp, "2024-01-15T17:00:00Z");
}

#[tokio::test]
async fn astronomical_accuracy_at_j2000_greenwich() {
    let engine = SwissephEphemerisAdapter::new();
    let j2000 = ResolvedTime {
        timezone: "UTC".to_string(),
        utc_timestamp: "2000-01-01T12:00:00Z".to_string(),
        year: 2000,
        month: 1,
        day: 1,
        hour: 12,
        minute: 0,
        second: 0.0,
    };
    let input = BirthInput {
        name: "J2000".to_string(),
        date_of_birth: "2000-01-01".to_string(),
        time_of_birth: "12:00".to_string(),
        place_of_birth: "Greenwich".to_string(),
        latitude: 51.4769,
        longitude: 0.0,
        locale: Locale::En,
    };

    let chart = engine
        .calculate_dual_chart(&input, &j2000, &j2000)
        .await
        .expect("J2000 dual chart should compute");

    let trop_sun = chart
        .western
        .planets
        .iter()
        .find(|p| p.key == "sun")
        .expect("tropical Sun present");
    let sid_sun = chart
        .vedic
        .planets
        .iter()
        .find(|p| p.key == "sun")
        .expect("sidereal Sun present");

    assert!(
        (280.0..=281.0).contains(&trop_sun.longitude),
        "unexpected tropical Sun longitude: {}",
        trop_sun.longitude
    );
    assert_eq!(trop_sun.sign_key, "capricorn");

    assert!(
        (23.80..=23.90).contains(&chart.vedic.ayanamsa_degrees),
        "unexpected Lahiri ayanamsa: {}",
        chart.vedic.ayanamsa_degrees
    );
    assert!(
        (256.0..=257.2).contains(&sid_sun.longitude),
        "unexpected sidereal Sun longitude: {}",
        sid_sun.longitude
    );
    assert_eq!(sid_sun.sign_key, "sagittarius");

    let delta = normalize_longitude(trop_sun.longitude - sid_sun.longitude);
    assert!(
        (delta - chart.vedic.ayanamsa_degrees).abs() < 0.05,
        "tropical-sidereal delta {delta} differed from ayanamsa {}",
        chart.vedic.ayanamsa_degrees
    );

    // Verify Ketu is strictly opposite Rahu within 0.001 degrees.
    let rahu = chart
        .vedic
        .planets
        .iter()
        .find(|p| p.key == "rahu")
        .expect("Rahu present");
    let ketu = chart
        .vedic
        .planets
        .iter()
        .find(|p| p.key == "ketu")
        .expect("Ketu present");
    let expected_ketu = (rahu.longitude + 180.0) % 360.0;
    assert!((ketu.longitude - expected_ketu).abs() < 0.001);

    // Verify Whole Sign houses stay in 1..=12 and match Lagna in House 1.
    for planet in &chart.vedic.planets {
        assert!((1..=12).contains(&planet.house));
        if planet.sign_key == chart.vedic.lagna_key {
            assert_eq!(planet.house, 1);
        }
    }
}

#[test]
fn domain_nakshatra_edges_and_whole_sign_invariants() {
    let (n0, p0) = nakshatra_and_pada(0.0);
    assert_eq!(n0.key, "ashwini");
    assert_eq!(p0, 1);

    let (n1, p1) = nakshatra_and_pada(13.34);
    assert_eq!(n1.key, "bharani");
    assert_eq!(p1, 1);

    let (n_end, p_end) = nakshatra_and_pada(359.9);
    assert_eq!(n_end.key, "revati");
    assert_eq!(p_end, 4);

    // Any planet in the same 30-degree sign as the ascendant must occupy House 1.
    let asc = 65.4; // Gemini
    assert_eq!(whole_sign_house(60.1, asc), 1);
    assert_eq!(whole_sign_house(89.9, asc), 1);
    assert_eq!(whole_sign_house(90.5, asc), 2);
    assert_eq!(ZodiacSign::from_key("gemini"), Some(ZodiacSign::Gemini));
}

#[tokio::test]
async fn application_city_search_and_bilingual_dual_chart() {
    let state = build_app_state(None);

    let cities = state
        .search_cities
        .execute("Ahm", 8)
        .await
        .expect("city search should succeed");
    assert!(
        cities.iter().any(|c| c.name == "Ahmedabad"),
        "expected Ahmedabad in search results"
    );

    for locale in [Locale::En, Locale::Hi] {
        let chart = state
            .calculate_dual_chart
            .execute(BirthInput {
                name: "Aarav".to_string(),
                date_of_birth: "1996-12-27".to_string(),
                time_of_birth: "09:30".to_string(),
                place_of_birth: "Ahmedabad, India".to_string(),
                latitude: 23.0225,
                longitude: 72.5714,
                locale,
            })
            .await
            .expect("dual chart should succeed");

        assert!(!chart.vedic.insights.is_empty());
        assert!(!chart.western.insights.is_empty());
        assert!(!chart.transits.vedic_transits.is_empty());
        assert!(!chart.transits.western_transits.is_empty());
    }

    let ai_err = state
        .ask_ai_advisor
        .execute(AiQuestion {
            chart_summary: ChartSummary {
                system: AstrologySystem::Vedic,
                lagna_or_rising: "Kanya (Virgo)".to_string(),
                sun_sign: "Karka (Cancer)".to_string(),
                moon_sign: "Meena (Pisces)".to_string(),
                nakshatra: Some("Revati Pada 3".to_string()),
                planets: vec![CompactPlanet {
                    planet: "Jupiter".to_string(),
                    sign: "Vrishchika (Scorpio)".to_string(),
                    house: 3,
                    retrograde: false,
                }],
                mahadasha: Some("Mercury (2015-01-01 to 2032-01-01)".to_string()),
                antardasha: Some("Venus (2026-01-01 to 2028-11-01)".to_string()),
            },
            question: "What does Jupiter mean in my chart?".to_string(),
            history: Vec::new(),
            locale: Locale::En,
            user_key: "ip:127.0.0.1".to_string(),
        })
        .await
        .expect_err("unconfigured AI advisor should return ServiceUnavailable");
    assert!(matches!(ai_err, DomainError::ServiceUnavailable(_)));
}

#[tokio::test]
async fn http_router_serves_all_endpoints_correctly() {
    let app = build_router(build_app_state(None), "http://localhost:5173");

    // 1. Health endpoint
    let health_res = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/api/v1/health")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(health_res.status(), StatusCode::OK);
    let body_bytes = health_res.into_body().collect().await.unwrap().to_bytes();
    let health_json: Value = serde_json::from_slice(&body_bytes).unwrap();
    assert_eq!(health_json["database"], "in_memory_fallback");

    // 2. City search endpoint
    let city_res = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/api/v1/cities?q=Ahm&limit=5")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(city_res.status(), StatusCode::OK);
    let city_bytes = city_res.into_body().collect().await.unwrap().to_bytes();
    let city_json: Value = serde_json::from_slice(&city_bytes).unwrap();
    assert_eq!(city_json["cities"][0]["name"], "Ahmedabad");

    // 3. Guides endpoint
    let guide_res = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/api/v1/guides/vedic/aries?locale=hi")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(guide_res.status(), StatusCode::OK);

    // 4. Unconfigured AI endpoint -> HTTP 503
    let ai_payload = r#"{"chartSummary":{"system":"vedic","lagnaOrRising":"Kanya (Virgo)","sunSign":"Karka (Cancer)","moonSign":"Meena (Pisces)","nakshatra":"Revati Pada 3","planets":[]},"question":"Career outlook?","locale":"en"}"#;
    let ai_res = app
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/v1/ai/ask")
                .header("content-type", "application/json")
                .body(Body::from(ai_payload))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(ai_res.status(), StatusCode::SERVICE_UNAVAILABLE);
}

struct StubHttpAdvisor;

#[async_trait]
impl AiAdvisor for StubHttpAdvisor {
    fn model_id(&self) -> &str {
        "@cf/google/gemma-4-26b-a4b-it"
    }

    async fn generate(
        &self,
        _system_prompt: &str,
        history: &[ChatTurn],
        user_prompt: &str,
    ) -> Result<String, DomainError> {
        Ok(format!(
            "Sample grounded guidance (turns={}) for {user_prompt}",
            history.len()
        ))
    }
}

#[tokio::test]
async fn http_ai_ask_caches_and_rate_limits_per_ip() {
    let app = build_router(
        build_app_state_with_ai(None, Arc::new(StubHttpAdvisor), 5),
        "http://localhost:5173",
    );

    let make_req = |q: &str, spoof_idx: usize, history_json: &str| {
        let payload = format!(
            r#"{{"chartSummary":{{"system":"vedic","lagnaOrRising":"Kanya (Virgo)","sunSign":"Karka (Cancer)","moonSign":"Meena (Pisces)","nakshatra":"Revati Pada 3","planets":[]}},"question":"{q}","history":{history_json},"locale":"en"}}"#
        );
        Request::builder()
            .method("POST")
            .uri("/api/v1/ai/ask")
            .header("content-type", "application/json")
            // Varying cf-connecting-ip and leftmost XFF must not bypass rightmost proxy IP.
            .header("cf-connecting-ip", format!("1.1.1.{spoof_idx}"))
            .header(
                "x-forwarded-for",
                format!("10.0.0.{spoof_idx}, 203.0.113.55"),
            )
            .body(Body::from(payload))
            .unwrap()
    };

    let check_quota = |expected: u32| {
        let app_ref = app.clone();
        async move {
            let res = app_ref
                .oneshot(
                    Request::builder()
                        .uri("/api/v1/ai/quota")
                        .header("x-forwarded-for", "10.0.0.99, 203.0.113.55")
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(res.status(), StatusCode::OK);
            let bytes = res.into_body().collect().await.unwrap().to_bytes();
            let json: Value = serde_json::from_slice(&bytes).unwrap();
            assert_eq!(json["limit"], 5);
            assert_eq!(json["remainingToday"], expected);
        }
    };

    check_quota(5).await;

    for i in 1..=5 {
        let hist = if i == 3 {
            r#"[{"role":"user","content":"Hi"},{"role":"assistant","content":"Hello"}]"#
        } else {
            "[]"
        };
        let res = app
            .clone()
            .oneshot(make_req(&format!("Question {i}"), i, hist))
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let bytes = res.into_body().collect().await.unwrap().to_bytes();
        let json: Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(json["cached"], false);
        assert_eq!(json["remainingToday"], 5 - i);
        assert_eq!(json["dailyLimit"], 5);
        if i == 3 {
            assert!(json["answer"].as_str().unwrap().contains("turns=2"));
        }
        check_quota((5 - i) as u32).await;
    }

    // Identical question hits cache even when daily unique quota is exhausted.
    let cached_res = app
        .clone()
        .oneshot(make_req("Question 1", 9, "[]"))
        .await
        .unwrap();
    assert_eq!(cached_res.status(), StatusCode::OK);
    let cached_bytes = cached_res.into_body().collect().await.unwrap().to_bytes();
    let cached_json: Value = serde_json::from_slice(&cached_bytes).unwrap();
    assert_eq!(cached_json["cached"], true);

    // 6th distinct question returns 429 rate_limited despite spoofed headers.
    let blocked_res = app
        .clone()
        .oneshot(make_req("Question 6", 6, "[]"))
        .await
        .unwrap();
    assert_eq!(blocked_res.status(), StatusCode::TOO_MANY_REQUESTS);
    let blocked_bytes = blocked_res.into_body().collect().await.unwrap().to_bytes();
    let blocked_json: Value = serde_json::from_slice(&blocked_bytes).unwrap();
    assert_eq!(blocked_json["code"], "rate_limited");
}

#[tokio::test]
async fn http_ai_quota_persists_per_user_identity_across_ip_changes() {
    let app = build_router(
        build_app_state_with_ai(None, Arc::new(StubHttpAdvisor), 5),
        "http://localhost:5173",
    );

    for i in 1..=5 {
        let payload = format!(
            r#"{{"chartSummary":{{"system":"vedic","lagnaOrRising":"Kanya (Virgo)","sunSign":"Karka (Cancer)","moonSign":"Meena (Pisces)","nakshatra":"Revati Pada 3","planets":[]}},"question":"Mobile Q {i}","history":[],"locale":"en"}}"#
        );
        // Simulate carrier IP changing on every cellular request for the same device ID.
        let req = Request::builder()
            .method("POST")
            .uri("/api/v1/ai/ask")
            .header("content-type", "application/json")
            .header("x-astro-user-id", "dev:mobile-device-1234")
            .header("x-forwarded-for", format!("198.51.100.{i}"))
            .body(Body::from(payload))
            .unwrap();
        let res = app.clone().oneshot(req).await.unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let bytes = res.into_body().collect().await.unwrap().to_bytes();
        let json: Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(json["remainingToday"], 5 - i);
    }

    let quota_res = app
        .oneshot(
            Request::builder()
                .uri("/api/v1/ai/quota")
                .header("x-astro-user-id", "dev:mobile-device-1234")
                .header("x-forwarded-for", "203.0.113.200")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(quota_res.status(), StatusCode::OK);
    let bytes = quota_res.into_body().collect().await.unwrap().to_bytes();
    let json: Value = serde_json::from_slice(&bytes).unwrap();
    assert_eq!(json["remainingToday"], 0);
}
