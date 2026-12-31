import { useEffect } from "react";

interface PageMetaOptions {
  title: string;
  description: string;
}

function upsertMetaTag(
  selectorAttr: "name" | "property",
  key: string,
  content: string
) {
  let tag = document.querySelector<HTMLMetaElement>(
    `meta[${selectorAttr}="${key}"]`
  );
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(selectorAttr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}

/**
 * Updates document title, meta description, and OpenGraph tags per route and language
 * so client-navigated pages stay crawlable and shareable.
 */
export function usePageMeta({ title, description }: PageMetaOptions) {
  useEffect(() => {
    document.title = title;
    upsertMetaTag("name", "description", description);
    upsertMetaTag("property", "og:title", title);
    upsertMetaTag("property", "og:description", description);
    upsertMetaTag("property", "og:type", "website");
    upsertMetaTag("name", "twitter:card", "summary");
    upsertMetaTag("name", "twitter:title", title);
    upsertMetaTag("name", "twitter:description", description);
    // Canonical and og:url follow the route so shared/indexed URLs stay clean.
    const canonicalUrl = `https://rashi-darpan.pages.dev${window.location.pathname}`;
    upsertMetaTag("property", "og:url", canonicalUrl);
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", canonicalUrl);
  }, [title, description]);
}
