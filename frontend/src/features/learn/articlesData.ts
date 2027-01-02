import { ARTICLES_PART_1 } from "./articlesPart1";
import { ARTICLES_PART_2 } from "./articlesPart2";
import type { AstrologyArticle } from "./types";

// Aggregates full article content for lazy-loaded /learn routes while keeping HomePage lean.
export const ALL_ASTROLOGY_ARTICLES: AstrologyArticle[] = [
  ...ARTICLES_PART_1,
  ...ARTICLES_PART_2,
];

export function findArticleBySlug(slug: string | undefined): AstrologyArticle | undefined {
  if (!slug) return undefined;
  return ALL_ASTROLOGY_ARTICLES.find((article) => article.slug === slug);
}
