/**
 * SyncInk Brand Palette — Extracted directly from `/public/syncink-main-logo.png`
 * using `sharp` + k-means clustering in OKLab / OKLCH (`scripts/extract-logo-palette.mjs`).
 */

export const BRAND_LOGO_EXTRACTION = {
  source: "/public/syncink-main-logo.png",
  dominantPrimary: {
    hex: "#643bea",
    oklch: "oklch(51.7% 0.2428 285.0)",
    share: 0.2666,
  },
  secondaryAccent: {
    hex: "#ab83f4",
    oklch: "oklch(69.5% 0.1629 298.2)",
    share: 0.2608,
  },
  luminousHighlight: {
    hex: "#dccaf9",
    oklch: "oklch(86.9% 0.0666 302.7)",
    share: 0.21,
  },
  deepShadow: {
    hex: "#160943",
    oklch: "oklch(20.8% 0.1001 283.3)",
    share: 0.2002,
  },
  midtone: {
    hex: "#422b7f",
    oklch: "oklch(36.8% 0.1345 291.1)",
    share: 0.0623,
  },
} as const;

export const BRAND_SCALE = {
  50: "#eeefff",
  100: "#dcdcff",
  200: "#c2c0ff",
  300: "#b6adff",
  400: "#907aff",
  500: "#643bea",
  600: "#5628d1",
  700: "#4213a8",
  800: "#2b0974",
  900: "#150641",
  950: "#080420",
} as const;

export const BRAND_SURFACE_TOKENS = {
  baseBackground: "#060812",
  accent: "#ab83f4", // Icons, borders, focus rings, and large UI only — never use for body text
  accentGlow: "rgba(100, 59, 234, 0.38)",
  surface: "#0b0f1e",
  surfaceGlass: "rgba(12, 16, 34, 0.56)",
  strokeGlass: "rgba(220, 202, 249, 0.18)",
  textHi: "#f4f6ff", // 8.98:1 over brightest aurora glass glare, 18.52:1 on #060812
  textMid: "#c4cbe4", // 6.00:1 over brightest aurora glass glare, 12.38:1 on #060812
  textLo: "#acb6d8", // 4.81:1 WCAG AA over brightest aurora glass glare
} as const;
