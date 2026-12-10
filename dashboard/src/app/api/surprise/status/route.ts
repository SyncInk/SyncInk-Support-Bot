import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import {
  ALLOWED_LOCAL_CITIES,
  ANALYZER_COOKIE_NAME,
  GUWAHATI_CENTER,
  NO_STORE_HEADERS,
  SURPRISE_TARGET_ISO,
  SURPRISE_TARGET_MS,
  isWithinGuwahatiCoords,
  verifyAnalyzerCookieToken,
} from "@/lib/surpriseAccess";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface ResolvedEdgeGeo {
  ok: boolean;
  countryCode: string | null;
  region: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  ipMasked: string | null;
  source: string;
}

function safeDecode(val: string | null): string | null {
  if (!val) return null;
  try {
    return decodeURIComponent(val).trim() || null;
  } catch {
    return val.trim() || null;
  }
}

function toNum(val: string | number | null | undefined): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim() !== "") {
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function isPrivateOrLoopbackIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, "").trim();
  return (
    !clean ||
    clean === "::1" ||
    clean === "127.0.0.1" ||
    clean.startsWith("10.") ||
    clean.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(clean) ||
    clean.startsWith("fc") ||
    clean.startsWith("fd") ||
    clean.startsWith("fe80:")
  );
}

function extractClientIp(h: Headers): string | null {
  const cfIp = h.get("cf-connecting-ip");
  if (cfIp && !isPrivateOrLoopbackIp(cfIp)) return cfIp.trim();

  const xff = h.get("x-forwarded-for");
  if (xff) {
    for (const part of xff.split(",")) {
      const candidate = part.trim();
      if (candidate && !isPrivateOrLoopbackIp(candidate)) return candidate;
    }
  }

  const xReal = h.get("x-real-ip");
  if (xReal && !isPrivateOrLoopbackIp(xReal)) return xReal.trim();

  return null;
}

function maskIp(ip: string | null): string | null {
  if (!ip) return null;
  if (ip.includes(".")) {
    const parts = ip.split(".");
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.x.x`;
  }
  if (ip.includes(":")) {
    return `${ip.split(":").slice(0, 3).join(":")}:*`;
  }
  return null;
}

async function fetchServerGeoIp(clientIp: string | null): Promise<{
  ok: boolean;
  countryCode: string | null;
  region: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  source: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3800);
  try {
    const url = clientIp
      ? `https://get.geojs.io/v1/ip/geo/${encodeURIComponent(clientIp)}.json`
      : "https://get.geojs.io/v1/ip/geo.json";
    const res = await fetch(url, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (res.ok) {
      const data = (await res.json()) as {
        country_code?: string;
        region?: string;
        city?: string;
        latitude?: string | number;
        longitude?: string | number;
      };
      if (data?.country_code) {
        return {
          ok: true,
          countryCode: data.country_code.toUpperCase(),
          region: data.region ?? null,
          city: data.city ?? null,
          latitude: toNum(data.latitude),
          longitude: toNum(data.longitude),
          source: "server-geojs",
        };
      }
    }
  } catch {
    // Fallback below
  } finally {
    clearTimeout(timer);
  }

  if (clientIp) {
    const controller2 = new AbortController();
    const timer2 = setTimeout(() => controller2.abort(), 3800);
    try {
      const res = await fetch(`https://ipwho.is/${encodeURIComponent(clientIp)}`, {
        cache: "no-store",
        signal: controller2.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as {
          success?: boolean;
          country_code?: string;
          region?: string;
          city?: string;
          latitude?: number;
          longitude?: number;
        };
        if (data?.success && data.country_code) {
          return {
            ok: true,
            countryCode: data.country_code.toUpperCase(),
            region: data.region ?? null,
            city: data.city ?? null,
            latitude: toNum(data.latitude),
            longitude: toNum(data.longitude),
            source: "server-ipwho",
          };
        }
      }
    } catch {
      // Fall through
    } finally {
      clearTimeout(timer2);
    }
  }

  return {
    ok: false,
    countryCode: null,
    region: null,
    city: null,
    latitude: null,
    longitude: null,
    source: "none",
  };
}

async function resolveVisitorGeo(): Promise<ResolvedEdgeGeo> {
  const h = await headers();
  const clientIp = extractClientIp(h);

  const behindCloudflare = Boolean(
    h.get("cf-connecting-ip") || h.get("cf-ipcountry") || h.get("cf-ray")
  );

  const edgeCountry = (
    h.get("cf-ipcountry") ||
    h.get("x-vercel-ip-country") ||
    ""
  )
    .trim()
    .toUpperCase();

  // Behind Cloudflare proxy, Vercel's x-vercel-ip-city / x-vercel-ip-latitude reflect Cloudflare's
  // edge PoP server (e.g. Singapore/Marseille), NOT the end user. Only read cf-* city headers here
  // and resolve the real cf-connecting-ip via uncached server GeoIP when cf-ipcity is absent.
  const edgeCity = behindCloudflare
    ? safeDecode(h.get("cf-ipcity"))
    : safeDecode(h.get("x-vercel-ip-city"));
  const edgeRegion = behindCloudflare
    ? safeDecode(h.get("cf-region")) || safeDecode(h.get("cf-region-code"))
    : safeDecode(h.get("x-vercel-ip-country-region"));
  const edgeLat = behindCloudflare
    ? toNum(h.get("cf-iplatitude"))
    : toNum(h.get("x-vercel-ip-latitude"));
  const edgeLng = behindCloudflare
    ? toNum(h.get("cf-iplongitude"))
    : toNum(h.get("x-vercel-ip-longitude"));

  // If edge headers for the real client IP already give country + (city or coords), use them directly
  if (edgeCountry && edgeCountry !== "XX" && edgeCountry !== "T1") {
    if (edgeCity || (edgeLat !== null && edgeLng !== null)) {
      return {
        ok: true,
        countryCode: edgeCountry,
        region: edgeRegion,
        city: edgeCity,
        latitude: edgeLat,
        longitude: edgeLng,
        ipMasked: maskIp(clientIp),
        source: behindCloudflare ? "cloudflare-edge" : "vercel-edge",
      };
    }
  }

  // Query server-side GeoIP uncached when edge headers lack city/coords (or on local dev)
  const fallback = await fetchServerGeoIp(clientIp);
  if (fallback.ok) {
    return {
      ok: true,
      countryCode:
        edgeCountry && edgeCountry !== "XX" && edgeCountry !== "T1"
          ? edgeCountry
          : fallback.countryCode,
      region: edgeRegion || fallback.region,
      city: edgeCity || fallback.city,
      latitude: edgeLat ?? fallback.latitude,
      longitude: edgeLng ?? fallback.longitude,
      ipMasked: maskIp(clientIp),
      source: fallback.source,
    };
  }

  if (edgeCountry && edgeCountry !== "XX" && edgeCountry !== "T1") {
    return {
      ok: true,
      countryCode: edgeCountry,
      region: edgeRegion,
      city: edgeCity,
      latitude: edgeLat,
      longitude: edgeLng,
      ipMasked: maskIp(clientIp),
      source: "edge-country-only",
    };
  }

  return {
    ok: false,
    countryCode: null,
    region: null,
    city: null,
    latitude: null,
    longitude: null,
    ipMasked: maskIp(clientIp),
    source: "unavailable",
  };
}

function evaluateIpGuwahatiAccess(geo: ResolvedEdgeGeo): {
  allowed: boolean;
  reason:
    | "allowed-guwahati-ip"
    | "outside-country"
    | "outside-guwahati"
    | "geo-unavailable";
  canVerifyDeviceLocation: boolean;
  distanceKm: number | null;
} {
  if (!geo.ok || !geo.countryCode) {
    return {
      allowed: false,
      reason: "geo-unavailable",
      canVerifyDeviceLocation: true,
      distanceKm: null,
    };
  }

  if (geo.countryCode !== "IN") {
    return {
      allowed: false,
      reason: "outside-country",
      canVerifyDeviceLocation: false,
      distanceKm: null,
    };
  }

  const cityNorm = (geo.city || "").toLowerCase().trim();
  const regionNorm = (geo.region || "").toLowerCase().trim();

  // Reject if region explicitly names a non-Assam state (e.g. Meghalaya/Shillong, Delhi, Maharashtra, West Bengal)
  const explicitlyNonAssam =
    Boolean(regionNorm) &&
    regionNorm !== "assam" &&
    regionNorm !== "as";

  const coordCheck =
    geo.latitude !== null && geo.longitude !== null
      ? isWithinGuwahatiCoords(
          geo.latitude,
          geo.longitude,
          // Slight tolerance (42km) for ISP cell-tower IP centroids strictly inside Assam
          42
        )
      : null;

  const isGuwahatiCity = cityNorm ? ALLOWED_LOCAL_CITIES.has(cityNorm) : false;

  if (!explicitlyNonAssam && isGuwahatiCity) {
    // Confirm coordinates aren't wildly elsewhere if coordinates were returned
    if (!coordCheck || coordCheck.distanceKm <= 50) {
      return {
        allowed: true,
        reason: "allowed-guwahati-ip",
        canVerifyDeviceLocation: false,
        distanceKm: coordCheck ? Math.round(coordCheck.distanceKm) : null,
      };
    }
  }

  if (!explicitlyNonAssam && !cityNorm && coordCheck?.inside) {
    return {
      allowed: true,
      reason: "allowed-guwahati-ip",
      canVerifyDeviceLocation: false,
      distanceKm: Math.round(coordCheck.distanceKm),
    };
  }

  // Inside India (e.g. Delhi, Mumbai, Jorhat, or Jio Kolkata routing) -> Fail closed by IP, allow device GPS verification ONLY for IN visitors
  return {
    allowed: false,
    reason: "outside-guwahati",
    canVerifyDeviceLocation: true,
    distanceKm: coordCheck ? Math.round(coordCheck.distanceKm) : null,
  };
}

function buildPayload(params: {
  geo: ResolvedEdgeGeo;
  allowed: boolean;
  reason: string;
  canVerifyDeviceLocation: boolean;
  distanceKm: number | null;
  method: "ip" | "device-geolocation";
  analyzerAuthorized: boolean;
}) {
  const serverNowMs = Date.now();
  return {
    allowed: params.allowed,
    reason: params.reason,
    method: params.method,
    canVerifyDeviceLocation: params.canVerifyDeviceLocation,
    distanceKm: params.distanceKm,
    geofence: {
      city: "Guwahati",
      state: "Assam",
      country: "IN",
      radiusKm: GUWAHATI_CENTER.radiusKm,
    },
    geo: {
      countryCode: params.geo.countryCode,
      region: params.geo.region,
      city: params.geo.city,
      ipMasked: params.geo.ipMasked,
      source: params.geo.source,
    },
    time: {
      serverNowMs,
      targetMs: SURPRISE_TARGET_MS,
      targetIso: SURPRISE_TARGET_ISO,
      unlocked: serverNowMs >= SURPRISE_TARGET_MS,
    },
    analyzerAuthorized: params.analyzerAuthorized,
  };
}

export async function GET() {
  const cookieStore = await cookies();
  const analyzerAuthorized = verifyAnalyzerCookieToken(
    cookieStore.get(ANALYZER_COOKIE_NAME)?.value
  );
  const geo = await resolveVisitorGeo();
  const verdict = evaluateIpGuwahatiAccess(geo);

  return NextResponse.json(
    buildPayload({
      geo,
      allowed: verdict.allowed,
      reason: verdict.reason,
      canVerifyDeviceLocation: verdict.canVerifyDeviceLocation,
      distanceKm: verdict.distanceKm,
      method: "ip",
      analyzerAuthorized,
    }),
    { headers: NO_STORE_HEADERS }
  );
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const analyzerAuthorized = verifyAnalyzerCookieToken(
    cookieStore.get(ANALYZER_COOKIE_NAME)?.value
  );
  const geo = await resolveVisitorGeo();
  const ipVerdict = evaluateIpGuwahatiAccess(geo);

  // Never allow foreign VPN IPs to pass via device coordinates
  if (geo.ok && geo.countryCode && geo.countryCode !== "IN") {
    return NextResponse.json(
      buildPayload({
        geo,
        allowed: false,
        reason: "outside-country",
        canVerifyDeviceLocation: false,
        distanceKm: null,
        method: "ip",
        analyzerAuthorized,
      }),
      { headers: NO_STORE_HEADERS }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    latitude?: unknown;
    longitude?: unknown;
  };
  const lat = toNum(body?.latitude as number | string | undefined);
  const lng = toNum(body?.longitude as number | string | undefined);

  if (
    lat === null ||
    lng === null ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return NextResponse.json(
      buildPayload({
        geo,
        allowed: ipVerdict.allowed,
        reason: ipVerdict.reason,
        canVerifyDeviceLocation: ipVerdict.canVerifyDeviceLocation,
        distanceKm: ipVerdict.distanceKm,
        method: "ip",
        analyzerAuthorized,
      }),
      { headers: NO_STORE_HEADERS }
    );
  }

  const check = isWithinGuwahatiCoords(lat, lng, GUWAHATI_CENTER.radiusKm);
  return NextResponse.json(
    buildPayload({
      geo,
      allowed: check.inside,
      reason: check.inside ? "allowed-guwahati-device" : "outside-guwahati",
      canVerifyDeviceLocation: true,
      distanceKm: Math.round(check.distanceKm),
      method: "device-geolocation",
      analyzerAuthorized,
    }),
    { headers: NO_STORE_HEADERS }
  );
}
