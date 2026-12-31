import { memo } from "react";
import { useTranslation } from "react-i18next";

import type { LocaleCode, PlanetPlacement, VedicChart } from "../../types/astro";

interface NorthIndianKundliSvgProps {
  vedic: VedicChart;
  locale: LocaleCode;
}

const SIGN_ORDER = [
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpio",
  "sagittarius",
  "capricorn",
  "aquarius",
  "pisces",
];

const PLANET_ABBR: Record<string, { en: string; hi: string }> = {
  sun: { en: "Su", hi: "सू" },
  moon: { en: "Mo", hi: "चं" },
  mars: { en: "Ma", hi: "मं" },
  mercury: { en: "Me", hi: "बु" },
  jupiter: { en: "Ju", hi: "गु" },
  venus: { en: "Ve", hi: "शु" },
  saturn: { en: "Sa", hi: "श" },
  rahu: { en: "Ra", hi: "रा" },
  ketu: { en: "Ke", hi: "के" },
};

// Fixed geometric centers for the 12 houses in a 400x400 North Indian diamond Kundli.
// Side triangles (H3, H5, H9, H11) push sign numbers toward the inner vertex so planets stay clear.
const HOUSE_ANCHORS: Record<
  number,
  { signX: number; signY: number; planetX: number; planetY: number; narrow?: boolean }
> = {
  1: { signX: 200, signY: 162, planetX: 200, planetY: 105 },
  2: { signX: 110, signY: 84, planetX: 110, planetY: 50 },
  3: { signX: 88, signY: 114, planetX: 46, planetY: 112, narrow: true },
  4: { signX: 162, signY: 204, planetX: 105, planetY: 200 },
  5: { signX: 88, signY: 294, planetX: 46, planetY: 290, narrow: true },
  6: { signX: 110, signY: 324, planetX: 110, planetY: 356 },
  7: { signX: 200, signY: 244, planetX: 200, planetY: 296 },
  8: { signX: 290, signY: 324, planetX: 290, planetY: 356 },
  9: { signX: 312, signY: 294, planetX: 354, planetY: 290, narrow: true },
  10: { signX: 238, signY: 204, planetX: 295, planetY: 200 },
  11: { signX: 312, signY: 114, planetX: 354, planetY: 112, narrow: true },
  12: { signX: 290, signY: 84, planetX: 290, planetY: 50 },
};

function formatPlanetToken(planet: PlanetPlacement, locale: LocaleCode, retroTag: string): string {
  const abbr = PLANET_ABBR[planet.key]?.[locale] ?? planet.name.slice(0, 2);
  return planet.retrograde ? `${abbr}(${retroTag})` : abbr;
}

/**
 * Renders an authentic North Indian diamond Kundli chart.
 * Memoized because house geometry only changes when the Vedic calculation or language updates.
 */
export const NorthIndianKundliSvg = memo(function NorthIndianKundliSvg({
  vedic,
  locale,
}: NorthIndianKundliSvgProps) {
  const { t } = useTranslation();
  const lagnaIdx = Math.max(0, SIGN_ORDER.indexOf(vedic.lagnaKey));
  const retroTag = t("chart.retrogradeBadge");

  const planetsByHouse = new Map<number, string[]>();
  for (const planet of vedic.planets) {
    const existing = planetsByHouse.get(planet.house) ?? [];
    existing.push(formatPlanetToken(planet, locale, retroTag));
    planetsByHouse.set(planet.house, existing);
  }

  return (
    <div className="rounded-xl border border-gold-500/20 bg-cosmic-950/75 p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-gold-300">
        {t("chart.svgTitleVedic")}
      </h3>

      <div className="mt-3 flex justify-center">
        <svg
          viewBox="0 0 400 400"
          className="h-72 w-72 max-w-full sm:h-80 sm:w-80"
          role="img"
          aria-label={t("chart.svgTitleVedic")}
        >
          <rect
            x="20"
            y="20"
            width="360"
            height="360"
            rx="6"
            fill="#0b1120"
            stroke="#f59e0b"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          <line x1="20" y1="20" x2="380" y2="380" stroke="#475569" strokeWidth="1.2" />
          <line x1="380" y1="20" x2="20" y2="380" stroke="#475569" strokeWidth="1.2" />
          <polygon
            points="200,20 380,200 200,380 20,200"
            fill="none"
            stroke="#f59e0b"
            strokeOpacity="0.45"
            strokeWidth="1.3"
          />

          {Array.from({ length: 12 }, (_, idx) => {
            const house = idx + 1;
            const signNum = ((lagnaIdx + idx) % 12) + 1;
            const anchor = HOUSE_ANCHORS[house];
            const tokens = planetsByHouse.get(house) ?? [];
            const perLine = anchor.narrow ? 1 : 2;
            const line1 = tokens.slice(0, perLine).join(" ");
            const line2 = tokens.slice(perLine, perLine * 2).join(" ");
            const line3 = tokens.slice(perLine * 2, perLine * 3).join(" ");

            return (
              <g key={house}>
                <text
                  x={anchor.signX}
                  y={anchor.signY}
                  textAnchor="middle"
                  className="fill-gold-400/80 text-[11px] font-semibold"
                >
                  {signNum}
                </text>
                {line1 && (
                  <text
                    x={anchor.planetX}
                    y={anchor.planetY - (line2 ? 6 : 0)}
                    textAnchor="middle"
                    className="fill-slate-100 text-[10.5px] font-medium"
                  >
                    {line1}
                  </text>
                )}
                {line2 && (
                  <text
                    x={anchor.planetX}
                    y={anchor.planetY + 8}
                    textAnchor="middle"
                    className="fill-slate-200 text-[10.5px] font-medium"
                  >
                    {line2}
                  </text>
                )}
                {line3 && (
                  <text
                    x={anchor.planetX}
                    y={anchor.planetY + 22}
                    textAnchor="middle"
                    className="fill-slate-300 text-[10.5px] font-medium"
                  >
                    {line3}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
});
