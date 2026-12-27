import crypto from "node:crypto";
import { verifySignedToken } from "./security";

export const SURPRISE_TARGET_ISO = "2027-02-23T00:00:00+05:30";
export const SURPRISE_TARGET_MS = Date.parse(SURPRISE_TARGET_ISO);

export const GUWAHATI_CENTER = {
  lat: 26.1445,
  lng: 91.7362,
  radiusKm: 35,
  // Tighter bounding envelope for Greater Guwahati (excludes Shillong, Nalbari, Tezpur, Jorhat)
  minLat: 25.92,
  maxLat: 26.36,
  minLng: 91.45,
  maxLng: 92.04,
} as const;

export const ALLOWED_LOCAL_CITIES = new Set([
  "guwahati",
  "gauhati",
  "dispur",
  "north guwahati",
  "amingaon",
  "azara",
  "beltola",
  "khanapara",
  "sonapur",
  "mirza",
]);

export const ANALYZER_COOKIE_NAME = "syncink_surprise_analyzer";
// Set when the owner exits analyzer mode, so an owner session does not
// immediately re-enter it on the next status check.
export const ANALYZER_OPTOUT_COOKIE_NAME = "syncink_surprise_analyzer_optout";

export const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
  "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store",
  "Surrogate-Control": "no-store",
  Pragma: "no-cache",
  Expires: "0",
  Vary: "CF-Connecting-IP, CF-IPCountry, CF-IPCity, X-Forwarded-For, X-Vercel-IP-Country, X-Vercel-IP-City, Cookie",
};

export function getAnalyzerKey(): string | null {
  // No hardcoded fallback: this repo is public, so a key in source is a
  // published key. Analyzer access stays disabled until the owner sets
  // SURPRISE_ANALYZER_KEY in the deployment environment.
  const key = process.env.SURPRISE_ANALYZER_KEY?.trim();
  return key ? key : null;
}

function getSigningSecret(): string | null {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.ADMIN_JWT_SECRET) return process.env.ADMIN_JWT_SECRET;
  const adminKey = process.env.ADMIN_ACCESS_KEY;
  if (adminKey && adminKey !== "syncink_admin_default_pass") return adminKey;
  const analyzerKey = getAnalyzerKey();
  return analyzerKey ? `${analyzerKey}-surprise-hmac-key` : null;
}

export function createAnalyzerCookieToken(): string | null {
  const secret = getSigningSecret();
  if (!secret) return null;
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12h session
  const payload = Buffer.from(JSON.stringify({ role: "analyzer", exp })).toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyAnalyzerCookieToken(token?: string | null): boolean {
  if (!token || typeof token !== "string") return false;
  const secret = getSigningSecret();
  if (!secret) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  if (sig.length !== expected.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return parsed?.role === "analyzer" && typeof parsed?.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function timingSafeKeyMatch(input: string): boolean {
  const candidate = getAnalyzerKey();
  if (!candidate) return false;
  const a = Buffer.from(input);
  const b = Buffer.from(candidate);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// The site owner should not need a separate analyzer key at all: a valid
// owner session on syncink.site (Discord owner login or admin passkey
// session) is stronger proof than a shared key. Session tokens are only
// trusted when a real signing secret is configured — security.ts falls
// back to a public salt otherwise, and a token signed with that must
// never unlock anything.
function hasRealSigningSecret(): boolean {
  if (process.env.SESSION_SECRET) return true;
  const adminKey = process.env.ADMIN_ACCESS_KEY;
  return Boolean(adminKey && adminKey !== "syncink_admin_default_pass");
}

interface CookieReader {
  get(name: string): { value: string } | undefined;
}

export function hasOwnerSession(cookieStore: CookieReader): boolean {
  if (!hasRealSigningSecret()) return false;

  const discordToken = cookieStore.get("syncink_discord_session")?.value;
  if (discordToken) {
    const user = verifySignedToken<{
      id?: string;
      isOwner?: boolean;
    }>(discordToken);
    if (user) {
      const authorizedIds = process.env.AUTHORIZED_DISCORD_IDS
        ? process.env.AUTHORIZED_DISCORD_IDS.split(",").map((s) => s.trim())
        : [];
      if (
        user.isOwner ||
        user.id === "930306512864280607" ||
        (user.id && authorizedIds.includes(user.id))
      ) {
        return true;
      }
    }
  }

  const adminToken = cookieStore.get("syncink_admin_session")?.value;
  if (adminToken) {
    const payload = verifySignedToken<{ role?: string; type?: string }>(
      adminToken
    );
    if (payload && payload.role === "admin" && payload.type === "admin_passkey") {
      return true;
    }
  }

  return false;
}

export function isAnalyzerAuthorized(cookieStore: CookieReader): boolean {
  if (verifyAnalyzerCookieToken(cookieStore.get(ANALYZER_COOKIE_NAME)?.value)) {
    return true;
  }
  if (cookieStore.get(ANALYZER_OPTOUT_COOKIE_NAME)?.value) return false;
  return hasOwnerSession(cookieStore);
}

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function isWithinGuwahatiCoords(
  lat: number,
  lng: number,
  radiusKm: number = GUWAHATI_CENTER.radiusKm
): { inside: boolean; distanceKm: number } {
  const distanceKm = haversineKm(
    lat,
    lng,
    GUWAHATI_CENTER.lat,
    GUWAHATI_CENTER.lng
  );
  const inBox =
    lat >= GUWAHATI_CENTER.minLat &&
    lat <= GUWAHATI_CENTER.maxLat &&
    lng >= GUWAHATI_CENTER.minLng &&
    lng <= GUWAHATI_CENTER.maxLng;
  return {
    inside: inBox && distanceKm <= radiusKm,
    distanceKm,
  };
}
