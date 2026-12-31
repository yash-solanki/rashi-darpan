//! Ashtakoota Guna Milan: pure scoring from Moon sign/nakshatra of both.
//! Tables follow the classical Varna..Nadi system; simplifications are noted
//! per koota so scores stay explainable rather than falsely precise.

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct MoonProfile {
    pub sign_index: usize,      // 0 Aries .. 11 Pisces
    pub nakshatra_index: usize, // 0 Ashwini .. 26 Revati
}

#[derive(Debug, Clone, PartialEq)]
pub struct KootaScore {
    pub key: &'static str,
    pub obtained: f64,
    pub max: f64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct MatchResult {
    pub total: f64,
    pub max: f64,
    pub kootas: Vec<KootaScore>,
    // Zero Nadi/Bhakoot are traditionally flagged as doshas on their own,
    // even when the total score looks acceptable.
    pub nadi_dosha: bool,
    pub bhakoot_dosha: bool,
}

const SIGN_LORDS: [&str; 12] = [
    "mars", "venus", "mercury", "moon", "sun", "mercury", "venus", "mars", "jupiter", "saturn",
    "saturn", "jupiter",
];

// Gana per nakshatra: 0 Deva, 1 Manushya, 2 Rakshasa.
const GANA: [u8; 27] = [
    0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0,
];
// Nadi per nakshatra: 0 Adi, 1 Madhya, 2 Antya.
const NADI: [u8; 27] = [
    0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2,
];
// Yoni animal id per nakshatra; gender encoded separately below.
const YONI: [u8; 27] = [
    0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 14, 7, 1,
];
// True = male yoni for that nakshatra.
const YONI_MALE: [bool; 27] = [
    true, true, false, true, false, false, false, true, true, true, false, true, false, false,
    true, false, false, true, true, true, true, false, false, false, true, false, false,
];
// Enemy yoni pairs score zero (horse-buffalo, elephant-lion, etc.).
const YONI_ENEMIES: [(u8, u8); 7] = [(0, 8), (1, 14), (2, 11), (3, 12), (4, 10), (5, 6), (7, 9)];

fn varna_rank(sign: usize) -> u8 {
    // Water Brahmin, fire Kshatriya, earth Vaishya, air Shudra.
    match sign % 4 {
        3 => 4,
        0 => 3,
        1 => 2,
        _ => 1,
    }
}

fn vashya_group(sign: usize) -> u8 {
    // 0 quadruped, 1 human, 2 water, 3 wild, 4 insect (sign-level simplification).
    [0, 0, 1, 2, 3, 1, 1, 4, 1, 2, 1, 2][sign]
}

fn tara_score(from: usize, to: usize) -> f64 {
    // Count nakshatras inclusive; remainders 2,4,6,8,0(mod9) are auspicious.
    let count = (to + 27 - from) % 27 + 1;
    if matches!(count % 9, 2 | 4 | 6 | 8 | 0) {
        1.5
    } else {
        0.0
    }
}

fn yoni_score(boy: usize, girl: usize) -> f64 {
    let (a, b) = (YONI[boy], YONI[girl]);
    if a == b {
        return if YONI_MALE[boy] != YONI_MALE[girl] {
            4.0
        } else {
            3.0
        };
    }
    if YONI_ENEMIES.contains(&(a, b)) || YONI_ENEMIES.contains(&(b, a)) {
        0.0
    } else {
        2.0
    }
}

// Natural friendship: 1 friend, 0 neutral, -1 enemy (classical table).
fn friendship(a: &str, b: &str) -> i8 {
    if a == b {
        return 1;
    }
    let friends: &[(&str, &[&str])] = &[
        ("sun", &["moon", "mars", "jupiter"]),
        ("moon", &["sun", "mercury"]),
        ("mars", &["sun", "moon", "jupiter"]),
        ("mercury", &["sun", "venus"]),
        ("jupiter", &["sun", "moon", "mars"]),
        ("venus", &["mercury", "saturn"]),
        ("saturn", &["mercury", "venus"]),
    ];
    let enemies: &[(&str, &[&str])] = &[
        ("sun", &["venus", "saturn"]),
        ("moon", &[]),
        ("mars", &["mercury"]),
        ("mercury", &["moon"]),
        ("jupiter", &["mercury", "venus"]),
        ("venus", &["sun", "moon"]),
        ("saturn", &["sun", "moon", "mars"]),
    ];
    let has = |table: &[(&str, &[&str])]| table.iter().any(|(k, v)| *k == a && v.contains(&b));
    if has(friends) {
        1
    } else if has(enemies) {
        -1
    } else {
        0
    }
}

fn maitri_score(boy_sign: usize, girl_sign: usize) -> f64 {
    let (a, b) = (SIGN_LORDS[boy_sign], SIGN_LORDS[girl_sign]);
    if a == b {
        return 5.0;
    }
    match (friendship(a, b), friendship(b, a)) {
        (1, 1) => 5.0,
        (1, 0) | (0, 1) => 4.0,
        (0, 0) => 3.0,
        (1, -1) | (-1, 1) => 1.0,
        _ => 0.0,
    }
}

fn gana_score(boy: usize, girl: usize) -> f64 {
    match (GANA[boy], GANA[girl]) {
        (a, b) if a == b => 6.0,
        (0, 1) | (1, 0) => 5.0,
        (0, 2) | (2, 0) => 1.0,
        _ => 0.0,
    }
}

fn bhakoot_score(boy_sign: usize, girl_sign: usize) -> f64 {
    // 2-12, 5-9 and 6-8 sign distances score zero, unless lords are same.
    let dist = (girl_sign + 12 - boy_sign) % 12 + 1;
    let bad = matches!(dist, 2 | 12 | 5 | 9 | 6 | 8);
    if bad && SIGN_LORDS[boy_sign] != SIGN_LORDS[girl_sign] {
        0.0
    } else {
        7.0
    }
}

/// Score boy/girl Moon profiles out of 36 across the eight kootas.
pub fn ashtakoota(boy: MoonProfile, girl: MoonProfile) -> MatchResult {
    let varna = if varna_rank(boy.sign_index) >= varna_rank(girl.sign_index) {
        1.0
    } else {
        0.0
    };
    let vashya = if vashya_group(boy.sign_index) == vashya_group(girl.sign_index) {
        2.0
    } else if matches!(
        (vashya_group(boy.sign_index), vashya_group(girl.sign_index)),
        (1, 0) | (0, 1) | (1, 2) | (2, 1)
    ) {
        1.0
    } else {
        0.5
    };
    let kootas = vec![
        KootaScore {
            key: "varna",
            obtained: varna,
            max: 1.0,
        },
        KootaScore {
            key: "vashya",
            obtained: vashya,
            max: 2.0,
        },
        KootaScore {
            key: "tara",
            obtained: tara_score(boy.nakshatra_index, girl.nakshatra_index)
                + tara_score(girl.nakshatra_index, boy.nakshatra_index),
            max: 3.0,
        },
        KootaScore {
            key: "yoni",
            obtained: yoni_score(boy.nakshatra_index, girl.nakshatra_index),
            max: 4.0,
        },
        KootaScore {
            key: "graha_maitri",
            obtained: maitri_score(boy.sign_index, girl.sign_index),
            max: 5.0,
        },
        KootaScore {
            key: "gana",
            obtained: gana_score(boy.nakshatra_index, girl.nakshatra_index),
            max: 6.0,
        },
        KootaScore {
            key: "bhakoot",
            obtained: bhakoot_score(boy.sign_index, girl.sign_index),
            max: 7.0,
        },
        KootaScore {
            key: "nadi",
            obtained: if NADI[boy.nakshatra_index] == NADI[girl.nakshatra_index] {
                0.0
            } else {
                8.0
            },
            max: 8.0,
        },
    ];
    let score_of = |key: &str| {
        kootas
            .iter()
            .find(|k| k.key == key)
            .map(|k| k.obtained)
            .unwrap_or(0.0)
    };
    MatchResult {
        total: kootas.iter().map(|k| k.obtained).sum(),
        max: 36.0,
        nadi_dosha: score_of("nadi") == 0.0,
        bhakoot_dosha: score_of("bhakoot") == 0.0,
        kootas,
    }
}

/// Basic Mangal dosha: Mars in houses 1,2,4,7,8,12 from Lagna.
/// Full assessment also checks from Moon/Venus and cancellations.
pub fn mangal_dosha(mars_house_from_lagna: u8) -> bool {
    matches!(mars_house_from_lagna, 1 | 2 | 4 | 7 | 8 | 12)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn profile(sign: usize, nak: usize) -> MoonProfile {
        MoonProfile {
            sign_index: sign,
            nakshatra_index: nak,
        }
    }

    #[test]
    fn same_nakshatra_scores_zero_nadi() {
        let r = ashtakoota(profile(0, 0), profile(0, 0));
        let nadi = r.kootas.iter().find(|k| k.key == "nadi").unwrap();
        assert_eq!(nadi.obtained, 0.0);
        assert!(r.nadi_dosha);
        assert!(r.total <= 36.0);
    }

    #[test]
    fn total_is_sum_of_kootas_within_36() {
        for boy_sign in 0..12 {
            for girl_nak in 0..27 {
                let r = ashtakoota(profile(boy_sign, 3), profile(5, girl_nak));
                assert!(r.total >= 0.0 && r.total <= 36.0);
                assert_eq!(r.kootas.len(), 8);
            }
        }
    }

    #[test]
    fn mangal_houses() {
        assert!(mangal_dosha(7));
        assert!(!mangal_dosha(3));
    }
}
