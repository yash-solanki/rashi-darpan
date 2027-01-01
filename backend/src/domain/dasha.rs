//! Vimshottari dasha: pure date math from the Moon's sidereal longitude.
//! The 120-year cycle order/years are the classical Parashari sequence.

/// (lord key, mahadasha years) in cycle order starting from Ketu.
pub const DASHA_LORDS: [(&str, f64); 9] = [
    ("ketu", 7.0),
    ("venus", 20.0),
    ("sun", 6.0),
    ("moon", 10.0),
    ("mars", 7.0),
    ("rahu", 18.0),
    ("jupiter", 16.0),
    ("saturn", 19.0),
    ("mercury", 17.0),
];

#[derive(Debug, Clone, PartialEq)]
pub struct Pratyantardasha {
    pub lord: &'static str,
    pub start: String,
    pub end: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Antardasha {
    pub lord: &'static str,
    pub start: String,
    pub end: String,
    pub pratyantardashas: Vec<Pratyantardasha>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Mahadasha {
    pub lord: &'static str,
    pub start: String,
    pub end: String,
    pub antardashas: Vec<Antardasha>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct VimshottariDasha {
    pub starting_lord: &'static str,
    pub balance_years: f64,
    pub periods: Vec<Mahadasha>,
}

// Civil date <-> day count (Howard Hinnant's algorithm), no date crate needed
// so the domain stays dependency-free.
fn days_from_civil(y: i64, m: u32, d: u32) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let mp = ((m + 9) % 12) as i64;
    let doy = (153 * mp + 2) / 5 + d as i64 - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

fn civil_from_days(z: i64) -> (i64, u32, u32) {
    let z = z + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    (if m <= 2 { y + 1 } else { y }, m, d)
}

fn format_date(days: i64) -> String {
    let (y, m, d) = civil_from_days(days);
    format!("{y:04}-{m:02}-{d:02}")
}

/// Build dasha periods from birth date (YYYY-MM-DD) and Moon longitude.
/// One dasha year uses 365.25 days, the common software convention.
pub fn vimshottari(birth_date: &str, moon_longitude: f64) -> Option<VimshottariDasha> {
    let mut parts = birth_date.split('-');
    let year: i64 = parts.next()?.parse().ok()?;
    let month: u32 = parts.next()?.parse().ok()?;
    let day: u32 = parts.next()?.parse().ok()?;
    let birth_days = days_from_civil(year, month, day) as f64;

    // Each nakshatra spans 13°20'; its lord starts the cycle at birth.
    let lon = moon_longitude.rem_euclid(360.0);
    let span = 360.0 / 27.0;
    let nak_index = (lon / span).floor() as usize % 27;
    let elapsed_fraction = (lon - nak_index as f64 * span) / span;
    let start_idx = nak_index % 9;
    let balance = DASHA_LORDS[start_idx].1 * (1.0 - elapsed_fraction);

    let mut periods = Vec::with_capacity(9);
    let mut cursor = birth_days;
    for i in 0..9 {
        let (lord, years) = DASHA_LORDS[(start_idx + i) % 9];
        let duration = if i == 0 { balance } else { years };
        let end = cursor + duration * 365.25;
        periods.push(Mahadasha {
            lord,
            start: format_date(cursor.round() as i64),
            end: format_date(end.round() as i64),
            antardashas: antardashas(start_idx + i, cursor, duration, years),
        });
        cursor = end;
    }
    Some(VimshottariDasha {
        starting_lord: DASHA_LORDS[start_idx].0,
        balance_years: (balance * 100.0).round() / 100.0,
        periods,
    })
}

// Antardashas split a mahadasha proportionally, starting from its own lord.
// For the first (partial) mahadasha only the remaining tail is shown.
fn antardashas(
    maha_idx: usize,
    start_days: f64,
    shown_years: f64,
    full_years: f64,
) -> Vec<Antardasha> {
    let skip_years = full_years - shown_years;
    let mut cursor = start_days - skip_years * 365.25;
    let mut out = Vec::new();
    for j in 0..9 {
        let (lord, years) = DASHA_LORDS[(maha_idx + j) % 9];
        let dur = full_years * years / 120.0;
        let end = cursor + dur * 365.25;
        if end > start_days {
            out.push(Antardasha {
                lord,
                start: format_date(cursor.max(start_days).round() as i64),
                end: format_date(end.round() as i64),
                pratyantardashas: pratyantardashas(maha_idx + j, cursor, dur, start_days),
            });
        }
        cursor = end;
    }
    out
}

// Pratyantardashas split an antardasha the same proportional way, starting
// from the antardasha lord; a birth-truncated antardasha shows only its tail.
fn pratyantardashas(
    antar_idx: usize,
    antar_start_days: f64,
    antar_years: f64,
    shown_from_days: f64,
) -> Vec<Pratyantardasha> {
    let mut cursor = antar_start_days;
    let mut out = Vec::new();
    for k in 0..9 {
        let (lord, years) = DASHA_LORDS[(antar_idx + k) % 9];
        let end = cursor + antar_years * years / 120.0 * 365.25;
        if end > shown_from_days {
            out.push(Pratyantardasha {
                lord,
                start: format_date(cursor.max(shown_from_days).round() as i64),
                end: format_date(end.round() as i64),
            });
        }
        cursor = end;
    }
    out
}

/// A dasha period active on a given date, for compact summaries.
/// Dates are ISO strings, so lexicographic comparison is chronological.
#[derive(Debug, Clone, PartialEq)]
pub struct CurrentDasha {
    pub mahadasha_lord: &'static str,
    pub mahadasha_start: String,
    pub mahadasha_end: String,
    pub antardasha_lord: Option<&'static str>,
    pub antardasha_start: Option<String>,
    pub antardasha_end: Option<String>,
}

/// Find the mahadasha/antardasha containing `today` (YYYY-MM-DD).
/// Returns None before birth or after the 120-year cycle ends.
pub fn current_dasha(dasha: &VimshottariDasha, today: &str) -> Option<CurrentDasha> {
    let maha = dasha
        .periods
        .iter()
        .find(|p| p.start.as_str() <= today && today < p.end.as_str())?;
    let antar = maha
        .antardashas
        .iter()
        .find(|a| a.start.as_str() <= today && today < a.end.as_str());
    Some(CurrentDasha {
        mahadasha_lord: maha.lord,
        mahadasha_start: maha.start.clone(),
        mahadasha_end: maha.end.clone(),
        antardasha_lord: antar.map(|a| a.lord),
        antardasha_start: antar.map(|a| a.start.clone()),
        antardasha_end: antar.map(|a| a.end.clone()),
    })
}

/// Format days since the Unix epoch as YYYY-MM-DD.
/// Lets callers pass "today" in without a date dependency in the domain.
pub fn date_from_unix_days(days: i64) -> String {
    format_date(days)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn revati_moon_starts_mercury_with_small_balance() {
        // 358° is late Revati (lord Mercury, 17y), so balance must be small.
        let d = vimshottari("1995-08-15", 358.0).unwrap();
        assert_eq!(d.starting_lord, "mercury");
        assert!(d.balance_years > 0.0 && d.balance_years < 3.0);
        assert_eq!(d.periods[0].start, "1995-08-15");
        assert_eq!(d.periods[1].lord, "ketu");
    }

    #[test]
    fn cycle_and_antardashas_are_complete() {
        let total: f64 = DASHA_LORDS.iter().map(|(_, y)| y).sum();
        assert_eq!(total, 120.0);
        let d = vimshottari("2000-01-01", 10.0).unwrap(); // Ashwini, Ketu
        assert_eq!(d.starting_lord, "ketu");
        assert_eq!(d.periods.len(), 9);
        assert_eq!(d.periods[1].antardashas.len(), 9);
    }

    #[test]
    fn pratyantardashas_split_each_antardasha() {
        let d = vimshottari("2000-01-01", 10.0).unwrap(); // Ketu, then Venus
        let venus = &d.periods[1];
        for antar in &venus.antardashas {
            assert_eq!(antar.pratyantardashas.len(), 9);
            // Sequence starts from the antardasha's own lord, dates tile it.
            assert_eq!(antar.pratyantardashas[0].lord, antar.lord);
            assert_eq!(antar.pratyantardashas[0].start, antar.start);
            assert_eq!(antar.pratyantardashas[8].end, antar.end);
        }
        // Venus/Venus/Venus: 20y * 20/120 * 20/120 = 0.556y, about 203 days.
        let first = &venus.antardashas[0].pratyantardashas[0];
        assert_eq!(first.lord, "venus");
        let days = |s: &str| {
            let p: Vec<i64> = s.split('-').map(|v| v.parse().unwrap()).collect();
            days_from_civil(p[0], p[1] as u32, p[2] as u32)
        };
        assert!((days(&first.end) - days(&first.start) - 203).abs() <= 1);
    }

    #[test]
    fn partial_first_period_pratyantardashas_start_at_birth() {
        let d = vimshottari("1995-08-15", 358.0).unwrap();
        let first_antar = &d.periods[0].antardashas[0];
        assert_eq!(first_antar.start, "1995-08-15");
        assert_eq!(first_antar.pratyantardashas[0].start, "1995-08-15");
        assert!(first_antar
            .pratyantardashas
            .iter()
            .all(|p| p.start.as_str() >= "1995-08-15" && p.end > p.start));
    }

    #[test]
    fn current_dasha_finds_active_periods() {
        let d = vimshottari("1995-08-15", 340.0).unwrap();
        let cur = current_dasha(&d, "2026-12-31").unwrap();
        assert!(cur.mahadasha_start.as_str() <= "2026-12-31");
        assert!(cur.antardasha_lord.is_some());
        assert!(current_dasha(&d, "1990-01-01").is_none());
        assert_eq!(date_from_unix_days(0), "1970-01-01");
    }
}
