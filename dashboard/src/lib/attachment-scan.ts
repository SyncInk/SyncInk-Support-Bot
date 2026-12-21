// Attachment scanning for Support Desk uploads from non-staff users.
//
// HONEST LIMITS: there is no NSFW classification model in this stack and
// no external API key, so this is a layered heuristic, not a guarantee:
//  1. Filename heuristics — explicit names are blocked outright.
//  2. Skin-tone ratio on decoded JPEG/PNG pixels — images dominated by
//     skin tones are HELD for staff review (blurred/masked in web chat
//     until staff approve), never silently deleted, because legitimate
//     photos (a face, a hand holding a phone) can score high too.
//  3. Image formats we cannot decode here (GIF/WebP) from non-staff are
//     held for staff review instead of being waved through.
// A determined user can still evade heuristics; the strike + ban system
// is the enforcement backstop. Staff uploads are exempt (caller decides).

import { PNG } from "pngjs";
// jpeg-js ships no types.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const jpeg = require("jpeg-js");

export type AttachmentVerdict = "APPROVED" | "HELD" | "BLOCKED";

export interface AttachmentScanResult {
  verdict: AttachmentVerdict;
  reason?: string;
  skinRatio?: number;
}

// Hold threshold: fraction of sampled pixels classified as skin tone.
// Screenshots of Discord/bot UI score near 0; explicit photos are
// typically well above 0.35. 0.30 errs toward holding for review.
export const SKIN_HOLD_THRESHOLD = 0.3;

const EXPLICIT_FILENAME =
  /(porn|xxx|nsfw|nude|naked|sex|hentai|onlyfans|erotic|adult|boobs|pussy|dick|cock|fuck)/i;

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp"]);

export function isImageExtension(ext: string): boolean {
  return IMAGE_EXTENSIONS.has(ext.toLowerCase());
}

function isSkinTone(r: number, g: number, b: number): boolean {
  // Classic RGB skin rule (Kovac et al.) + YCbCr chroma bounds. Works
  // across a range of skin tones; not perfect, hence hold-not-delete.
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const rgbRule =
    r > 95 && g > 40 && b > 20 && max - min > 15 && Math.abs(r - g) > 15 && r > g && r > b;
  if (!rgbRule) return false;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173;
}

function skinRatioFromRgba(data: Uint8Array | Buffer, width: number, height: number): number {
  const total = width * height;
  if (!total) return 0;
  // Sample at most ~40k pixels for speed on large images.
  const step = Math.max(1, Math.floor(total / 40000));
  let sampled = 0;
  let skin = 0;
  for (let i = 0; i < total; i += step) {
    const o = i * 4;
    sampled++;
    if (isSkinTone(data[o], data[o + 1], data[o + 2])) skin++;
  }
  return sampled ? skin / sampled : 0;
}

export function scanAttachment(input: {
  fileName: string;
  ext: string;
  data: Buffer;
}): AttachmentScanResult {
  const ext = input.ext.toLowerCase();

  if (EXPLICIT_FILENAME.test(input.fileName || "")) {
    return {
      verdict: "BLOCKED",
      reason: "The file name indicates explicit content, which is not allowed in support chat.",
    };
  }

  if (!isImageExtension(ext)) {
    // Documents/logs/archives cannot be image-scanned; type whitelist in
    // the upload route already restricts what these can be.
    return { verdict: "APPROVED" };
  }

  try {
    if (ext === ".png") {
      const png = PNG.sync.read(input.data);
      const ratio = skinRatioFromRgba(png.data, png.width, png.height);
      if (ratio >= SKIN_HOLD_THRESHOLD) {
        return {
          verdict: "HELD",
          skinRatio: ratio,
          reason: "Image held for staff review by the explicit-content filter.",
        };
      }
      return { verdict: "APPROVED", skinRatio: ratio };
    }
    if (ext === ".jpg" || ext === ".jpeg") {
      const img = jpeg.decode(input.data, { useTArray: true, maxMemoryUsageInMB: 256 });
      if (!img || !img.width || !img.height) throw new Error("decode failed");
      const ratio = skinRatioFromRgba(img.data, img.width, img.height);
      if (ratio >= SKIN_HOLD_THRESHOLD) {
        return {
          verdict: "HELD",
          skinRatio: ratio,
          reason: "Image held for staff review by the explicit-content filter.",
        };
      }
      return { verdict: "APPROVED", skinRatio: ratio };
    }
  } catch {
    return {
      verdict: "HELD",
      reason: "Image could not be scanned and is held for staff review.",
    };
  }

  // GIF / WebP: no decoder in this stack — hold for staff review rather
  // than letting unscanned images straight through.
  return {
    verdict: "HELD",
    reason: "This image format is held for staff review before it is shown.",
  };
}
