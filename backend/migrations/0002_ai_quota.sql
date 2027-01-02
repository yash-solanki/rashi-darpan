-- Persists per-user (account or device ID) daily AI question counts across server restarts.
CREATE TABLE IF NOT EXISTS ai_daily_quota (
    identity_key TEXT NOT NULL,
    quota_day TEXT NOT NULL,
    used_count INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (identity_key, quota_day)
);

CREATE INDEX IF NOT EXISTS idx_ai_daily_quota_day ON ai_daily_quota (quota_day);
