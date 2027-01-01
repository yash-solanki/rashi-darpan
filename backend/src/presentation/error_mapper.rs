use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Serialize;

use crate::domain::errors::DomainError;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ErrorPayload {
    status: &'static str,
    code: &'static str,
    message: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ComingSoonPayload {
    status: &'static str,
    feature: &'static str,
    message: String,
}

pub struct ApiError(pub DomainError);

impl From<DomainError> for ApiError {
    fn from(err: DomainError) -> Self {
        Self(err)
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        match self.0 {
            DomainError::NotImplementedWip(message) => (
                StatusCode::NOT_IMPLEMENTED,
                Json(ComingSoonPayload {
                    status: "coming_soon",
                    feature: "ai_astrologer",
                    message,
                }),
            )
                .into_response(),
            DomainError::Validation(msg) => (
                StatusCode::BAD_REQUEST,
                Json(ErrorPayload {
                    status: "error",
                    code: "validation_error",
                    message: msg,
                }),
            )
                .into_response(),
            DomainError::NotFound(msg) => (
                StatusCode::NOT_FOUND,
                Json(ErrorPayload {
                    status: "error",
                    code: "not_found",
                    message: msg,
                }),
            )
                .into_response(),
            DomainError::RateLimited(msg) => (
                StatusCode::TOO_MANY_REQUESTS,
                Json(ErrorPayload {
                    status: "error",
                    code: "rate_limited",
                    message: msg,
                }),
            )
                .into_response(),
            DomainError::ServiceUnavailable(msg) => (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(ErrorPayload {
                    status: "error",
                    code: "ai_unavailable",
                    message: msg,
                }),
            )
                .into_response(),
            DomainError::CalculationFailed(msg) | DomainError::Persistence(msg) => (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorPayload {
                    status: "error",
                    code: "internal_error",
                    message: msg,
                }),
            )
                .into_response(),
        }
    }
}
