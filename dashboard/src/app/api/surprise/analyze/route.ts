import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ANALYZER_COOKIE_NAME,
  ANALYZER_OPTOUT_COOKIE_NAME,
  NO_STORE_HEADERS,
  createAnalyzerCookieToken,
  getAnalyzerKey,
  hasOwnerSession,
  isAnalyzerAuthorized,
  timingSafeKeyMatch,
} from "@/lib/surpriseAccess";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// The analyzer cookie is only ever read by /api/surprise/*, so scope it
// there instead of sending it with every request to the whole site.
const ANALYZER_COOKIE_PATH = "/api/surprise";

// Best-effort brute-force brake. In-memory state is per serverless
// instance, so this slows guessing down rather than guaranteeing a cap;
// the real protection is a long, random SURPRISE_ANALYZER_KEY.
const MAX_FAILED_ATTEMPTS = 10;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function clientKey(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function retryAfterSeconds(key: string): number {
  const entry = failedAttempts.get(key);
  if (!entry) return 0;
  if (Date.now() >= entry.resetAt) {
    failedAttempts.delete(key);
    return 0;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS
    ? Math.ceil((entry.resetAt - Date.now()) / 1000)
    : 0;
}

function recordFailure(key: string) {
  const now = Date.now();
  const entry = failedAttempts.get(key);
  if (!entry || now >= entry.resetAt) {
    failedAttempts.set(key, { count: 1, resetAt: now + ATTEMPT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
  // Keep the map from growing without bound on a long-lived instance.
  if (failedAttempts.size > 1000) {
    failedAttempts.forEach((v, k) => {
      if (now >= v.resetAt) failedAttempts.delete(k);
    });
  }
}

export async function GET() {
  const cookieStore = await cookies();
  return NextResponse.json(
    { analyzerAuthorized: isAnalyzerAuthorized(cookieStore) },
    { headers: NO_STORE_HEADERS }
  );
}

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const ownerSession = hasOwnerSession(cookieStore);

    if (!ownerSession && !getAnalyzerKey()) {
      return NextResponse.json(
        {
          analyzerAuthorized: false,
          error: "Analyzer access is not configured.",
        },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    const key = clientKey(request);
    const retryAfter = ownerSession ? 0 : retryAfterSeconds(key);
    if (retryAfter > 0) {
      return NextResponse.json(
        {
          analyzerAuthorized: false,
          error: "Too many attempts. Try again later.",
        },
        {
          status: 429,
          headers: { ...NO_STORE_HEADERS, "Retry-After": String(retryAfter) },
        }
      );
    }

    const body = (await request.json().catch(() => ({}))) as { key?: unknown };
    const submitted = typeof body?.key === "string" ? body.key.trim() : "";

    if (!ownerSession && (!submitted || !timingSafeKeyMatch(submitted))) {
      recordFailure(key);
      return NextResponse.json(
        { analyzerAuthorized: false, error: "Invalid analyzer key." },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    failedAttempts.delete(key);
    const token = createAnalyzerCookieToken();
    if (!token && !ownerSession) {
      return NextResponse.json(
        { analyzerAuthorized: false, error: "Unable to verify key." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }
    const res = NextResponse.json(
      { analyzerAuthorized: true },
      { headers: NO_STORE_HEADERS }
    );
    // Re-entering analyzer mode clears any earlier exit opt-out.
    res.cookies.set(ANALYZER_OPTOUT_COOKIE_NAME, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: ANALYZER_COOKIE_PATH,
      maxAge: 0,
    });
    if (token) res.cookies.set(ANALYZER_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: ANALYZER_COOKIE_PATH,
      maxAge: 60 * 60 * 12,
    });
    // Clear any pre-hardening cookie that was scoped to the whole site.
    // Appended as a raw header: the cookies API keys by name, so a second
    // set() for the same name would replace the token cookie above.
    res.headers.append(
      "Set-Cookie",
      `${ANALYZER_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${
        process.env.NODE_ENV === "production" ? "; Secure" : ""
      }`
    );
    return res;
  } catch {
    return NextResponse.json(
      { analyzerAuthorized: false, error: "Unable to verify key." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json(
    { analyzerAuthorized: false },
    { headers: NO_STORE_HEADERS }
  );
  res.cookies.set(ANALYZER_OPTOUT_COOKIE_NAME, "1", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: ANALYZER_COOKIE_PATH,
    maxAge: 60 * 60,
  });
  res.cookies.set(ANALYZER_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: ANALYZER_COOKIE_PATH,
    maxAge: 0,
  });
  res.headers.append(
    "Set-Cookie",
    `${ANALYZER_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }`
  );
  return res;
}
