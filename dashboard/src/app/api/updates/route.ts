import { NextResponse } from "next/server";
import { rateLimiter, getClientIp } from "@/lib/rate-limit";
import { query } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { validateCsrfOrigin, sanitizeInputText } from "@/lib/security";
import { getUpdatesFeedData, STATIC_CURATED_RELEASES } from "@/lib/updates-data";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const clientIp = getClientIp(request);
  const rateLimit = rateLimiter.check(`updates_get_${clientIp}`, 60, 60 * 1000);
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429 });
  }

  try {
    const payload = await getUpdatesFeedData();
    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch {
    return NextResponse.json(
      {
        releases: STATIC_CURATED_RELEASES,
        commits: [],
        totalReleases: STATIC_CURATED_RELEASES.length,
        totalCommits: 0,
        fetchedAt: new Date().toISOString(),
        dbFallback: true,
        commitsUnavailable: true,
        error: "Failed to load dynamic updates",
      },
      { status: 200 }
    );
  }
}

export async function POST(request: Request) {
  if (!validateCsrfOrigin(request)) {
    return NextResponse.json({ error: "CSRF validation failed" }, { status: 403 });
  }

  const user = await getCurrentUser();
  const isManagerOrAdmin =
    user?.isOwner ||
    user?.isAdmin ||
    user?.isStaff ||
    user?.roles?.includes("1520854378192572546");

  if (!user || !isManagerOrAdmin) {
    return NextResponse.json({ error: "Unauthorized. Staff or Manager privileges required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const version = sanitizeInputText(body.version || "", 50);
    const title = sanitizeInputText(body.title || "", 255);
    const summary = sanitizeInputText(body.summary || "", 1500);
    const badge = sanitizeInputText(body.badge || "STABLE", 50);
    const releaseDate = body.release_date || new Date().toISOString().split("T")[0];
    const products = Array.isArray(body.products) ? body.products : [];
    const features = Array.isArray(body.features) ? body.features : [];
    const improvements = Array.isArray(body.improvements) ? body.improvements : [];
    const fixes = Array.isArray(body.fixes) ? body.fixes : [];
    const status = body.status === "DRAFT" ? "DRAFT" : "PUBLISHED";

    if (!version || !title || !summary) {
      return NextResponse.json({ error: "Version, title, and summary are required." }, { status: 400 });
    }

    await query(
      `INSERT INTO curated_releases (version, title, release_date, badge, summary, products, features, improvements, fixes, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (version) DO UPDATE SET
         title = EXCLUDED.title,
         release_date = EXCLUDED.release_date,
         badge = EXCLUDED.badge,
         summary = EXCLUDED.summary,
         products = EXCLUDED.products,
         features = EXCLUDED.features,
         improvements = EXCLUDED.improvements,
         fixes = EXCLUDED.fixes,
         status = EXCLUDED.status,
         updated_at = CURRENT_TIMESTAMP`,
      [
        version,
        title,
        releaseDate,
        badge,
        summary,
        JSON.stringify(products),
        JSON.stringify(features),
        JSON.stringify(improvements),
        JSON.stringify(fixes),
        status,
      ]
    );

    return NextResponse.json({ success: true, message: `Release ${version} saved successfully.` });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to create curated release";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
