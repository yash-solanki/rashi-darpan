import type { ArticleSummary } from "./types";

// Lightweight metadata index kept separate from full article prose so HomePage and Footer
// render links to all 10 guides without pulling the full article bodies into the main bundle.
export const LEARN_ARTICLE_SUMMARIES: ArticleSummary[] = [
  {
    slug: "kundli-kaise-padhein",
    readingMinutes: 6,
    en: {
      title: "How to Read a Kundli: Step-by-Step Beginner Guide",
      eyebrow: "Kundli Basics",
      shortSummary:
        "Learn how Lagna, North Indian diamond houses, sign numbers, planets, and Dasha fit together.",
    },
    hi: {
      title: "कुंडली कैसे पढ़ें: शुरुआती लोगों के लिए आसान गाइड",
      eyebrow: "कुंडली की शुरुआत",
      shortSummary:
        "लग्न, उत्तर भारतीय चक्र के 12 खानों, राशि अंक, ग्रह और दशा को क्रम से पढ़ना सीखें।",
    },
  },
  {
    slug: "twelve-bhavas",
    readingMinutes: 7,
    en: {
      title: "The 12 Houses (Bhavas) in Vedic Astrology",
      eyebrow: "Houses & Structure",
      shortSummary:
        "Understand what every house from Tanu Bhava (1st) to Vyaya Bhava (12th) governs in daily life.",
    },
    hi: {
      title: "कुंडली के 12 भाव: हर भाव किस जीवन क्षेत्र को दर्शाता है",
      eyebrow: "भाव परिचय",
      shortSummary:
        "प्रथम भाव (लग्न) से लेकर बारहवें भाव (व्यय) तक हर भाव के अर्थ, केंद्र, त्रिकोण और उपचय समझें।",
    },
  },
  {
    slug: "nine-grahas",
    readingMinutes: 7,
    en: {
      title: "The 9 Planets (Navagraha): Sun Through Ketu Explained",
      eyebrow: "Planetary Foundations",
      shortSummary:
        "Explore the temperament, natural friendships, and life themes of all nine Vedic Grahas.",
    },
    hi: {
      title: "नवग्रह: सूर्य से केतु तक 9 ग्रहों का स्वभाव और प्रभाव",
      eyebrow: "नवग्रह ज्ञान",
      shortSummary:
        "सूर्य, चंद्र, मंगल, बुध, गुरु, शुक्र, शनि, राहु और केतु के कारकत्व व संतुलन को जानें।",
    },
  },
  {
    slug: "mangal-dosha",
    readingMinutes: 6,
    en: {
      title: "Mangal Dosha Explained: Rules, Nuances & Cancellations",
      eyebrow: "Marriage & Compatibility",
      shortSummary:
        "Separating traditional Mars placement rules and natural cancellations from common myths.",
    },
    hi: {
      title: "मांगलिक दोष क्या है? नियम, प्रभाव और दोष-निवारण अपवाद",
      eyebrow: "विवाह एवं मिलान",
      shortSummary:
        "मंगल के 1, 4, 7, 8, 12 भावों में होने का सही अर्थ और पारंपरिक मंगल भंग नियम समझें।",
    },
  },
  {
    slug: "sade-sati",
    readingMinutes: 6,
    en: {
      title: "Shani Sade Sati & Dhaiya: Phases, Timing & Mindset",
      eyebrow: "Saturn Transits",
      shortSummary:
        "How Saturn's 7.5-year cycle over your natal Moon works and why it is about discipline, not fear.",
    },
    hi: {
      title: "शनि की साढ़ेसाती और ढैया: तीन चरण, प्रभाव और सही सोच",
      eyebrow: "शनि गोचर",
      shortSummary:
        "चंद्र राशि पर शनि के 7.5 वर्ष के गोचर के उदय, शिखर व अस्त चरणों को बिना डर समझें।",
    },
  },
  {
    slug: "vimshottari-dasha",
    readingMinutes: 6,
    en: {
      title: "Vimshottari Dasha: Mahadasha, Antardasha & Life Timing",
      eyebrow: "Timing System",
      shortSummary:
        "Why your birth Moon Nakshatra unlocks a 120-year planetary timeline for predicting periods.",
    },
    hi: {
      title: "विंशोत्तरी दशा: महादशा, अंतर्दशा और समय का विज्ञान",
      eyebrow: "दशा प्रणाली",
      shortSummary:
        "जन्म नक्षत्र से 120 वर्ष का महादशा क्रम कैसे तय होता है और अंतर्दशा फल कैसे बदलती है।",
    },
  },
  {
    slug: "kundli-matching-ashtakoota",
    readingMinutes: 7,
    en: {
      title: "Kundli Matching & Ashtakoota 36 Guna System",
      eyebrow: "Ashtakoota Milan",
      shortSummary:
        "A breakdown of all 8 Kootas, Guna thresholds, and why compatibility goes beyond one score.",
    },
    hi: {
      title: "कुंडली मिलान और अष्टकूट 36 गुण प्रणाली की पूरी समझ",
      eyebrow: "अष्टकूट मिलान",
      shortSummary:
        "वर्ण से नाड़ी तक सभी 8 कूट, नाड़ी व भकूट दोष और 36 में से 18+ गुणों का वास्तविक महत्व।",
    },
  },
  {
    slug: "navamsa-d9-chart",
    readingMinutes: 6,
    en: {
      title: "Navamsa (D9) Chart: Marriage, Dharma & Planet Strength",
      eyebrow: "Divisional Charts",
      shortSummary:
        "Why classical texts treat D9 as the fruit of the Rashi tree and inspect it alongside Lagna.",
    },
    hi: {
      title: "नवांश कुंडली (D9 चार्ट): विवाह, धर्म और ग्रह बल की परीक्षा",
      eyebrow: "वर्ग कुंडली",
      shortSummary:
        "लग्न कुंडली के बाद D9 नवांश क्यों देखा जाता है और वर्गोत्तम ग्रह का क्या अर्थ होता है।",
    },
  },
  {
    slug: "gochar-planetary-transits",
    readingMinutes: 6,
    en: {
      title: "Gochar (Planetary Transits): Today's Sky vs Your Birth Chart",
      eyebrow: "Daily & Yearly Transits",
      shortSummary:
        "How fast and slow moving planets trigger natal promises stored in your Kundli and Dasha.",
    },
    hi: {
      title: "ग्रह गोचर (Gochar): वर्तमान ग्रह चाल कुंडली को कैसे सक्रिय करती है",
      eyebrow: "दैनिक एवं वार्षिक गोचर",
      shortSummary:
        "चंद्र राशि से गोचर, वेद स्थान और दशा के साथ गुरु, शनि, राहु व सूर्य के बदलाव समझें।",
    },
  },
  {
    slug: "janm-kundli-ke-fayde",
    readingMinutes: 6,
    en: {
      title: "Benefits & Wise Use of a Janm Kundli in Modern Life",
      eyebrow: "Practical Wisdom",
      shortSummary:
        "Using your birth chart as a mirror for strengths, patience, and balanced life decisions.",
    },
    hi: {
      title: "जन्म कुंडली के लाभ: आत्म-चिंतन और सही जीवन योजना का माध्यम",
      eyebrow: "व्यावहारिक ज्योतिष",
      shortSummary:
        "अंधविश्वास या डर के बिना अपने स्वभाव, करियर, रिश्तों और समय प्रबंधन के लिए कुंडली कैसे काम आती है।",
    },
  },
];
