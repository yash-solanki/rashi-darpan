import type { AstrologySystem } from "../types/astro";

export interface NavItem {
  key: string;
  labelKey: string;
  to: string;
  end?: boolean;
}

// Single menu config: add future features here, header renders them all.
// Login is rendered separately because it opens a dialog, not a route.
export function buildNavItems(system: AstrologySystem): NavItem[] {
  return [
    { key: "kundli", labelKey: "app.navCalculator", to: "/", end: true },
    { key: "matching", labelKey: "app.navMatching", to: "/matching" },
    { key: "learn", labelKey: "app.navLearnShort", to: "/learn" },
    { key: "guides", labelKey: "app.navGuides", to: `/guides/${system}/aries` },
    { key: "myKundlis", labelKey: "app.navMyKundlis", to: "/#my-kundlis" },
    { key: "about", labelKey: "app.navAbout", to: "/about" },
  ];
}
