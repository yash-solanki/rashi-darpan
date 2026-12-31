//! Pure-Rust Swiss Ephemeris Moshier adapter computing both Vedic (Sidereal Lahiri)
//! and Western (Tropical Placidus) charts plus live current transits in a single pass.

use std::sync::LazyLock;

use async_trait::async_trait;
use swisseph::types::CalendarType;
use swisseph::{Body, CalcFlags, Ephemeris, EphemerisConfig, HouseSystem, SiderealMode};
use uuid::Uuid;

use crate::domain::entities::{
    AstrologySystem, BirthInput, DualChartResult, Locale, PlanetPlacement, ResolvedTime,
    TransitItem, TransitSummary, VedicChart, WesternChart, ZodiacSign,
};
use crate::domain::errors::DomainError;
use crate::domain::math::{
    degree_in_sign, detect_aspect, format_degree_minute, gochara_house_from_moon, house_from_cusps,
    nakshatra_and_pada, normalize_longitude, sign_from_longitude, whole_sign_house,
};
use crate::domain::ports::EphemerisEngine;

static TROPICAL_EPH: LazyLock<Ephemeris> = LazyLock::new(|| {
    Ephemeris::new(EphemerisConfig::default()).expect("default Moshier ephemeris must initialize")
});

static SIDEREAL_EPH: LazyLock<Ephemeris> = LazyLock::new(|| {
    let mut cfg = EphemerisConfig::default();
    cfg.set_sidereal_mode(SiderealMode::Lahiri as i32, 0.0, 0.0);
    Ephemeris::new(cfg).expect("Lahiri sidereal Moshier ephemeris must initialize")
});

#[derive(Debug, Default)]
pub struct SwissephEphemerisAdapter;

impl SwissephEphemerisAdapter {
    pub fn new() -> Self {
        Self
    }
}

struct PlanetSpec {
    key: &'static str,
    en: &'static str,
    hi: &'static str,
    body: Body,
    is_south_node: bool,
}

impl PlanetSpec {
    fn label(&self, locale: Locale) -> String {
        match locale {
            Locale::En => self.en.to_string(),
            Locale::Hi => self.hi.to_string(),
        }
    }
}

const VEDIC_SPECS: [PlanetSpec; 9] = [
    PlanetSpec {
        key: "sun",
        en: "Sun",
        hi: "सूर्य (Sun)",
        body: Body::Sun,
        is_south_node: false,
    },
    PlanetSpec {
        key: "moon",
        en: "Moon",
        hi: "चंद्र (Moon)",
        body: Body::Moon,
        is_south_node: false,
    },
    PlanetSpec {
        key: "mars",
        en: "Mars",
        hi: "मंगल (Mars)",
        body: Body::Mars,
        is_south_node: false,
    },
    PlanetSpec {
        key: "mercury",
        en: "Mercury",
        hi: "बुध (Mercury)",
        body: Body::Mercury,
        is_south_node: false,
    },
    PlanetSpec {
        key: "jupiter",
        en: "Jupiter",
        hi: "गुरु (Jupiter)",
        body: Body::Jupiter,
        is_south_node: false,
    },
    PlanetSpec {
        key: "venus",
        en: "Venus",
        hi: "शुक्र (Venus)",
        body: Body::Venus,
        is_south_node: false,
    },
    PlanetSpec {
        key: "saturn",
        en: "Saturn",
        hi: "शनि (Saturn)",
        body: Body::Saturn,
        is_south_node: false,
    },
    PlanetSpec {
        key: "rahu",
        en: "Rahu",
        hi: "राहु (Rahu)",
        body: Body::TrueNode,
        is_south_node: false,
    },
    PlanetSpec {
        key: "ketu",
        en: "Ketu",
        hi: "केतु (Ketu)",
        body: Body::TrueNode,
        is_south_node: true,
    },
];

const WESTERN_SPECS: [PlanetSpec; 12] = [
    PlanetSpec {
        key: "sun",
        en: "Sun",
        hi: "सूर्य (Sun)",
        body: Body::Sun,
        is_south_node: false,
    },
    PlanetSpec {
        key: "moon",
        en: "Moon",
        hi: "चंद्र (Moon)",
        body: Body::Moon,
        is_south_node: false,
    },
    PlanetSpec {
        key: "mercury",
        en: "Mercury",
        hi: "बुध (Mercury)",
        body: Body::Mercury,
        is_south_node: false,
    },
    PlanetSpec {
        key: "venus",
        en: "Venus",
        hi: "शुक्र (Venus)",
        body: Body::Venus,
        is_south_node: false,
    },
    PlanetSpec {
        key: "mars",
        en: "Mars",
        hi: "मंगल (Mars)",
        body: Body::Mars,
        is_south_node: false,
    },
    PlanetSpec {
        key: "jupiter",
        en: "Jupiter",
        hi: "गुरु (Jupiter)",
        body: Body::Jupiter,
        is_south_node: false,
    },
    PlanetSpec {
        key: "saturn",
        en: "Saturn",
        hi: "शनि (Saturn)",
        body: Body::Saturn,
        is_south_node: false,
    },
    PlanetSpec {
        key: "uranus",
        en: "Uranus",
        hi: "अरुण (Uranus)",
        body: Body::Uranus,
        is_south_node: false,
    },
    PlanetSpec {
        key: "neptune",
        en: "Neptune",
        hi: "वरुण (Neptune)",
        body: Body::Neptune,
        is_south_node: false,
    },
    PlanetSpec {
        key: "pluto",
        en: "Pluto",
        hi: "यम (Pluto)",
        body: Body::Pluto,
        is_south_node: false,
    },
    PlanetSpec {
        key: "north_node",
        en: "North Node",
        hi: "उत्तर नोड (North Node)",
        body: Body::TrueNode,
        is_south_node: false,
    },
    PlanetSpec {
        key: "south_node",
        en: "South Node",
        hi: "दक्षिण नोड (South Node)",
        body: Body::TrueNode,
        is_south_node: true,
    },
];

#[async_trait]
impl EphemerisEngine for SwissephEphemerisAdapter {
    async fn calculate_dual_chart(
        &self,
        input: &BirthInput,
        birth_utc: &ResolvedTime,
        transit_utc: &ResolvedTime,
    ) -> Result<DualChartResult, DomainError> {
        let birth_jd = resolved_to_jd_ut(birth_utc);
        let transit_jd = resolved_to_jd_ut(transit_utc);

        let vedic = compute_vedic_chart(birth_jd, input.latitude, input.longitude, input.locale)?;
        let western =
            compute_western_chart(birth_jd, input.latitude, input.longitude, input.locale)?;
        let transits = compute_transits(transit_jd, transit_utc, &vedic, &western, input.locale)?;

        Ok(DualChartResult {
            id: Uuid::new_v4().to_string(),
            name: input.name.trim().to_string(),
            timezone: birth_utc.timezone.clone(),
            utc_timestamp: birth_utc.utc_timestamp.clone(),
            locale: input.locale,
            vedic,
            western,
            transits,
        })
    }
}

pub fn resolved_to_jd_ut(time: &ResolvedTime) -> f64 {
    let decimal_hour = f64::from(time.hour) + f64::from(time.minute) / 60.0 + time.second / 3600.0;
    swisseph::date::julday(
        time.year,
        time.month,
        time.day,
        decimal_hour,
        CalendarType::Gregorian,
    )
}

fn calc_body(
    eph: &Ephemeris,
    jd_ut: f64,
    spec: &PlanetSpec,
    flags: CalcFlags,
) -> Result<(f64, bool), DomainError> {
    let res = eph.calc_ut(jd_ut, spec.body, flags).map_err(|err| {
        DomainError::CalculationFailed(format!("ephemeris failed for {}: {err}", spec.key))
    })?;

    let raw_lon = if spec.is_south_node {
        res.data[0] + 180.0
    } else {
        res.data[0]
    };
    let lon = normalize_longitude(raw_lon);
    // Lunar nodes move mean-retrograde; flag retrograde whenever longitudinal speed < 0.
    let retrograde = res.data[3] < 0.0;
    Ok((lon, retrograde))
}

fn compute_vedic_chart(
    jd_ut: f64,
    latitude: f64,
    longitude: f64,
    locale: Locale,
) -> Result<VedicChart, DomainError> {
    let sid_flags = CalcFlags::SPEED | CalcFlags::SIDEREAL;
    let houses = SIDEREAL_EPH
        .houses_ex2(
            jd_ut,
            CalcFlags::SIDEREAL,
            latitude,
            longitude,
            HouseSystem::WholeSign,
        )
        .map_err(|err| DomainError::CalculationFailed(format!("vedic houses failed: {err}")))?;

    let lagna_lon = normalize_longitude(houses.ascmc.ascendant);
    let lagna_sign = sign_from_longitude(lagna_lon);
    let ayanamsa = SIDEREAL_EPH
        .get_ayanamsa_ut(jd_ut, CalcFlags::empty())
        .map_err(|err| DomainError::CalculationFailed(format!("ayanamsa lookup failed: {err}")))?;

    let mut planets = Vec::with_capacity(VEDIC_SPECS.len());
    for spec in &VEDIC_SPECS {
        let (lon, retrograde) = calc_body(&SIDEREAL_EPH, jd_ut, spec, sid_flags)?;
        let sign = sign_from_longitude(lon);
        let deg_in_sign = degree_in_sign(lon);
        let (nak_info, pada) = nakshatra_and_pada(lon);

        planets.push(PlanetPlacement {
            key: spec.key.to_string(),
            name: spec.label(locale),
            sign_key: sign.key().to_string(),
            sign: sign.label(AstrologySystem::Vedic, locale).to_string(),
            longitude: lon,
            degree_in_sign: deg_in_sign,
            degree_display: format_degree_minute(deg_in_sign),
            house: whole_sign_house(lon, lagna_lon),
            retrograde,
            nakshatra_key: Some(nak_info.key.to_string()),
            nakshatra: Some(nak_info.label(locale).to_string()),
            pada: Some(pada),
        });
    }

    let moon = planets
        .iter()
        .find(|p| p.key == "moon")
        .ok_or_else(|| DomainError::CalculationFailed("missing Vedic Moon".to_string()))?;

    Ok(VedicChart {
        lagna_key: lagna_sign.key().to_string(),
        lagna: lagna_sign.label(AstrologySystem::Vedic, locale).to_string(),
        moon_sign_key: moon.sign_key.clone(),
        moon_sign: moon.sign.clone(),
        nakshatra_key: moon.nakshatra_key.clone().unwrap_or_default(),
        nakshatra: moon.nakshatra.clone().unwrap_or_default(),
        pada: moon.pada.unwrap_or(1),
        ayanamsa_degrees: ayanamsa,
        house_system: "Whole Sign (Lahiri)".to_string(),
        planets,
        insights: Vec::new(),
        dasha: None,
    })
}

fn compute_western_chart(
    jd_ut: f64,
    latitude: f64,
    longitude: f64,
    locale: Locale,
) -> Result<WesternChart, DomainError> {
    // Placidus becomes geometrically undefined near the polar circles (> 66 deg); fall back cleanly.
    let use_whole_sign = latitude.abs() > 66.0;
    let requested_system = if use_whole_sign {
        HouseSystem::WholeSign
    } else {
        HouseSystem::Placidus
    };

    let houses = match TROPICAL_EPH.houses_ex2(
        jd_ut,
        CalcFlags::empty(),
        latitude,
        longitude,
        requested_system,
    ) {
        Ok(res) => (
            res,
            if use_whole_sign {
                "Whole Sign (Polar Fallback)"
            } else {
                "Placidus"
            },
        ),
        Err(_) => {
            let fallback = TROPICAL_EPH
                .houses_ex2(
                    jd_ut,
                    CalcFlags::empty(),
                    latitude,
                    longitude,
                    HouseSystem::WholeSign,
                )
                .map_err(|err| {
                    DomainError::CalculationFailed(format!("western houses failed: {err}"))
                })?;
            (fallback, "Whole Sign (Polar Fallback)")
        }
    };

    let (house_res, house_system_label) = houses;
    let mut cusps = [0.0; 12];
    for (idx, cusp) in cusps.iter_mut().enumerate() {
        *cusp = normalize_longitude(house_res.cusps[idx + 1]);
    }

    let asc_lon = normalize_longitude(house_res.ascmc.ascendant);
    let mc_lon = normalize_longitude(house_res.ascmc.mc);
    let rising_sign = sign_from_longitude(asc_lon);

    let mut planets = Vec::with_capacity(WESTERN_SPECS.len());
    for spec in &WESTERN_SPECS {
        let (lon, retrograde) = calc_body(&TROPICAL_EPH, jd_ut, spec, CalcFlags::SPEED)?;
        let sign = sign_from_longitude(lon);
        let deg_in_sign = degree_in_sign(lon);

        planets.push(PlanetPlacement {
            key: spec.key.to_string(),
            name: spec.label(locale),
            sign_key: sign.key().to_string(),
            sign: sign.label(AstrologySystem::Western, locale).to_string(),
            longitude: lon,
            degree_in_sign: deg_in_sign,
            degree_display: format_degree_minute(deg_in_sign),
            house: house_from_cusps(lon, &cusps),
            retrograde,
            nakshatra_key: None,
            nakshatra: None,
            pada: None,
        });
    }

    let sun = planets
        .iter()
        .find(|p| p.key == "sun")
        .ok_or_else(|| DomainError::CalculationFailed("missing Western Sun".to_string()))?;
    let moon = planets
        .iter()
        .find(|p| p.key == "moon")
        .ok_or_else(|| DomainError::CalculationFailed("missing Western Moon".to_string()))?;

    Ok(WesternChart {
        sun_sign_key: sun.sign_key.clone(),
        sun_sign: sun.sign.clone(),
        moon_sign_key: moon.sign_key.clone(),
        moon_sign: moon.sign.clone(),
        rising_sign_key: rising_sign.key().to_string(),
        rising_sign: rising_sign
            .label(AstrologySystem::Western, locale)
            .to_string(),
        ascendant_longitude: asc_lon,
        mc_longitude: mc_lon,
        house_cusps: cusps.to_vec(),
        house_system: house_system_label.to_string(),
        planets,
        insights: Vec::new(),
    })
}

fn compute_transits(
    transit_jd: f64,
    transit_utc: &ResolvedTime,
    vedic: &VedicChart,
    western: &WesternChart,
    locale: Locale,
) -> Result<TransitSummary, DomainError> {
    let natal_moon_sign = ZodiacSign::from_key(&vedic.moon_sign_key).unwrap_or(ZodiacSign::Aries);
    let sid_flags = CalcFlags::SPEED | CalcFlags::SIDEREAL;

    let mut vedic_transits = Vec::with_capacity(VEDIC_SPECS.len());
    for spec in &VEDIC_SPECS {
        let (lon, retrograde) = calc_body(&SIDEREAL_EPH, transit_jd, spec, sid_flags)?;
        let sign = sign_from_longitude(lon);
        let gochara = gochara_house_from_moon(sign, natal_moon_sign);
        let sign_label = sign.label(AstrologySystem::Vedic, locale).to_string();
        let planet_name = spec.label(locale);
        let highlight = format_vedic_transit_highlight(&planet_name, &sign_label, gochara, locale);

        vedic_transits.push(TransitItem {
            planet_key: spec.key.to_string(),
            planet_name,
            sign_key: sign.key().to_string(),
            sign: sign_label,
            degree_display: format_degree_minute(degree_in_sign(lon)),
            retrograde,
            relative_house: Some(gochara),
            highlight,
        });
    }

    let natal_sun_lon = western
        .planets
        .iter()
        .find(|p| p.key == "sun")
        .map(|p| p.longitude)
        .unwrap_or(0.0);
    let natal_moon_lon = western
        .planets
        .iter()
        .find(|p| p.key == "moon")
        .map(|p| p.longitude)
        .unwrap_or(0.0);

    // Track inner + social planets for concise daily Western transit highlights.
    let mut western_transits = Vec::with_capacity(7);
    for spec in WESTERN_SPECS.iter().take(7) {
        let (lon, retrograde) = calc_body(&TROPICAL_EPH, transit_jd, spec, CalcFlags::SPEED)?;
        let sign = sign_from_longitude(lon);
        let sign_label = sign.label(AstrologySystem::Western, locale).to_string();
        let planet_name = spec.label(locale);
        let highlight = format_western_transit_highlight(
            &planet_name,
            &sign_label,
            lon,
            natal_sun_lon,
            natal_moon_lon,
            western.ascendant_longitude,
            locale,
        );

        western_transits.push(TransitItem {
            planet_key: spec.key.to_string(),
            planet_name,
            sign_key: sign.key().to_string(),
            sign: sign_label,
            degree_display: format_degree_minute(degree_in_sign(lon)),
            retrograde,
            relative_house: None,
            highlight,
        });
    }

    Ok(TransitSummary {
        observed_utc: transit_utc.utc_timestamp.clone(),
        vedic_transits,
        western_transits,
    })
}

fn format_vedic_transit_highlight(
    planet: &str,
    sign: &str,
    gochara_house: u8,
    locale: Locale,
) -> String {
    match locale {
        Locale::En => {
            format!("{planet} is transiting {sign} (House {gochara_house} from your natal Moon).")
        }
        Locale::Hi => {
            format!("{planet} अभी {sign} में गोचर कर रहे हैं (आपकी जन्म चंद्र राशि से भाव {gochara_house})।")
        }
    }
}

fn format_western_transit_highlight(
    planet: &str,
    sign: &str,
    transit_lon: f64,
    natal_sun: f64,
    natal_moon: f64,
    natal_asc: f64,
    locale: Locale,
) -> String {
    let sun_aspect = detect_aspect(transit_lon, natal_sun);
    let moon_aspect = detect_aspect(transit_lon, natal_moon);
    let asc_aspect = detect_aspect(transit_lon, natal_asc);

    match (locale, sun_aspect, moon_aspect, asc_aspect) {
        (Locale::En, Some(asp), _, _) => {
            format!(
                "{planet} in {sign} is {} your natal Sun today.",
                asp.label(locale)
            )
        }
        (Locale::En, None, Some(asp), _) => {
            format!(
                "{planet} in {sign} is {} your natal Moon today.",
                asp.label(locale)
            )
        }
        (Locale::En, None, None, Some(asp)) => {
            format!(
                "{planet} in {sign} is {} your natal Ascendant today.",
                asp.label(locale)
            )
        }
        (Locale::En, None, None, None) => format!("{planet} is currently moving through {sign}."),
        (Locale::Hi, Some(asp), _, _) => {
            format!(
                "{sign} में {planet} आज आपके जन्म सूर्य से {} बना रहा है।",
                asp.label(locale)
            )
        }
        (Locale::Hi, None, Some(asp), _) => {
            format!(
                "{sign} में {planet} आज आपके जन्म चंद्र से {} बना रहा है।",
                asp.label(locale)
            )
        }
        (Locale::Hi, None, None, Some(asp)) => {
            format!(
                "{sign} में {planet} आज आपके लग्न से {} बना रहा है।",
                asp.label(locale)
            )
        }
        (Locale::Hi, None, None, None) => format!("{planet} वर्तमान में {sign} में गोचर कर रहे हैं।"),
    }
}
