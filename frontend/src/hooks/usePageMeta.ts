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
  }, [title, description]);
}
