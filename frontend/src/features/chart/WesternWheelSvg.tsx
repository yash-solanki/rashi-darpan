import { memo } from "react";
import { useTranslation } from "react-i18next";

import type { LocaleCode, PlanetPlacement, WesternChart } from "../../types/astro";

interface WesternWheelSvgProps {
  western: WesternChart;
  locale: LocaleCode;
}

const SIGN_GLYPHS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];

const PLANET_ABBR: Record<string, { en: string; hi: string }> = {
  sun: { en: "Su", hi: "सू" },
  moon: { en: "Mo", hi: "चं" },
  mercury: { en: "Me", hi: "बु" },
  venus: { en: "Ve", hi: "शु" },
  mars: { en: "Ma", hi: "मं" },
  jupiter: { en: "Ju", hi: "गु" },
  saturn: { en: "Sa", hi: "श" },
  uranus: { en: "Ur", hi: "अ" },
  neptune: { en: "Ne", hi: "व" },
  pluto: { en: "Pl", hi: "य" },
  north_node: { en: "NN", hi: "उ" },
  south_node: { en: "SN", hi: "द" },
};

const CX = 220;
const CY = 220;

// Convert ecliptic longitude so the Ascendant sits at 9 o'clock (180 deg SVG) and signs flow counter-clockwise.
function eclipticToSvgRad(longitude: number, ascendant: number): number {
  const angleDeg = 180 - (longitude - ascendant);
  return (angleDeg * Math.PI) / 180;
}

function polarPoint(radius: number, rad: number): { x: number; y: number } {
  return {
    x: CX + radius * Math.cos(rad),
    y: CY + radius * Math.sin(rad),
  };
}

// Separate closely clustered planets by >= 15 degrees visually so labels never overlap,
// including across the 360/0 degree Aries wrap-around boundary.
function spreadPlanetAngles(
  planets: PlanetPlacement[]
): Array<{ planet: PlanetPlacement; displayLon: number }> {
  const sorted = [...planets].sort((a, b) => a.longitude - b.longitude);
  const placed: Array<{ planet: PlanetPlacement; displayLon: number }> = [];

  for (const planet of sorted) {
    let displayLon = planet.longitude;
    const prev = placed[placed.length - 1];
    if (prev && displayLon - prev.displayLon < 15) {
      displayLon = prev.displayLon + 15;
    }
    placed.push({ planet, displayLon });
  }

  if (placed.length > 1) {
    const first = placed[0];
    const last = placed[placed.length - 1];
    if (first.displayLon + 360 - last.displayLon < 15) {
      first.displayLon = (last.displayLon + 15) % 360;
    }
  }

  return placed;
}

/**
 * Renders a circular Western natal wheel showing zodiac sign boundaries, Placidus cusps,
 * Ascendant/MC axes, and collision-spaced planet markers.
 */
export const WesternWheelSvg = memo(function WesternWheelSvg({
  western,
  locale,
}: WesternWheelSvgProps) {
  const { t } = useTranslation();
  const asc = western.ascendantLongitude;
  const retroTag = t("chart.retrogradeBadge");
  const placedPlanets = spreadPlanetAngles(western.planets);
  const ascPos = polarPoint(209, eclipticToSvgRad(asc, asc));
  const mcPos = polarPoint(209, eclipticToSvgRad(western.mcLongitude, asc));

  return (
    <div className="rounded-xl border border-gold-500/20 bg-cosmic-950/75 p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
        {t("chart.svgTitleWestern", { houseSystem: western.houseSystem })}
      </h3>

      <div className="mt-3 flex justify-center">
        <svg
          viewBox="0 0 440 440"
          className="h-72 w-72 max-w-full sm:h-80 sm:w-80"
          role="img"
          aria-label={t("chart.svgTitleWestern", { houseSystem: western.houseSystem })}
        >
          {/* Outer zodiac ring and inner house rings */}
          <circle cx={CX} cy={CY} r={196} fill="#0b1120" stroke="#6366f1" strokeOpacity="0.5" strokeWidth="1.5" />
          <circle cx={CX} cy={CY} r={160} fill="none" stroke="#475569" strokeWidth="1.2" />
          <circle cx={CX} cy={CY} r={74} fill="none" stroke="#334155" strokeWidth="1" />

          {/* 12 Zodiac boundaries & glyphs */}
          {SIGN_GLYPHS.map((glyph, idx) => {
            const boundaryRad = eclipticToSvgRad(idx * 30, asc);
            const midRad = eclipticToSvgRad(idx * 30 + 15, asc);
            const pOuter = polarPoint(196, boundaryRad);
            const pInner = polarPoint(160, boundaryRad);
            const labelPos = polarPoint(178, midRad);

            return (
              <g key={glyph}>
                <line
                  x1={pInner.x}
                  y1={pInner.y}
                  x2={pOuter.x}
                  y2={pOuter.y}
                  stroke="#475569"
                  strokeWidth="1"
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y + 4}
                  textAnchor="middle"
                  className="fill-indigo-300 text-[13px]"
                >
                  {glyph}
                </text>
              </g>
            );
          })}

          {/* Placidus / fallback house cusps */}
          {western.houseCusps.map((cuspLon, idx) => {
            const rad = eclipticToSvgRad(cuspLon, asc);
            const isAxis = idx === 0 || idx === 3 || idx === 6 || idx === 9;
            const pOuter = polarPoint(160, rad);
            const pInner = polarPoint(74, rad);
            const numPos = polarPoint(60, eclipticToSvgRad(cuspLon + 15, asc));

            return (
              <g key={idx}>
                <line
                  x1={pInner.x}
                  y1={pInner.y}
                  x2={pOuter.x}
                  y2={pOuter.y}
                  stroke={isAxis ? "#818cf8" : "#334155"}
                  strokeWidth={isAxis ? "1.6" : "0.9"}
                />
                <text
                  x={numPos.x}
                  y={numPos.y + 3}
                  textAnchor="middle"
                  className="fill-slate-500 text-[9px] font-medium"
                >
                  {idx + 1}
                </text>
              </g>
            );
          })}

          {/* ASC and MC labels */}
          <text
            x={ascPos.x}
            y={ascPos.y + 3}
            textAnchor="middle"
            className="fill-gold-300 text-[10px] font-bold"
          >
            ASC
          </text>
          <text
            x={mcPos.x}
            y={mcPos.y + 3}
            textAnchor="middle"
            className="fill-gold-300 text-[10px] font-bold"
          >
            MC
          </text>

          {/* Planet markers */}
          {placedPlanets.map(({ planet, displayLon }) => {
            const tickRad = eclipticToSvgRad(planet.longitude, asc);
            const labelRad = eclipticToSvgRad(displayLon, asc);
            const tickOuter = polarPoint(158, tickRad);
            const tickInner = polarPoint(148, tickRad);
            const labelPos = polarPoint(128, labelRad);
            const abbr = PLANET_ABBR[planet.key]?.[locale] ?? planet.name.slice(0, 2);
            const tag = planet.retrograde ? `${abbr}(${retroTag})` : abbr;

            return (
              <g key={planet.key}>
                <line
                  x1={tickInner.x}
                  y1={tickInner.y}
                  x2={tickOuter.x}
                  y2={tickOuter.y}
                  stroke="#fbbf24"
                  strokeWidth="1.5"
                />
                <rect
                  x={labelPos.x - (tag.length * 3.1 + 3)}
                  y={labelPos.y - 6.5}
                  width={tag.length * 6.2 + 6}
                  height={13}
                  rx={3}
                  fill="#0b1120"
                  fillOpacity="0.92"
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y + 3}
                  textAnchor="middle"
                  className="fill-slate-100 text-[10px] font-semibold"
                >
                  {tag}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
});
