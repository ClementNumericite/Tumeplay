import { type NextRequest, NextResponse } from "next/server";

/** Same name as VIA_COOKIE in src/server/session.ts (checked by tests/integration/proxy.test.ts). */
const VIA_COOKIE = "tmp_via";
const ONBOARDING_COOKIE = "tmp_onboarding";

const VIA_CODE = /^[A-Z0-9]{3,12}$/;
const VIA_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
const ONBOARDING_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

/**
 * Captures a relay code (`?via=CODE`, QR codes of peers and partners) into `tmp_via` and removes it
 * from the address, and sends a first visit of the home page to the onboarding slides.
 */
export function proxy(request: NextRequest): NextResponse {
  if (request.method !== "GET" && request.method !== "HEAD") return NextResponse.next();
  const { nextUrl, cookies } = request;
  const via = nextUrl.searchParams.get("via");
  const seenOnboarding = cookies.has(ONBOARDING_COOKIE);
  const firstHomeVisit = nextUrl.pathname === "/" && !seenOnboarding;

  if (via === null && !firstHomeVisit) {
    const response = NextResponse.next();
    // Set when the slides are served, not on the redirect: Chromium replays a request whose response
    // asks for critical client hints (withPayload's Critical-CH), keeping that response's cookies.
    if (nextUrl.pathname === "/bienvenue" && !seenOnboarding) {
      response.cookies.set(ONBOARDING_COOKIE, "1", cookieOptions(ONBOARDING_MAX_AGE_SECONDS));
    }
    return response;
  }

  const target = nextUrl.clone();
  target.searchParams.delete("via");
  if (firstHomeVisit) target.pathname = "/bienvenue";
  const response = NextResponse.redirect(target, 302);
  const code = via?.trim().toUpperCase() ?? "";
  if (VIA_CODE.test(code)) {
    response.cookies.set(VIA_COOKIE, code, cookieOptions(VIA_MAX_AGE_SECONDS));
  }
  return response;
}

export const config = {
  matcher: ["/((?!api|admin|_next|.*\\.[a-zA-Z0-9]+$).*)"],
};
