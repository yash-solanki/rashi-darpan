//! Embedded GeoNames cities500 India extract so small towns work without a DB import.
//! Parsed once on first search; the TSV is the source of truth and stays reviewable.

use std::sync::OnceLock;

use crate::domain::entities::City;

const INDIA_CITIES_TSV: &str = include_str!("../../../data/india_cities.tsv");

/// One parsed row from the embedded India dataset.
pub struct IndiaCity {
    pub name: String,
    pub state: String,
    pub latitude: f64,
    pub longitude: f64,
    pub population: i64,
}

impl IndiaCity {
    pub fn to_city(&self) -> City {
        City {
            name: self.name.clone(),
            ascii_name: self.name.clone(),
            state: self.state.clone(),
            country_code: "IN".to_string(),
            latitude: self.latitude,
            longitude: self.longitude,
            population: self.population,
            timezone: "Asia/Kolkata".to_string(),
        }
    }
}

/// All embedded Indian towns, parsed lazily exactly once per process.
pub fn india_cities() -> &'static [IndiaCity] {
    static CITIES: OnceLock<Vec<IndiaCity>> = OnceLock::new();
    CITIES.get_or_init(|| INDIA_CITIES_TSV.lines().filter_map(parse_row).collect())
}

/// Parse one TSV row, skipping the header comment and any malformed line.
fn parse_row(line: &str) -> Option<IndiaCity> {
    if line.starts_with('#') {
        return None;
    }
    let mut fields = line.split('\t');
    Some(IndiaCity {
        name: fields.next()?.to_string(),
        state: fields.next()?.to_string(),
        latitude: fields.next()?.parse().ok()?,
        longitude: fields.next()?.parse().ok()?,
        population: fields.next()?.parse().ok()?,
    })
}

#[cfg(test)]
mod tests {
    use super::india_cities;

    #[test]
    fn embedded_dataset_covers_small_towns_like_sadri() {
        let cities = india_cities();
        assert!(cities.len() > 7_000, "expected full India extract");
        let sadri = cities
            .iter()
            .find(|c| c.name == "Sadri" && c.state == "Rajasthan")
            .expect("Sadri, Rajasthan must be searchable");
        assert!((sadri.latitude - 25.18555).abs() < 0.001);
        assert!((sadri.longitude - 73.45288).abs() < 0.001);
    }
}
