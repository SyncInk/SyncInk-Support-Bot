import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ANALYZER_COOKIE_NAME,
  NO_STORE_HEADERS,
  createAnalyzerCookieToken,
  timingSafeKeyMatch,
  verifyAnalyzerCookieToken,
} from "@/lib/surpriseAccess";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ANALYZER_COOKIE_NAME)?.value;
  return NextResponse.json(
    { analyzerAuthorized: verifyAnalyzerCookieToken(token) },
    { headers: NO_STORE_HEADERS }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { key?: unknown };
    const key = typeof body?.key === "string" ? body.key.trim() : "";

    if (!key || !timingSafeKeyMatch(key)) {
      return NextResponse.json(
        { analyzerAuthorized: false, error: "Invalid analyzer key." },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const token = createAnalyzerCookieToken();
    const res = NextResponse.json(
      { analyzerAuthorized: true },
      { headers: NO_STORE_HEADERS }
    );
    res.cookies.set(ANALYZER_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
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
  res.cookies.delete(ANALYZER_COOKIE_NAME);
  return res;
}
