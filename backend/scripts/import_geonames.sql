-- GeoNames cities1000.txt PostgreSQL importer.
-- Usage: psql "$DATABASE_URL" -v geonames_file="/path/to/cities1000.txt" -f backend/scripts/import_geonames.sql

BEGIN;

CREATE TEMP TABLE stg_geonames (
    geoname_id BIGINT,
    name TEXT,
    ascii_name TEXT,
    alternate_names TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    feature_class TEXT,
    feature_code TEXT,
    country_code TEXT,
    cc2 TEXT,
    admin1_code TEXT,
    admin2_code TEXT,
    admin3_code TEXT,
    admin4_code TEXT,
    population BIGINT,
    elevation TEXT,
    dem TEXT,
    timezone TEXT,
    modification_date TEXT
) ON COMMIT DROP;

\copy stg_geonames FROM :'geonames_file' WITH (FORMAT text, DELIMITER E'\t', NULL '');

-- Upsert populated places into cities so re-running the script updates coordinates/populations cleanly.
INSERT INTO cities (
    geoname_id,
    name,
    ascii_name,
    country_code,
    admin1_name,
    latitude,
    longitude,
    population,
    timezone
)
SELECT
    geoname_id,
    name,
    COALESCE(NULLIF(ascii_name, ''), name),
    UPPER(LEFT(COALESCE(country_code, 'XX'), 2)),
    COALESCE(admin1_code, ''),
    latitude,
    longitude,
    COALESCE(population, 0),
    COALESCE(NULLIF(timezone, ''), 'UTC')
FROM stg_geonames
WHERE name IS NOT NULL
  AND latitude BETWEEN -90 AND 90
  AND longitude BETWEEN -180 AND 180
ON CONFLICT (geoname_id) DO UPDATE SET
    name = EXCLUDED.name,
    ascii_name = EXCLUDED.ascii_name,
    country_code = EXCLUDED.country_code,
    admin1_name = EXCLUDED.admin1_name,
    latitude = EXCLUDED.latitude,
    longitude = EXCLUDED.longitude,
    population = EXCLUDED.population,
    timezone = EXCLUDED.timezone;

COMMIT;
