import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const dashboardRoot = path.resolve(import.meta.dirname, "..");
const outDir = path.join(dashboardRoot, "public", "og");

const CARDS = [
  {
    file: "default.png",
    eyebrow: "SYNCINK.SITE · DISCORD INFRASTRUCTURE",
    title: "High-Velocity Discord Bots &amp; Consoles",
    subtitle: "Private-thread ticketing, dynamic voice hubs, 48kHz Opus radio with Audia AI, and autonomous server security.",
    accentA: "#643bea",
    accentB: "#ab83f4",
    badge: "4 Coordinated Bots",
  },
  {
    file: "about.png",
    eyebrow: "PLATFORM ARCHITECTURE",
    title: "Isolated Bots. Shared Resilience.",
    subtitle: "Purpose-built Discord automation across Discord.js v14, Python asyncio, PostgreSQL, and Next.js 14.",
    accentA: "#643bea",
    accentB: "#06b6d4",
    badge: "Engineering Spec",
  },
  {
    file: "updates.png",
    eyebrow: "RELEASE NOTES &amp; CHANGELOG",
    title: "SyncInk Ecosystem Updates",
    subtitle: "Verified production releases, feature drops, and security improvements across every SyncInk system.",
    accentA: "#643bea",
    accentB: "#10b981",
    badge: "Live Changelog",
  },
  {
    file: "audia.png",
    eyebrow: "AUDIA AI BY SYNCINK",
    title: "Intelligent Taste-Vector AutoPlay",
    subtitle: "Six-stage real-time recommendation pipeline with zero-bleed language isolation for Discord communities.",
    accentA: "#643bea",
    accentB: "#dccaf9",
    badge: "Audia AI v1.0",
  },
  {
    file: "radio.png",
    eyebrow: "SYNCINK RADIO CONSOLE",
    title: "High-Fidelity 48kHz Opus Streaming",
    subtitle: "24/7 Discord voice playback, world radio stations, Spotify integration, and Audia AI AutoPlay.",
    accentA: "#5628d1",
    accentB: "#ab83f4",
    badge: "48kHz Opus",
  },
  {
    file: "tickets.png",
    eyebrow: "SYNCINK TICKET SYSTEM",
    title: "Native Private-Thread Support",
    subtitle: "Clean department routing, live claiming, automated HTML transcripts, and multi-guild role management.",
    accentA: "#643bea",
    accentB: "#60a5fa",
    badge: "Public Bot",
  },
  {
    file: "architecture.png",
    eyebrow: "CLOSED-SOURCE SYSTEM BLUEPRINT",
    title: "How SyncInk Radio Works",
    subtitle: "6-layer architecture breakdown &amp; offline diagrams published to help Discord bot developers.",
    accentA: "#643bea",
    accentB: "#ab83f4",
    badge: "Developer Reference",
  },
];

function wrapTwoLines(text, maxChars = 72) {
  const words = text.split(/\s+/);
  let l1 = "";
  let l2 = "";
  let onFirst = true;
  for (const w of words) {
    if (onFirst && (l1 ? `${l1} ${w}` : w).length <= maxChars) {
      l1 = l1 ? `${l1} ${w}` : w;
    } else {
      onFirst = false;
      l2 = l2 ? `${l2} ${w}` : w;
    }
  }
  return [l1, l2];
}

async function renderCard(card, logoBuffer) {
  const [subL1, subL2] = wrapTwoLines(card.subtitle, 72);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <radialGradient id="blobA" cx="22%" cy="22%" r="55%">
        <stop offset="0%" stop-color="${card.accentA}" stop-opacity="0.52"/>
        <stop offset="100%" stop-color="#060812" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="blobB" cx="84%" cy="76%" r="55%">
        <stop offset="0%" stop-color="${card.accentB}" stop-opacity="0.36"/>
        <stop offset="100%" stop-color="#060812" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="cardGlass" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.09"/>
        <stop offset="50%" stop-color="#12162a" stop-opacity="0.56"/>
        <stop offset="100%" stop-color="#060812" stop-opacity="0.72"/>
      </linearGradient>
      <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#dccaf9" stop-opacity="0.58"/>
        <stop offset="50%" stop-color="#ab83f4" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0.1"/>
      </linearGradient>
    </defs>

    <rect width="1200" height="630" fill="#060812"/>
    <rect width="1200" height="630" fill="url(#blobA)"/>
    <rect width="1200" height="630" fill="url(#blobB)"/>

    <!-- Glass Panel Surface -->
    <rect x="64" y="64" width="1072" height="502" rx="36" fill="url(#cardGlass)" stroke="url(#rim)" stroke-width="2"/>

    <!-- Top Badge -->
    <rect x="116" y="114" width="220" height="36" rx="18" fill="#643bea" fill-opacity="0.28" stroke="#dccaf9" stroke-opacity="0.38" stroke-width="1.2"/>
    <text x="226" y="137" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="700" fill="#eeefff">${card.badge}</text>

    <!-- Eyebrow -->
    <text x="116" y="218" font-family="Consolas, monospace" font-size="16" font-weight="700" letter-spacing="2.5" fill="#ab83f4">${card.eyebrow}</text>

    <!-- Main Headline -->
    <text x="116" y="286" font-family="Segoe UI, Arial, sans-serif" font-size="48" font-weight="800" fill="#f4f6ff">${card.title}</text>

    <!-- Subtitle wrapped cleanly on word boundaries -->
    <text x="116" y="352" font-family="Segoe UI, Arial, sans-serif" font-size="22" fill="#c4cbe4">${subL1}</text>
    ${
      subL2
        ? `<text x="116" y="386" font-family="Segoe UI, Arial, sans-serif" font-size="22" fill="#c4cbe4">${subL2}</text>`
        : ""
    }

    <!-- Footer Anchor -->
    <line x1="116" y1="454" x2="1084" y2="454" stroke="#dccaf9" stroke-opacity="0.16" stroke-width="1"/>
    <text x="200" y="508" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#f4f6ff">SyncInk</text>
    <text x="296" y="508" font-family="Consolas, monospace" font-size="19" fill="#939ec0">.site</text>
    <text x="1084" y="508" text-anchor="end" font-family="Consolas, monospace" font-size="16" fill="#c4cbe4">support@syncink.site</text>
  </svg>`;

  const base = sharp(Buffer.from(svg));
  const outPath = path.join(outDir, card.file);
  await base
    .composite([
      {
        input: logoBuffer,
        top: 472,
        left: 116,
      },
    ])
    .png({ quality: 92 })
    .toFile(outPath);
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const logoRaw = await sharp(path.join(dashboardRoot, "public", "syncink-main-logo.png"))
    .resize(58, 58, { fit: "cover" })
    .composite([
      {
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="58" height="58"><circle cx="29" cy="29" r="29" fill="#fff"/></svg>`
        ),
        blend: "dest-in",
      },
    ])
    .png()
    .toBuffer();

  for (const card of CARDS) {
    await renderCard(card, logoRaw);
    const stat = fs.statSync(path.join(outDir, card.file));
    console.log(`Generated OG 1200x630: ${card.file} (${Math.round(stat.size / 1024)} KB)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
