//! Pure astronomical math helpers for signs, nakshatras, houses, and aspects.
//! Isolated in the domain layer so invariants can be verified without ephemeris I/O.

use super::entities::{Locale, ZodiacSign};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct NakshatraInfo {
    pub key: &'static str,
    pub en: &'static str,
    pub hi: &'static str,
}

impl NakshatraInfo {
    pub fn label(self, locale: Locale) -> &'static str {
        match locale {
            Locale::En => self.en,
            Locale::Hi => self.hi,
        }
    }
}

pub const NAKSHATRAS: [NakshatraInfo; 27] = [
    NakshatraInfo {
        key: "ashwini",
        en: "Ashwini",
        hi: "अश्विनी",
    },
    NakshatraInfo {
        key: "bharani",
        en: "Bharani",
        hi: "भरणी",
    },
    NakshatraInfo {
        key: "krittika",
        en: "Krittika",
        hi: "कृत्तिका",
    },
    NakshatraInfo {
        key: "rohini",
        en: "Rohini",
        hi: "रोहिणी",
    },
    NakshatraInfo {
        key: "mrigashira",
        en: "Mrigashira",
        hi: "मृगशिरा",
    },
    NakshatraInfo {
        key: "ardra",
        en: "Ardra",
        hi: "आर्द्रा",
    },
    NakshatraInfo {
        key: "punarvasu",
        en: "Punarvasu",
        hi: "पुनर्वसु",
    },
    NakshatraInfo {
        key: "pushya",
        en: "Pushya",
        hi: "पुष्य",
    },
    NakshatraInfo {
        key: "ashlesha",
        en: "Ashlesha",
        hi: "आश्लेषा",
    },
    NakshatraInfo {
        key: "magha",
        en: "Magha",
        hi: "मघा",
    },
    NakshatraInfo {
        key: "purva_phalguni",
        en: "Purva Phalguni",
        hi: "पूर्वा फाल्गुनी",
    },
    NakshatraInfo {
        key: "uttara_phalguni",
        en: "Uttara Phalguni",
        hi: "उत्तरा फाल्गुनी",
    },
    NakshatraInfo {
        key: "hasta",
        en: "Hasta",
        hi: "हस्त",
    },
    NakshatraInfo {
        key: "chitra",
        en: "Chitra",
        hi: "चित्रा",
    },
    NakshatraInfo {
        key: "swati",
        en: "Swati",
        hi: "स्वाति",
    },
    NakshatraInfo {
        key: "vishakha",
        en: "Vishakha",
        hi: "विशाखा",
    },
    NakshatraInfo {
        key: "anuradha",
        en: "Anuradha",
        hi: "अनुराधा",
    },
    NakshatraInfo {
        key: "jyeshtha",
        en: "Jyeshtha",
        hi: "ज्येष्ठा",
    },
    NakshatraInfo {
        key: "mula",
        en: "Mula",
        hi: "मूल",
    },
    NakshatraInfo {
        key: "purva_ashadha",
        en: "Purva Ashadha",
        hi: "पूर्वाषाढ़ा",
    },
    NakshatraInfo {
        key: "uttara_ashadha",
        en: "Uttara Ashadha",
        hi: "उत्तराषाढ़ा",
    },
    NakshatraInfo {
        key: "shravana",
        en: "Shravana",
        hi: "श्रवण",
    },
    NakshatraInfo {
        key: "dhanishta",
        en: "Dhanishta",
        hi: "धनिष्ठा",
    },
    NakshatraInfo {
        key: "shatabhisha",
        en: "Shatabhisha",
        hi: "शतभिषा",
    },
    NakshatraInfo {
        key: "purva_bhadrapada",
        en: "Purva Bhadrapada",
        hi: "पूर्वाभाद्रपद",
    },
    NakshatraInfo {
        key: "uttara_bhadrapada",
        en: "Uttara Bhadrapada",
        hi: "उत्तराभाद्रपद",
    },
    NakshatraInfo {
        key: "revati",
        en: "Revati",
        hi: "रेवती",
    },
];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AspectKind {
    Conjunction,
    Sextile,
    Square,
    Trine,
    Opposition,
}

impl AspectKind {
    pub fn label(self, locale: Locale) -> &'static str {
        match (self, locale) {
            (Self::Conjunction, Locale::En) => "conjunct",
            (Self::Sextile, Locale::En) => "sextile",
            (Self::Square, Locale::En) => "square",
            (Self::Trine, Locale::En) => "trine",
            (Self::Opposition, Locale::En) => "opposite",
            (Self::Conjunction, Locale::Hi) => "युति (conjunct)",
            (Self::Sextile, Locale::Hi) => "षष्ठक (sextile)",
            (Self::Square, Locale::Hi) => "चतुर्थक (square)",
            (Self::Trine, Locale::Hi) => "त्रिकोण (trine)",
            (Self::Opposition, Locale::Hi) => "सप्तम दृष्टि (opposite)",
        }
    }
}

/// Normalizes any ecliptic angle into `[0.0, 360.0)` so downstream sign and house math stays uniform.
pub fn normalize_longitude(deg: f64) -> f64 {
    let wrapped = deg.rem_euclid(360.0);
    if wrapped >= 360.0 {
        0.0
    } else {
        wrapped
    }
}

/// Extracts the zodiac sign (0..11) from an ecliptic longitude by dividing into 30° segments.
pub fn sign_from_longitude(lon: f64) -> ZodiacSign {
    let idx = ((normalize_longitude(lon) / 30.0).floor() as usize).min(11);
    ZodiacSign::ALL[idx]
}

/// Extracts the degree offset `[0.0, 30.0)` within the sign for table and chart rendering.
pub fn degree_in_sign(lon: f64) -> f64 {
    normalize_longitude(lon) % 30.0
}

/// Formats a within-sign degree into rounded `DD° MM'` display text, carrying 60' into the next degree.
pub fn format_degree_minute(deg_in_sign: f64) -> String {
    let clamped = deg_in_sign.rem_euclid(30.0);
    let mut degrees = clamped.floor() as u32;
    let mut minutes = ((clamped - degrees as f64) * 60.0).round() as u32;
    if minutes >= 60 {
        minutes = 0;
        degrees = (degrees + 1) % 30;
    }
    format!("{degrees:02}° {minutes:02}'")
}

/// Computes the Vedic lunar mansion (0..26) and quarter Pada (1..4) from sidereal longitude.
/// Uses 108 total padas (27 * 4) so boundary angles remain consistent without floating-point drift.
pub fn nakshatra_and_pada(sidereal_lon: f64) -> (NakshatraInfo, u8) {
    let norm = normalize_longitude(sidereal_lon);
    let pada_span = 360.0 / 108.0;
    let total_pada = ((norm / pada_span).floor() as usize).min(107);
    let nak_idx = total_pada / 4;
    let pada = (total_pada % 4) as u8 + 1;
    (NAKSHATRAS[nak_idx], pada)
}

/// Assigns Whole Sign houses (1..=12) by anchoring House 1 to the ascendant's zodiac sign.
pub fn whole_sign_house(planet_lon: f64, ascendant_lon: f64) -> u8 {
    let planet_sign = sign_from_longitude(planet_lon).index();
    let asc_sign = sign_from_longitude(ascendant_lon).index();
    (((planet_sign + 12 - asc_sign) % 12) + 1) as u8
}

/// Finds which Placidus/quadrant house (1..=12) contains `planet_lon`, handling the 360° wrap-around.
pub fn house_from_cusps(planet_lon: f64, cusps: &[f64; 12]) -> u8 {
    let lon = normalize_longitude(planet_lon);
    for i in 0..12 {
        let start = normalize_longitude(cusps[i]);
        let end = normalize_longitude(cusps[(i + 1) % 12]);
        let in_house = if start <= end {
            lon >= start && lon < end
        } else {
            lon >= start || lon < end
        };
        if in_house {
            return (i + 1) as u8;
        }
    }
    1
}

/// Computes the Vedic Gochara house (1..=12) of a transiting planet relative to the natal Moon sign.
pub fn gochara_house_from_moon(transit_sign: ZodiacSign, natal_moon_sign: ZodiacSign) -> u8 {
    (((transit_sign.index() + 12 - natal_moon_sign.index()) % 12) + 1) as u8
}

/// Detects major Ptolemaic aspects using standard orbs for live Western transit highlights.
pub fn detect_aspect(lon_a: f64, lon_b: f64) -> Option<AspectKind> {
    let diff = (normalize_longitude(lon_a) - normalize_longitude(lon_b)).abs();
    let sep = if diff > 180.0 { 360.0 - diff } else { diff };

    if sep <= 6.0 {
        Some(AspectKind::Conjunction)
    } else if (sep - 60.0).abs() <= 4.0 {
        Some(AspectKind::Sextile)
    } else if (sep - 90.0).abs() <= 5.0 {
        Some(AspectKind::Square)
    } else if (sep - 120.0).abs() <= 5.0 {
        Some(AspectKind::Trine)
    } else if (sep - 180.0).abs() <= 6.0 {
        Some(AspectKind::Opposition)
    } else {
        None
    }
}
