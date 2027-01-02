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
use crate::domain::ports::{
    AiAdvisor, AiQuotaRepository, ChartRepository, CityRepository, RuleRepository,
};
use crate::infrastructure::ai::cloudflare_advisor::CloudflareAiAdvisor;
use crate::infrastructure::ai::coming_soon_advisor::ComingSoonAiAdvisor;
use crate::infrastructure::ephemeris::swisseph_adapter::SwissephEphemerisAdapter;
use crate::infrastructure::geo::tzf_jiff_resolver::TzfJiffResolver;
use crate::infrastructure::persistence::in_memory_quota::InMemoryAiQuotaRepository;
use crate::infrastructure::persistence::postgres::{
    maybe_connect_pool, PostgresAiQuotaRepository, PostgresChartRepository, PostgresCityRepository,
    PostgresRuleRepository,
};
use crate::infrastructure::persistence::seed_fallback::SeedFallbackRepository;
use crate::presentation::routes::{build_router, AppState};

struct Repositories {
    database_mode: &'static str,
    city: Arc<dyn CityRepository>,
    rule: Arc<dyn RuleRepository>,
    chart: Arc<dyn ChartRepository>,
    quota: Arc<dyn AiQuotaRepository>,
}

pub fn build_app_state(pool: Option<sqlx::PgPool>) -> AppState {
    build_app_state_with_ai(pool, Arc::new(ComingSoonAiAdvisor::new()), 5)
}

pub fn build_app_state_with_ai(
    pool: Option<sqlx::PgPool>,
    ai_advisor: Arc<dyn AiAdvisor>,
    ai_daily_limit: u32,
) -> AppState {
    let repos = match pool {
        Some(pg_pool) => Repositories {
            database_mode: "postgres",
            city: Arc::new(PostgresCityRepository::new(pg_pool.clone())),
            rule: Arc::new(PostgresRuleRepository::new(pg_pool.clone())),
            chart: Arc::new(PostgresChartRepository::new(pg_pool.clone())),
            quota: Arc::new(PostgresAiQuotaRepository::new(pg_pool)),
        },
        None => {
            let seed = Arc::new(SeedFallbackRepository::new());
            Repositories {
                database_mode: "in_memory_fallback",
                city: seed.clone(),
                rule: seed.clone(),
                chart: seed,
                quota: Arc::new(InMemoryAiQuotaRepository::new()),
            }
        }
    };

    let ephemeris = Arc::new(SwissephEphemerisAdapter::new());
    let timezone_resolver = Arc::new(TzfJiffResolver::new());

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
        ask_ai_advisor: AskAiAdvisorUseCase::new(ai_advisor, repos.quota, ai_daily_limit),
    }
}

fn resolve_ai_advisor(cfg: &AppConfig) -> Arc<dyn AiAdvisor> {
    match (&cfg.cloudflare_account_id, &cfg.cloudflare_api_token) {
        (Some(account_id), Some(api_token)) => Arc::new(CloudflareAiAdvisor::new(
            cfg.cloudflare_ai_base_url.clone(),
            account_id.clone(),
            api_token.clone(),
            cfg.cloudflare_ai_model.clone(),
        )),
        _ => Arc::new(ComingSoonAiAdvisor::new()),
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
    let ai_advisor = resolve_ai_advisor(&cfg);
    let ai_model = ai_advisor.model_id().to_string();
    let state = build_app_state_with_ai(pool, ai_advisor, cfg.ai_daily_limit);

    info!(
        database_mode = state.database_mode,
        ai_model = %ai_model,
        cors_origin = %cfg.frontend_origin,
        "Starting astro-backend server"
    );

    let app = build_router(state, &cfg.frontend_origin);
    let addr = SocketAddr::from(([0, 0, 0, 0], cfg.port));
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("failed to bind TCP listener");

    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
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
