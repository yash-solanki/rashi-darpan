//! City autocomplete use case validating queries and delegating to `CityRepository`.

use std::sync::Arc;

use crate::domain::entities::City;
use crate::domain::errors::DomainError;
use crate::domain::ports::CityRepository;

#[derive(Clone)]
pub struct SearchCitiesUseCase {
    city_repository: Arc<dyn CityRepository>,
}

impl SearchCitiesUseCase {
    pub fn new(city_repository: Arc<dyn CityRepository>) -> Self {
        Self { city_repository }
    }

    pub async fn execute(&self, query: &str, limit: usize) -> Result<Vec<City>, DomainError> {
        let trimmed = query.trim();
        if trimmed.len() < 2 {
            return Ok(Vec::new());
        }
        let bounded_limit = limit.clamp(1, 20);
        self.city_repository
            .search_cities(trimmed, bounded_limit)
            .await
    }
}
