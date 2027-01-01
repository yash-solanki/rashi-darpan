//! Domain-level error enum mapped to HTTP status codes in the presentation layer.

use thiserror::Error;

#[derive(Debug, Error, Clone, PartialEq, Eq)]
pub enum DomainError {
    #[error("Validation error: {0}")]
    Validation(String),

    #[error("Resource not found: {0}")]
    NotFound(String),

    #[error("Calculation failed: {0}")]
    CalculationFailed(String),

    #[error("{0}")]
    RateLimited(String),

    #[error("{0}")]
    ServiceUnavailable(String),

    #[error("{0}")]
    NotImplementedWip(String),

    #[error("Persistence error: {0}")]
    Persistence(String),
}
