-- Core PostgreSQL schema for Dual-System Astrology.
-- Includes trigram city search, multilingual rule translations, and chart snapshots.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS cities (
    id BIGSERIAL PRIMARY KEY,
    geoname_id BIGINT UNIQUE,
    name TEXT NOT NULL,
    ascii_name TEXT NOT NULL,
    country_code CHAR(2) NOT NULL,
    admin1_name TEXT NOT NULL DEFAULT '',
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    population BIGINT NOT NULL DEFAULT 0,
    timezone TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- GIN trigram index accelerates partial city autocomplete queries; population index breaks ties.
CREATE INDEX IF NOT EXISTS idx_cities_ascii_name_trgm
    ON cities USING GIN (ascii_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_cities_population_desc
    ON cities (population DESC);

CREATE TABLE IF NOT EXISTS interpretation_rules (
    id BIGSERIAL PRIMARY KEY,
    system TEXT NOT NULL CHECK (system IN ('vedic', 'western')),
    rule_type TEXT NOT NULL CHECK (
        rule_type IN ('lagna', 'moon_sign', 'sun_sign', 'nakshatra', 'planet_in_house', 'transit')
    ),
    planet TEXT,
    sign_key TEXT,
    house_num SMALLINT,
    nakshatra_key TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interpretation_rules_lookup
    ON interpretation_rules (system, rule_type, sign_key, nakshatra_key, planet, house_num);

CREATE TABLE IF NOT EXISTS interpretation_translations (
    rule_id BIGINT NOT NULL REFERENCES interpretation_rules(id) ON DELETE CASCADE,
    locale VARCHAR(5) NOT NULL CHECK (locale IN ('en', 'hi')),
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    strengths TEXT[] NOT NULL DEFAULT '{}',
    watch_outs TEXT[] NOT NULL DEFAULT '{}',
    PRIMARY KEY (rule_id, locale)
);

CREATE TABLE IF NOT EXISTS saved_charts (
    id UUID PRIMARY KEY,
    name TEXT NOT NULL,
    birth_utc TIMESTAMPTZ NOT NULL,
    iana_timezone TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    chart_snapshot JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saved_charts_created_at
    ON saved_charts (created_at DESC);
