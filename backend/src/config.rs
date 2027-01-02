use std::env;

#[derive(Debug, Clone)]
pub struct AppConfig {
    pub port: u16,
    pub database_url: Option<String>,
    pub frontend_origin: String,
    pub cloudflare_ai_base_url: String,
    pub cloudflare_account_id: Option<String>,
    pub cloudflare_api_token: Option<String>,
    pub cloudflare_ai_model: String,
    pub ai_daily_limit: u32,
}

impl AppConfig {
    // Load typed configuration from environment variables with zero-config local defaults
    // so tests and local dev boot without external database or AI credentials.
    pub fn from_env() -> Self {
        let port = env::var("PORT")
            .ok()
            .and_then(|v| v.parse::<u16>().ok())
            .unwrap_or(8080);

        let database_url = non_empty_env("DATABASE_URL");
        let frontend_origin =
            non_empty_env("FRONTEND_ORIGIN").unwrap_or_else(|| "http://localhost:5173".to_string());

        let cloudflare_ai_base_url = non_empty_env("CLOUDFLARE_AI_BASE_URL")
            .map(|v| v.trim_end_matches('/').to_string())
            .unwrap_or_else(|| "https://api.cloudflare.com/client/v4".to_string());
        let cloudflare_account_id = non_empty_env("CLOUDFLARE_ACCOUNT_ID");
        let cloudflare_api_token = non_empty_env("CLOUDFLARE_API_TOKEN");
        let cloudflare_ai_model = non_empty_env("CLOUDFLARE_AI_MODEL")
            .unwrap_or_else(|| "@cf/google/gemma-4-26b-a4b-it".to_string());
        let ai_daily_limit = env::var("AI_DAILY_LIMIT_PER_IP")
            .ok()
            .and_then(|v| v.parse::<u32>().ok())
            .filter(|v| *v > 0)
            .unwrap_or(5);

        Self {
            port,
            database_url,
            frontend_origin,
            cloudflare_ai_base_url,
            cloudflare_account_id,
            cloudflare_api_token,
            cloudflare_ai_model,
            ai_daily_limit,
        }
    }
}

fn non_empty_env(name: &str) -> Option<String> {
    env::var(name)
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
}
