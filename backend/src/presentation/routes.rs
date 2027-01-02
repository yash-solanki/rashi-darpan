//! Axum HTTP router with gzip/brotli compression, CORS, request size limits, and clean DTO mapping.

use std::convert::Infallible;
use std::net::{IpAddr, SocketAddr};

use axum::extract::{ConnectInfo, FromRequestParts, Path, Query, State};
use axum::http::header::HeaderName;
use axum::http::request::Parts;
use axum::http::{header, HeaderMap, HeaderValue, Method};
use axum::routing::{get, post};
use axum::{Json, Router};
use tower_http::compression::CompressionLayer;
use tower_http::cors::{Any, CorsLayer};
use tower_http::limit::RequestBodyLimitLayer;
use tower_http::trace::TraceLayer;

use crate::application::ask_ai_advisor::AskAiAdvisorUseCase;
use crate::application::calculate_dual_chart::CalculateDualChartUseCase;
use crate::application::get_guide_content::GetGuideContentUseCase;
use crate::application::match_kundli::MatchKundliUseCase;
use crate::application::search_cities::SearchCitiesUseCase;
use crate::domain::entities::{AiQuestion, AstrologySystem};
use crate::domain::errors::DomainError;
use crate::presentation::dto::{
    AiQuotaResponse, AskAiRequest, AskAiResponse, CalculateChartRequest, CalculateChartResponse,
    CitySearchQuery, CitySearchResponse, GuideQuery, HealthResponse, MatchRequest, MatchResponse,
    SignGuideResponse,
};
use crate::presentation::error_mapper::ApiError;

#[derive(Clone)]
pub struct AppState {
    pub database_mode: &'static str,
    pub calculate_dual_chart: CalculateDualChartUseCase,
    pub search_cities: SearchCitiesUseCase,
    pub get_guide_content: GetGuideContentUseCase,
    pub ask_ai_advisor: AskAiAdvisorUseCase,
    pub match_kundli: MatchKundliUseCase,
}

pub fn build_router(state: AppState, frontend_origin: &str) -> Router {
    let allowed_headers = [
        header::CONTENT_TYPE,
        header::ACCEPT,
        HeaderName::from_static("x-astro-user-id"),
    ];
    let cors = if let Ok(origin) = HeaderValue::from_str(frontend_origin) {
        CorsLayer::new()
            .allow_origin(origin)
            .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
            .allow_headers(allowed_headers)
    } else {
        CorsLayer::new()
            .allow_origin(Any)
            .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
            .allow_headers(allowed_headers)
    };

    Router::new()
        .route("/api/v1/health", get(health_handler))
        .route("/api/v1/cities", get(search_cities_handler))
        .route("/api/v1/charts/calculate", post(calculate_chart_handler))
        .route("/api/v1/guides/{system}/{sign_key}", get(get_guide_handler))
        .route("/api/v1/ai/ask", post(ask_ai_handler))
        .route("/api/v1/ai/quota", get(ai_quota_handler))
        .route("/api/v1/matching", post(match_handler))
        // Cap request bodies at 64 KiB and compress JSON responses with gzip/brotli.
        .layer(RequestBodyLimitLayer::new(64 * 1024))
        .layer(CompressionLayer::new())
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

async fn health_handler(State(state): State<AppState>) -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok",
        database: state.database_mode,
        service: "astro-backend",
    })
}

async fn search_cities_handler(
    State(state): State<AppState>,
    Query(query): Query<CitySearchQuery>,
) -> Result<Json<CitySearchResponse>, ApiError> {
    let limit = query.limit.unwrap_or(8);
    let cities = state.search_cities.execute(&query.q, limit).await?;
    Ok(Json(CitySearchResponse {
        cities: cities.into_iter().map(Into::into).collect(),
    }))
}

async fn calculate_chart_handler(
    State(state): State<AppState>,
    Json(payload): Json<CalculateChartRequest>,
) -> Result<Json<CalculateChartResponse>, ApiError> {
    let result = state.calculate_dual_chart.execute(payload.into()).await?;
    Ok(Json(result.into()))
}

async fn get_guide_handler(
    State(state): State<AppState>,
    Path((system_raw, sign_key)): Path<(String, String)>,
    Query(query): Query<GuideQuery>,
) -> Result<Json<SignGuideResponse>, ApiError> {
    let system = match system_raw.trim().to_ascii_lowercase().as_str() {
        "vedic" => AstrologySystem::Vedic,
        "western" => AstrologySystem::Western,
        _ => {
            return Err(ApiError(DomainError::NotFound(format!(
                "unknown astrology system: {system_raw}"
            ))));
        }
    };
    let locale = query.locale.map(Into::into).unwrap_or_default();
    let guide = state
        .get_guide_content
        .execute(system, &sign_key, locale)
        .await?;
    Ok(Json(guide.into()))
}

struct PeerIp(Option<IpAddr>);

impl<S: Send + Sync> FromRequestParts<S> for PeerIp {
    type Rejection = Infallible;

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        let ip = parts
            .extensions
            .get::<ConnectInfo<SocketAddr>>()
            .map(|c| c.0.ip());
        Ok(Self(ip))
    }
}

async fn ask_ai_handler(
    State(state): State<AppState>,
    PeerIp(peer_ip): PeerIp,
    headers: HeaderMap,
    Json(payload): Json<AskAiRequest>,
) -> Result<Json<AskAiResponse>, ApiError> {
    let user_key = extract_user_identity(&headers, peer_ip);
    let question = AiQuestion {
        chart_summary: payload.chart_summary.into(),
        question: payload.question,
        history: payload.history.into_iter().map(Into::into).collect(),
        locale: payload.locale.map(Into::into).unwrap_or_default(),
        user_key,
    };
    let answer = state.ask_ai_advisor.execute(question).await?;
    Ok(Json(answer.into()))
}

async fn ai_quota_handler(
    State(state): State<AppState>,
    PeerIp(peer_ip): PeerIp,
    headers: HeaderMap,
) -> Result<Json<AiQuotaResponse>, ApiError> {
    let user_key = extract_user_identity(&headers, peer_ip);
    let quota = state.ask_ai_advisor.quota_status(&user_key).await?;
    Ok(Json(quota.into()))
}

// Identifies the user by persistent account/device header so mobile IP switches never reset or
// scramble their daily quota; falls back to IP when unauthenticated scripts omit the header.
fn extract_user_identity(headers: &HeaderMap, peer_ip: Option<IpAddr>) -> String {
    if let Some(raw) = headers.get("x-astro-user-id").and_then(|v| v.to_str().ok()) {
        let trimmed = raw.trim();
        let valid_prefix = trimmed.starts_with("acct:") || trimmed.starts_with("dev:");
        let valid_chars = trimmed
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, ':' | '-' | '_'));
        if valid_prefix && (8..=96).contains(&trimmed.len()) && valid_chars {
            return trimmed.to_string();
        }
    }
    format!("ip:{}", extract_client_ip(headers, peer_ip))
}

// Takes the rightmost valid IpAddr from X-Forwarded-For (appended by Render's reverse proxy)
// then falls back to TCP peer IP, ignoring spoofable CF-Connecting-IP and leftmost XFF entries.
// Limitation: headerless direct callers can still rotate user_key via custom header or proxies;
// strict anti-abuse enforcement would require signed JWT sessions or Cloudflare Turnstile.
fn extract_client_ip(headers: &HeaderMap, peer_ip: Option<IpAddr>) -> String {
    if let Some(forwarded) = headers.get("x-forwarded-for").and_then(|v| v.to_str().ok()) {
        if let Some(ip) = forwarded
            .split(',')
            .rev()
            .filter_map(|part| part.trim().parse::<IpAddr>().ok())
            .next()
        {
            return ip.to_string();
        }
    }
    peer_ip
        .map(|ip| ip.to_string())
        .unwrap_or_else(|| "local".to_string())
}

async fn match_handler(
    State(state): State<AppState>,
    Json(payload): Json<MatchRequest>,
) -> Result<Json<MatchResponse>, ApiError> {
    let result = state
        .match_kundli
        .execute(payload.boy.into(), payload.girl.into())
        .await?;
    Ok(Json(result.into()))
}
