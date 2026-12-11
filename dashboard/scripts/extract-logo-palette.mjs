import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

/**
 * Exact sRGB [0..255] <-> Linear sRGB <-> OKLab / OKLCH (Bjorn Ottosson specification)
 */
function srgbToLinear(c) {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function linearToSrgbByte(lin) {
  const clamped = Math.min(1, Math.max(0, lin));
  const s = clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(Math.min(255, Math.max(0, s * 255)));
}

function srgbToOklab(r, g, b) {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

function oklabToSrgb(L, a, b) {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return {
    r: linearToSrgbByte(lr),
    g: linearToSrgbByte(lg),
    b: linearToSrgbByte(lb),
  };
}

function oklabToOklch(L, a, b) {
  const C = Math.hypot(a, b);
  let H = (Math.atan2(b, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { L, C, H };
}

function oklchToOklab(L, C, H) {
  const rad = (H * Math.PI) / 180;
  return { L, a: C * Math.cos(rad), b: C * Math.sin(rad) };
}

function rgbToHex(r, g, b) {
  return (
    "#" +
    [r, g, b]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}

function relativeLuminance(r, g, b) {
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

function contrastRatio(hexA, hexB) {
  const parse = (h) => [
    parseInt(h.slice(1, 3), 16),
    parseInt(h.slice(3, 5), 16),
    parseInt(h.slice(5, 7), 16),
  ];
  const lumA = relativeLuminance(...parse(hexA));
  const lumB = relativeLuminance(...parse(hexB));
  const hi = Math.max(lumA, lumB);
  const lo = Math.min(lumA, lumB);
  return (hi + 0.05) / (lo + 0.05);
}

function runKMeansOklab(samples, k = 6, iterations = 35) {
  // Deterministic farthest-point seeding in OKLab
  const centroids = [samples[0]];
  while (centroids.length < k && centroids.length < samples.length) {
    let bestIdx = 0;
    let bestDist = -1;
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i];
      let minD = Infinity;
      for (const c of centroids) {
        const d = (p.L - c.L) ** 2 + (p.a - c.a) ** 2 + (p.b - c.b) ** 2;
        if (d < minD) minD = d;
      }
      if (minD > bestDist) {
        bestDist = minD;
        bestIdx = i;
      }
    }
    centroids.push({ ...samples[bestIdx] });
  }

  let assignments = new Int32Array(samples.length);
  for (let iter = 0; iter < iterations; iter++) {
    const sums = Array.from({ length: centroids.length }, () => ({ L: 0, a: 0, b: 0, count: 0 }));
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i];
      let bestC = 0;
      let bestDist = Infinity;
      for (let cIdx = 0; cIdx < centroids.length; cIdx++) {
        const c = centroids[cIdx];
        const d = (p.L - c.L) ** 2 + (p.a - c.a) ** 2 + (p.b - c.b) ** 2;
        if (d < bestDist) {
          bestDist = d;
          bestC = cIdx;
        }
      }
      assignments[i] = bestC;
      sums[bestC].L += p.L;
      sums[bestC].a += p.a;
      sums[bestC].b += p.b;
      sums[bestC].count += 1;
    }
    for (let cIdx = 0; cIdx < centroids.length; cIdx++) {
      if (sums[cIdx].count > 0) {
        centroids[cIdx] = {
          L: sums[cIdx].L / sums[cIdx].count,
          a: sums[cIdx].a / sums[cIdx].count,
          b: sums[cIdx].b / sums[cIdx].count,
        };
      }
    }
  }

  const counts = new Array(centroids.length).fill(0);
  for (const a of assignments) counts[a]++;

  return centroids
    .map((c, idx) => {
      const lch = oklabToOklch(c.L, c.a, c.b);
      const rgb = oklabToSrgb(c.L, c.a, c.b);
      return {
        share: counts[idx] / samples.length,
        oklch: {
          L: Number(lch.L.toFixed(4)),
          C: Number(lch.C.toFixed(4)),
          H: Number(lch.H.toFixed(1)),
        },
        cssOklch: `oklch(${(lch.L * 100).toFixed(1)}% ${lch.C.toFixed(4)} ${lch.H.toFixed(1)})`,
        hex: rgbToHex(rgb.r, rgb.g, rgb.b),
      };
    })
    .filter((c) => c.share > 0.005)
    .sort((a, b) => b.share - a.share);
}

async function main() {
  const logoPath = path.resolve(import.meta.dirname, "..", "public", "syncink-main-logo.png");
  const { data, info } = await sharp(logoPath)
    .resize(128, 128, { fit: "contain" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const allSamples = [];
  const chromaticSamples = [];

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a < 160) continue;

    const lab = srgbToOklab(r, g, b);
    const { L, C } = oklabToOklch(lab.L, lab.a, lab.b);
    allSamples.push(lab);
    // Isolate emblem hues separate from dark background (#000..#0a)
    if (L > 0.18 && C > 0.04) {
      chromaticSamples.push(lab);
    }
  }

  const allClusters = runKMeansOklab(allSamples, 6);
  const chromaticClusters = runKMeansOklab(chromaticSamples, 5);

  const primary = chromaticClusters[0];
  const secondary = chromaticClusters.find((c) => Math.abs(c.oklch.H - primary.oklch.H) > 20) || chromaticClusters[1] || primary;
  const highlight = chromaticClusters.reduce((best, c) => (c.oklch.L > best.oklch.L ? c : best), primary);

  // Build 50..950 brand ramp around primary OKLCH hue
  const rampStops = [
    ["50", 0.96, primary.oklch.C * 0.16],
    ["100", 0.91, primary.oklch.C * 0.28],
    ["200", 0.84, primary.oklch.C * 0.48],
    ["300", 0.76, primary.oklch.C * 0.72],
    ["400", 0.68, primary.oklch.C * 0.92],
    ["500", primary.oklch.L, primary.oklch.C],
    ["600", Math.max(0.46, primary.oklch.L - 0.08), primary.oklch.C * 0.96],
    ["700", Math.max(0.38, primary.oklch.L - 0.16), primary.oklch.C * 0.85],
    ["800", 0.29, primary.oklch.C * 0.65],
    ["900", 0.20, primary.oklch.C * 0.42],
    ["950", 0.14, primary.oklch.C * 0.24],
  ];

  const brandRamp = {};
  for (const [stop, L, C] of rampStops) {
    const lab = oklchToOklab(L, C, primary.oklch.H);
    const rgb = oklabToSrgb(lab.L, lab.a, lab.b);
    brandRamp[stop] = {
      hex: rgbToHex(rgb.r, rgb.g, rgb.b),
      oklch: `oklch(${(L * 100).toFixed(1)}% ${C.toFixed(4)} ${primary.oklch.H.toFixed(1)})`,
    };
  }

  const baseBg = "#060812";
  const textTokens = {
    "text-hi": "#f4f6ff",
    "text-mid": "#c4cbe4",
    "text-lo": "#939ec0",
  };
  const wcagChecks = Object.fromEntries(
    Object.entries(textTokens).map(([k, hex]) => [
      k,
      { hex, contrastVsBase: Number(contrastRatio(hex, baseBg).toFixed(2)) },
    ])
  );

  const report = {
    sourceImage: logoPath,
    sampledPixels: {
      totalOpaque: allSamples.length,
      chromaticEmblemPixels: chromaticSamples.length,
    },
    allClusters,
    chromaticClusters,
    selectedTokens: {
      dominantPrimary: primary,
      secondaryAccent: secondary,
      luminousHighlight: highlight,
      brandRamp,
      wcagChecks,
    },
  };

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
