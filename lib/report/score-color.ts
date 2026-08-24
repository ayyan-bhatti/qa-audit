/**
 * Maps a 0-100 score to a color tier used across every gauge, bar, and badge.
 * Green = great, amber = needs work, red = poor.
 *
 * Two colors per tier, because one can't do both jobs on a light surface:
 *   `mark` — ring strokes and fills. Verified >= 3:1 against the page surface
 *            (WCAG non-text contrast). The old neon #00ffc6 measured 1.3:1 and
 *            was effectively invisible on white.
 *   `ink`  — the numeral and the tier label. Verified >= 4.5:1 for body text.
 *
 * ACCESSIBILITY: red and amber sit only ~ΔE 7 apart under deuteranopia, so tier
 * must never be signalled by color alone. Every consumer of this module also
 * renders the numeral or the `label` string — that's the secondary encoding,
 * and it's why `label` lives here rather than being optional decoration.
 *
 * The hex values MIRROR the --score-* CSS variables in app/globals.css and the
 * `score` colors in tailwind.config.ts. SVG strokes need the raw hex, Tailwind
 * classes need the token. Keep the three in sync.
 */

export type ScoreTier = "great" | "ok" | "poor";

export interface ScoreColor {
  tier: ScoreTier;
  /** Plain-English tier — the non-color encoding. Always render it or the score. */
  label: string;
  /** Hex for SVG strokes / inline styles. >= 3:1 on the page surface. */
  hex: string;
  /** Tailwind text color class, >= 4.5:1 (token-backed). */
  text: string;
  /** Tailwind background class for soft tinted fills. */
  bg: string;
  /** Tailwind border class for tinted outlines. */
  border: string;
  /** rgba glow used for drop-shadows. */
  glow: string;
}

export function getScoreColor(score: number): ScoreColor {
  if (score >= 90) {
    return {
      tier: "great",
      label: "Great",
      hex: "#009c78",
      text: "text-score-great-ink",
      bg: "bg-score-great/10",
      border: "border-score-great/30",
      glow: "rgba(0, 156, 120, 0.30)",
    };
  }
  if (score >= 50) {
    return {
      tier: "ok",
      label: "Needs work",
      hex: "#c77f00",
      text: "text-score-ok-ink",
      bg: "bg-score-ok/10",
      border: "border-score-ok/30",
      glow: "rgba(199, 127, 0, 0.28)",
    };
  }
  return {
    tier: "poor",
    label: "Poor",
    hex: "#e02424",
    text: "text-score-poor-ink",
    bg: "bg-score-poor/10",
    border: "border-score-poor/30",
    glow: "rgba(224, 36, 36, 0.28)",
  };
}
