//! Axum HTTP router with gzip/brotli compression, CORS, request size limits, and clean DTO mapping.

use axum::extract::{Path, Query, State};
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
    AskAiRequest, AskAiResponse, CalculateChartRequest, CalculateChartResponse, CitySearchQuery,
    CitySearchResponse, GuideQuery, HealthResponse, MatchRequest, MatchResponse, SignGuideResponse,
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
    let cors = if let Ok(origin) = HeaderValue::from_str(frontend_origin) {
        CorsLayer::new()
            .allow_origin(origin)
            .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
            .allow_headers([header::CONTENT_TYPE, header::ACCEPT])
    } else {
        CorsLayer::new()
            .allow_origin(Any)
            .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
            .allow_headers([header::CONTENT_TYPE, header::ACCEPT])
    };

    Router::new()
        .route("/api/v1/health", get(health_handler))
        .route("/api/v1/cities", get(search_cities_handler))
        .route("/api/v1/charts/calculate", post(calculate_chart_handler))
        .route("/api/v1/guides/{system}/{sign_key}", get(get_guide_handler))
        .route("/api/v1/ai/ask", post(ask_ai_handler))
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

async fn ask_ai_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<AskAiRequest>,
) -> Result<Json<AskAiResponse>, ApiError> {
    let client_ip = extract_client_ip(&headers);
    let question = AiQuestion {
        chart_summary: payload.chart_summary.into(),
        question: payload.question,
        locale: payload.locale.map(Into::into).unwrap_or_default(),
        client_ip,
    };
    let answer = state.ask_ai_advisor.execute(question).await?;
    Ok(Json(answer.into()))
}

// Reads the edge/proxy client IP header (`cf-connecting-ip`, then `x-forwarded-for`)
// so daily per-IP rate limiting works accurately behind Cloudflare and Render.
fn extract_client_ip(headers: &HeaderMap) -> String {
    if let Some(ip) = header_str(headers, "cf-connecting-ip") {
        return ip;
    }
    if let Some(forwarded) = header_str(headers, "x-forwarded-for") {
        if let Some(first) = forwarded
            .split(',')
            .next()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            return first.to_string();
        }
    }
    header_str(headers, "x-real-ip").unwrap_or_else(|| "local".to_string())
}

fn header_str(headers: &HeaderMap, name: &str) -> Option<String> {
    headers
        .get(name)
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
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
