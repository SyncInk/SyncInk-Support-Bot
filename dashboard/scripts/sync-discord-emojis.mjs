import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const dashboardRoot = path.resolve(import.meta.dirname, "..");
const srcDir = path.join(dashboardRoot, "src");
const emojiOutDir = path.join(dashboardRoot, "public", "emojis");

function walkFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else if (/\.(ts|tsx)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

function collectEmojiRefs() {
  const map = new Map(); // id -> { id, ext, label }
  const files = walkFiles(srcDir);

  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");

    // Match explicit Discord CDN URLs
    const urlRegex = /cdn\.discordapp\.com\/emojis\/([0-9]{15,22})\.(png|gif|webp)/g;
    let m;
    while ((m = urlRegex.exec(text)) !== null) {
      const [, id, ext] = m;
      if (!map.has(id) || ext === "gif") {
        map.set(id, { id, ext: ext === "gif" ? "gif" : "png", label: id });
      }
    }

    // Match <a?:name:id> tokens
    const tagRegex = /<(a)?:([a-zA-Z0-9_~-]+):([0-9]{15,22})>/g;
    while ((m = tagRegex.exec(text)) !== null) {
      const [, anim, name, id] = m;
      const ext = anim === "a" ? "gif" : "png";
      map.set(id, { id, ext, label: name });
    }

    // Match `{ name: "...", id: "..." }` emoji arrays used in genres/categories
    const objRegex = /name:\s*"([^"]+)"[^}]*id:\s*"([0-9]{15,22})"/g;
    while ((m = objRegex.exec(text)) !== null) {
      const [, name, id] = m;
      if (!map.has(id)) {
        map.set(id, { id, ext: "png", label: name });
      }
    }
  }

  return Array.from(map.values());
}

async function generateFallbackPng(outPath, label) {
  const initial = (label.replace(/[^a-zA-Z0-9]/g, "")[0] || "S").toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ab83f4"/>
        <stop offset="100%" stop-color="#643bea"/>
      </linearGradient>
    </defs>
    <rect x="4" y="4" width="56" height="56" rx="16" fill="#0b0f1e" stroke="#dccaf9" stroke-opacity="0.4" stroke-width="2"/>
    <circle cx="32" cy="32" r="20" fill="url(#g)" fill-opacity="0.28"/>
    <text x="32" y="39" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#f4f6ff">${initial}</text>
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(outPath);
}

async function main() {
  fs.mkdirSync(emojiOutDir, { recursive: true });
  const refs = collectEmojiRefs();

  let downloaded = 0;
  let fallbacks = 0;
  const manifest = {};

  for (const ref of refs) {
    const filename = `${ref.id}.${ref.ext}`;
    const outPath = path.join(emojiOutDir, filename);
    const localUrl = `/emojis/${filename}`;
    manifest[ref.id] = {
      id: ref.id,
      ext: ref.ext,
      label: ref.label,
      localUrl,
    };

    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 100) {
      downloaded++;
      continue;
    }

    const remoteUrl = `https://cdn.discordapp.com/emojis/${ref.id}.${ref.ext}?size=64`;
    try {
      const res = await fetch(remoteUrl, { signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 80) {
          fs.writeFileSync(outPath, buf);
          downloaded++;
          continue;
        }
      }
    } catch {
      // Fallback handled below
    }

    // Fallback PNG if CDN unreachable or deleted emoji
    const fallbackFile = `${ref.id}.png`;
    await generateFallbackPng(path.join(emojiOutDir, fallbackFile), ref.label);
    manifest[ref.id].ext = "png";
    manifest[ref.id].localUrl = `/emojis/${fallbackFile}`;
    fallbacks++;
  }

  console.log(
    JSON.stringify({ total: refs.length, downloaded, fallbacks, outDir: emojiOutDir }, null, 2)
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
