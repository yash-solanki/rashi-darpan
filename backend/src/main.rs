//! Application composition root wiring domain ports to concrete adapters and graceful shutdown.

mod application;
mod config;
mod domain;
mod infrastructure;
mod presentation;

use std::net::SocketAddr;
use std::sync::Arc;

use tracing::info;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt, EnvFilter};

use crate::application::ask_ai_advisor::AskAiAdvisorUseCase;
use crate::application::calculate_dual_chart::CalculateDualChartUseCase;
use crate::application::get_guide_content::GetGuideContentUseCase;
use crate::application::match_kundli::MatchKundliUseCase;
use crate::application::search_cities::SearchCitiesUseCase;
use crate::config::AppConfig;
use crate::domain::ports::{ChartRepository, CityRepository, RuleRepository};
use crate::infrastructure::ai::coming_soon_advisor::ComingSoonAiAdvisor;
use crate::infrastructure::ephemeris::swisseph_adapter::SwissephEphemerisAdapter;
use crate::infrastructure::geo::tzf_jiff_resolver::TzfJiffResolver;
use crate::infrastructure::persistence::postgres::{
    maybe_connect_pool, PostgresChartRepository, PostgresCityRepository, PostgresRuleRepository,
};
use crate::infrastructure::persistence::seed_fallback::SeedFallbackRepository;
use crate::presentation::routes::{build_router, AppState};

struct Repositories {
    database_mode: &'static str,
    city: Arc<dyn CityRepository>,
    rule: Arc<dyn RuleRepository>,
    chart: Arc<dyn ChartRepository>,
}

pub fn build_app_state(pool: Option<sqlx::PgPool>) -> AppState {
    let repos = match pool {
        Some(pg_pool) => Repositories {
            database_mode: "postgres",
            city: Arc::new(PostgresCityRepository::new(pg_pool.clone())),
            rule: Arc::new(PostgresRuleRepository::new(pg_pool.clone())),
            chart: Arc::new(PostgresChartRepository::new(pg_pool)),
        },
        None => {
            let seed = Arc::new(SeedFallbackRepository::new());
            Repositories {
                database_mode: "in_memory_fallback",
                city: seed.clone(),
                rule: seed.clone(),
                chart: seed,
            }
        }
    };

    let ephemeris = Arc::new(SwissephEphemerisAdapter::new());
    let timezone_resolver = Arc::new(TzfJiffResolver::new());
    let ai_advisor = Arc::new(ComingSoonAiAdvisor::new());

    let calculate = CalculateDualChartUseCase::new(
        ephemeris,
        timezone_resolver,
        repos.rule.clone(),
        repos.chart,
    );
    AppState {
        database_mode: repos.database_mode,
        match_kundli: MatchKundliUseCase::new(calculate.clone()),
        calculate_dual_chart: calculate,
        search_cities: SearchCitiesUseCase::new(repos.city),
        get_guide_content: GetGuideContentUseCase::new(repos.rule),
        ask_ai_advisor: AskAiAdvisorUseCase::new(ai_advisor),
    }
}

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();

    tracing_subscriber::registry()
        .with(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("info,astro_backend=debug")),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    let cfg = AppConfig::from_env();
    let pool = maybe_connect_pool(cfg.database_url.as_deref()).await;
    let state = build_app_state(pool);

    info!(
        database_mode = state.database_mode,
        cors_origin = %cfg.frontend_origin,
        "Starting astro-backend server"
    );

    let app = build_router(state, &cfg.frontend_origin);
    let addr = SocketAddr::from(([0, 0, 0, 0], cfg.port));
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("failed to bind TCP listener");

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("axum server terminated unexpectedly");
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut sig) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            sig.recv().await;
        }
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {}
        _ = terminate => {}
    }
    info!("Shutdown signal received; draining active requests");
}

#[cfg(test)]
mod tests;
