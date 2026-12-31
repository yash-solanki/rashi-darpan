//! Complete deterministic EN & HI interpretation rules for all 12 zodiac signs,
//! 27 Nakshatras, and transit highlights, guaranteeing zero-AI bilingual insights.

use crate::domain::entities::{
    AstrologySystem, InsightItem, Locale, RuleType, SignGuide, ZodiacSign,
};
use crate::domain::math::NAKSHATRAS;

struct SignProfile {
    sign: ZodiacSign,
    element_en: &'static str,
    element_hi: &'static str,
    ruler_en: &'static str,
    ruler_hi: &'static str,
    core_en: &'static str,
    core_hi: &'static str,
    strength_en: [&'static str; 2],
    strength_hi: [&'static str; 2],
    watch_en: &'static str,
    watch_hi: &'static str,
}

const SIGN_PROFILES: [SignProfile; 12] = [
    SignProfile {
        sign: ZodiacSign::Aries,
        element_en: "Fire",
        element_hi: "अग्नि (Fire)",
        ruler_en: "Mars (Mangala)",
        ruler_hi: "मंगल (Mars)",
        core_en: "direct initiative, pioneering courage, and fast decisive action",
        core_hi: "सीधी पहल, साहसिक नेतृत्व और त्वरित निर्णय क्षमता",
        strength_en: ["Bold self-starter energy", "Natural crisis leadership"],
        strength_hi: ["निर्भीक पहल शक्ति", "संकट में स्वाभाविक नेतृत्व"],
        watch_en: "Guard against impatience before plans finish maturing.",
        watch_hi: "योजनाओं के पकने से पहले जल्दबाज़ी से बचें।",
    },
    SignProfile {
        sign: ZodiacSign::Taurus,
        element_en: "Earth",
        element_hi: "पृथ्वी (Earth)",
        ruler_en: "Venus (Shukra)",
        ruler_hi: "शुक्र (Venus)",
        core_en: "steady endurance, sensory appreciation, and grounded resource building",
        core_hi: "स्थिर धैर्य, सौंदर्य बोध और ठोस संसाधन निर्माण",
        strength_en: ["Reliable follow-through", "Calm practical judgment"],
        strength_hi: ["विश्वसनीय निरंतरता", "शांत व व्यावहारिक निर्णय"],
        watch_en: "Stay flexible when familiar routines need timely updates.",
        watch_hi: "जब परिस्थितियां बदलें तो पुरानी आदतों पर अड़े न रहें।",
    },
    SignProfile {
        sign: ZodiacSign::Gemini,
        element_en: "Air",
        element_hi: "वायु (Air)",
        ruler_en: "Mercury (Budha)",
        ruler_hi: "बुध (Mercury)",
        core_en: "curious intellect, agile communication, and versatile problem-solving",
        core_hi: "जिज्ञासु बुद्धि, प्रखर संवाद और बहुमुखी समस्या-समाधान",
        strength_en: ["Quick pattern recognition", "Articulate bridge-building"],
        strength_hi: ["तेज़ विचार-विश्लेषण", "प्रभावी संवाद कौशल"],
        watch_en: "Avoid scattering focus across too many concurrent threads.",
        watch_hi: "एक साथ बहुत से कामों में ध्यान बंटने से बचें।",
    },
    SignProfile {
        sign: ZodiacSign::Cancer,
        element_en: "Water",
        element_hi: "जल (Water)",
        ruler_en: "Moon (Chandra)",
        ruler_hi: "चंद्र (Moon)",
        core_en: "protective empathy, emotional memory, and nurturing intuition",
        core_hi: "संवेदनशील करुणा, गहरी स्मृति और सहज अंतर्दृष्टि",
        strength_en: [
            "Deep emotional intelligence",
            "Loyal care for family and roots",
        ],
        strength_hi: ["गहरी भावनात्मक समझ", "परिवार व जड़ों के प्रति निष्ठा"],
        watch_en: "Avoid holding onto passing moods longer than necessary.",
        watch_hi: "अस्थायी भावनाओं को लंबे समय तक मन में न रखें।",
    },
    SignProfile {
        sign: ZodiacSign::Leo,
        element_en: "Fire",
        element_hi: "अग्नि (Fire)",
        ruler_en: "Sun (Surya)",
        ruler_hi: "सूर्य (Sun)",
        core_en: "warmhearted dignity, creative expression, and principled self-confidence",
        core_hi: "उदार स्वाभिमान, रचनात्मक अभिव्यक्ति और सिद्धांतनिष्ठ आत्मविश्वास",
        strength_en: ["Inspiring presence", "Generous creative leadership"],
        strength_hi: ["प्रेरक व्यक्तित्व", "उदार व सृजनात्मक नेतृत्व"],
        watch_en: "Leave room for quiet feedback alongside personal conviction.",
        watch_hi: "आत्मविश्वास के साथ दूसरों की शांत सलाह को भी स्थान दें।",
    },
    SignProfile {
        sign: ZodiacSign::Virgo,
        element_en: "Earth",
        element_hi: "पृथ्वी (Earth)",
        ruler_en: "Mercury (Budha)",
        ruler_hi: "बुध (Mercury)",
        core_en: "analytical precision, thoughtful service, and methodical refinement",
        core_hi: "सूक्ष्म विश्लेषण, सेवा-भाव और व्यवस्थित सुधार",
        strength_en: [
            "Sharp attention to detail",
            "Dependable craft and organization",
        ],
        strength_hi: ["बारीकियों पर पैनी नज़र", "व्यवस्थित कार्यशैली"],
        watch_en: "Balance self-critique with appreciation for progress already made.",
        watch_hi: "स्वयं की अत्यधिक आलोचना के बजाय प्रगति को भी सराहें।",
    },
    SignProfile {
        sign: ZodiacSign::Libra,
        element_en: "Air",
        element_hi: "वायु (Air)",
        ruler_en: "Venus (Shukra)",
        ruler_hi: "शुक्र (Venus)",
        core_en: "relational diplomacy, aesthetic proportion, and fair-minded balance",
        core_hi: "संतुलित कूटनीति, कलात्मक दृष्टि और न्यायप्रिय दृष्टिकोण",
        strength_en: ["Graceful mediation skills", "Refined sense of harmony"],
        strength_hi: ["मधुर मध्यस्थता कौशल", "संतुलन व सौंदर्य की समझ"],
        watch_en: "Do not delay clear decisions solely to please everyone.",
        watch_hi: "सबको खुश रखने के प्रयास में निर्णय टालने से बचें।",
    },
    SignProfile {
        sign: ZodiacSign::Scorpio,
        element_en: "Water",
        element_hi: "जल (Water)",
        ruler_en: "Mars (Mangala)",
        ruler_hi: "मंगल (Mars)",
        core_en: "investigative depth, quiet resilience, and transformative focus",
        core_hi: "गहन शोध-वृत्ति, आंतरिक दृढ़ता और परिवर्तनकारी एकाग्रता",
        strength_en: [
            "Unshakable determination",
            "Perceptive reading of hidden motives",
        ],
        strength_hi: ["अडिग संकल्प शक्ति", "गूढ़ स्थितियों की गहरी परख"],
        watch_en: "Practice transparent trust rather than guarding every feeling.",
        watch_hi: "हर बात गोपनीय रखने के बजाय सहज विश्वास भी अपनाएं।",
    },
    SignProfile {
        sign: ZodiacSign::Sagittarius,
        element_en: "Fire",
        element_hi: "अग्नि (Fire)",
        ruler_en: "Jupiter (Guru)",
        ruler_hi: "गुरु (Jupiter)",
        core_en: "philosophical breadth, hopeful exploration, and ethical teaching",
        core_hi: "दार्शनिक विस्तार, आशावादी अन्वेषण और नैतिक मार्गदर्शन",
        strength_en: ["Big-picture optimism", "Love of wisdom and travel"],
        strength_hi: ["विशाल दृष्टिकोण व आशावाद", "ज्ञान और यात्रा के प्रति रुचि"],
        watch_en: "Pair lofty vision with consistent day-to-day follow-through.",
        watch_hi: "ऊंचे लक्ष्यों के साथ दैनिक अनुशासन भी बनाए रखें।",
    },
    SignProfile {
        sign: ZodiacSign::Capricorn,
        element_en: "Earth",
        element_hi: "पृथ्वी (Earth)",
        ruler_en: "Saturn (Shani)",
        ruler_hi: "शनि (Saturn)",
        core_en: "patient discipline, structural stewardship, and long-horizon ambition",
        core_hi: "धैर्यपूर्ण अनुशासन, जिम्मेदार व्यवस्था और दीर्घकालिक लक्ष्य",
        strength_en: ["Resilient work ethic", "Calm mastery under responsibility"],
        strength_hi: ["अथक कार्यनिष्ठा", "ज़िम्मेदारी में शांत दक्षता"],
        watch_en: "Make deliberate time for rest alongside duty.",
        watch_hi: "कर्तव्य के साथ विश्राम और सहजता को भी समय दें।",
    },
    SignProfile {
        sign: ZodiacSign::Aquarius,
        element_en: "Air",
        element_hi: "वायु (Air)",
        ruler_en: "Saturn (Shani)",
        ruler_hi: "शनि (Saturn)",
        core_en: "independent thinking, civic systems awareness, and original insight",
        core_hi: "स्वतंत्र चिंतन, सामूहिक व्यवस्था की समझ और मौलिक दृष्टिकोण",
        strength_en: [
            "Forward-looking objectivity",
            "Principled community mindset",
        ],
        strength_hi: ["भविष्योन्मुखी निष्पक्षता", "सामाजिक हित की भावना"],
        watch_en: "Stay emotionally present with close friends, not only big ideas.",
        watch_hi: "केवल विचारों तक सीमित न रहकर अपनों से भावनात्मक जुड़ाव रखें।",
    },
    SignProfile {
        sign: ZodiacSign::Pisces,
        element_en: "Water",
        element_hi: "जल (Water)",
        ruler_en: "Jupiter (Guru)",
        ruler_hi: "गुरु (Jupiter)",
        core_en: "compassionate imagination, contemplative depth, and creative synthesis",
        core_hi: "करुणामय कल्पना, आध्यात्मिक गहराई और सृजनात्मक समन्वय",
        strength_en: ["Boundless empathy", "Intuitive artistic sensitivity"],
        strength_hi: ["निःस्वार्थ संवेदनशीलता", "सहज कलात्मक व आध्यात्मिक बोध"],
        watch_en: "Keep clear practical boundaries around time and energy.",
        watch_hi: "अपने समय और ऊर्जा के लिए स्पष्ट व्यावहारिक सीमाएं रखें।",
    },
];

fn profile_for(sign: ZodiacSign) -> &'static SignProfile {
    let profile = &SIGN_PROFILES[sign.index()];
    debug_assert_eq!(profile.sign, sign);
    profile
}

pub fn build_sign_insight(
    system: AstrologySystem,
    rule_type: RuleType,
    sign_key: &str,
    locale: Locale,
) -> Option<InsightItem> {
    let sign = ZodiacSign::from_key(sign_key)?;
    let p = profile_for(sign);
    let label = sign.label(system, locale);

    let (title, summary) = match (system, rule_type, locale) {
        (AstrologySystem::Vedic, RuleType::Lagna, Locale::En) => (
            format!("Vedic Lagna: {label}"),
            format!(
                "A {label} Ascendant frames your life path through {}.",
                p.core_en
            ),
        ),
        (AstrologySystem::Vedic, RuleType::Lagna, Locale::Hi) => (
            format!("वैदिक लग्न: {label}"),
            format!("{label} लग्न आपके जीवन मार्ग को {} से दिशा देता है।", p.core_hi),
        ),
        (AstrologySystem::Vedic, RuleType::MoonSign, Locale::En) => (
            format!("Chandra Rashi (Moon): {label}"),
            format!(
                "With your Sidereal Moon in {label}, your mind processes experience via {}.",
                p.core_en
            ),
        ),
        (AstrologySystem::Vedic, RuleType::MoonSign, Locale::Hi) => (
            format!("चंद्र राशि: {label}"),
            format!(
                "{label} चंद्र राशि में आपका मन {} के माध्यम से अनुभवों को ग्रहण करता है।",
                p.core_hi
            ),
        ),
        (AstrologySystem::Western, RuleType::SunSign, Locale::En) => (
            format!("Tropical Sun in {label}"),
            format!(
                "Your Sun in {label} expresses core vitality through {}.",
                p.core_en
            ),
        ),
        (AstrologySystem::Western, RuleType::SunSign, Locale::Hi) => (
            format!("सायन सूर्य: {label}"),
            format!(
                "{label} में सूर्य आपकी मूल जीवन-ऊर्जा को {} द्वारा प्रकट करता है।",
                p.core_hi
            ),
        ),
        (AstrologySystem::Western, RuleType::MoonSign, Locale::En) => (
            format!("Tropical Moon in {label}"),
            format!(
                "Emotionally, a {label} Moon finds comfort and instinct in {}.",
                p.core_en
            ),
        ),
        (AstrologySystem::Western, RuleType::MoonSign, Locale::Hi) => (
            format!("सायन चंद्र: {label}"),
            format!(
                "भावनात्मक रूप से {label} का चंद्र {} में सहजता और सुरक्षा पाता है।",
                p.core_hi
            ),
        ),
        (_, _, Locale::En) => (
            format!("Rising Sign (Ascendant): {label}"),
            format!(
                "With {label} rising on the eastern horizon, your outer style radiates {}.",
                p.core_en
            ),
        ),
        (_, _, Locale::Hi) => (
            format!("उदीयमान लग्न: {label}"),
            format!(
                "पूर्वी क्षितिज पर {label} उदय होने से आपका बाहरी व्यक्तित्व {} दर्शाता है।",
                p.core_hi
            ),
        ),
    };

    let (strengths, watch_outs) = match locale {
        Locale::En => (
            vec![p.strength_en[0].to_string(), p.strength_en[1].to_string()],
            vec![p.watch_en.to_string()],
        ),
        Locale::Hi => (
            vec![p.strength_hi[0].to_string(), p.strength_hi[1].to_string()],
            vec![p.watch_hi.to_string()],
        ),
    };

    Some(InsightItem {
        rule_type: rule_type.as_str().to_string(),
        title,
        summary,
        strengths,
        watch_outs,
    })
}

pub fn build_nakshatra_insight(nakshatra_key: &str, locale: Locale) -> Option<InsightItem> {
    let idx = NAKSHATRAS.iter().position(|n| n.key == nakshatra_key)?;
    let info = NAKSHATRAS[idx];
    let name = info.label(locale);

    let (theme_en, theme_hi) = match idx % 9 {
        0 => (
            "swift renewal, healing momentum, and fresh starts",
            "तीव्र नवचेतना, उपचार ऊर्जा और नई शुरुआत",
        ),
        1 => (
            "creative containment, endurance, and steady transformation",
            "सृजनात्मक धैर्य, सहनशीलता और स्थिर रूपांतरण",
        ),
        2 => (
            "sharp discernment, purification, and focused clarity",
            "तीक्ष्ण विवेक, शुद्धि और स्पष्ट एकाग्रता",
        ),
        3 => (
            "fertile growth, beauty, and steady nourishment",
            "समृद्ध विकास, सौंदर्य और स्थिर पोषण",
        ),
        4 => (
            "curious seeking, gentle adaptability, and discovery",
            "जिज्ञासु खोज, सौम्य अनुकूलन और अन्वेषण",
        ),
        5 => (
            "emotional honesty, renewal after storms, and insight",
            "भावनात्मक स्पष्टता, संकट के बाद नवजीवन और गहरी समझ",
        ),
        6 => (
            "restorative optimism, wisdom, and safe return",
            "पुनर्निर्माणकारी आशावाद, विवेक और शुभ विस्तार",
        ),
        7 => (
            "protective nourishment, patience, and ethical care",
            "पोषक संरक्षण, धैर्य और धर्मनिष्ठ देखभाल",
        ),
        _ => (
            "strategic depth, quiet devotion, and perceptive intuition",
            "रणनीतिक गहराई, शांत निष्ठा और सूक्ष्म अंतर्दृष्टि",
        ),
    };

    match locale {
        Locale::En => Some(InsightItem {
            rule_type: RuleType::Nakshatra.as_str().to_string(),
            title: format!("Janma Nakshatra: {name}"),
            summary: format!("{name} Nakshatra colors your lunar temperament with {theme_en}."),
            strengths: vec![format!("Natural resonance with {theme_en}")],
            watch_outs: vec![
                "Honor your natural pacing instead of forcing sudden outcomes.".to_string(),
            ],
        }),
        Locale::Hi => Some(InsightItem {
            rule_type: RuleType::Nakshatra.as_str().to_string(),
            title: format!("जन्म नक्षत्र: {name}"),
            summary: format!("{name} नक्षत्र आपके चंद्र स्वभाव को {theme_hi} से जोड़ता है।"),
            strengths: vec![format!("{theme_hi} के साथ स्वाभाविक तालमेल")],
            watch_outs: vec![
                "अचानक परिणाम की जल्दबाज़ी के बजाय अपनी स्वाभाविक गति का सम्मान करें।".to_string(),
            ],
        }),
    }
}

pub fn build_sign_guide(system: AstrologySystem, sign: ZodiacSign, locale: Locale) -> SignGuide {
    let p = profile_for(sign);
    let sign_name = sign.label(system, locale).to_string();

    match locale {
        Locale::En => SignGuide {
            system,
            sign_key: sign.key().to_string(),
            sign_name: sign_name.clone(),
            locale,
            element: p.element_en.to_string(),
            ruling_planet: p.ruler_en.to_string(),
            title: match system {
                AstrologySystem::Vedic => format!("{sign_name} in Vedic Astrology (Sidereal)"),
                AstrologySystem::Western => format!("{sign_name} in Western Astrology (Tropical)"),
            },
            summary: format!(
                "{sign_name} is a {} sign ruled by {}. In practice it emphasizes {}.",
                p.element_en, p.ruler_en, p.core_en
            ),
            strengths: vec![p.strength_en[0].to_string(), p.strength_en[1].to_string()],
            watch_outs: vec![p.watch_en.to_string()],
        },
        Locale::Hi => SignGuide {
            system,
            sign_key: sign.key().to_string(),
            sign_name: sign_name.clone(),
            locale,
            element: p.element_hi.to_string(),
            ruling_planet: p.ruler_hi.to_string(),
            title: match system {
                AstrologySystem::Vedic => format!("वैदिक ज्योतिष में {sign_name}"),
                AstrologySystem::Western => format!("पाश्चात्य ज्योतिष में {sign_name}"),
            },
            summary: format!(
                "{sign_name} {} तत्व की राशि है जिसके स्वामी {} हैं। यह मुख्यतः {} को दर्शाती है।",
                p.element_hi, p.ruler_hi, p.core_hi
            ),
            strengths: vec![p.strength_hi[0].to_string(), p.strength_hi[1].to_string()],
            watch_outs: vec![p.watch_hi.to_string()],
        },
    }
}
