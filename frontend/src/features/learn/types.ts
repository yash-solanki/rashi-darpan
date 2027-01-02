export interface ArticleSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LocalizedArticle {
  title: string;
  metaDescription: string;
  eyebrow: string;
  shortSummary: string;
  intro: string;
  sections: ArticleSection[];
  keyTakeaways: string[];
}

export interface AstrologyArticle {
  slug: string;
  readingMinutes: number;
  recommendedLink: "/" | "/matching" | "/guides/vedic/aries";
  en: LocalizedArticle;
  hi: LocalizedArticle;
}

export interface ArticleSummary {
  slug: string;
  readingMinutes: number;
  en: {
    title: string;
    eyebrow: string;
    shortSummary: string;
  };
  hi: {
    title: string;
    eyebrow: string;
    shortSummary: string;
  };
}
