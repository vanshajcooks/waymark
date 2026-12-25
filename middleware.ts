import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { defaultRequestLimiter } from "./lib/rate-limit";

export function middleware(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown-ip";

  const result = defaultRequestLimiter.check(ip);

  if (!result.allowed) {
    return new NextResponse(
      JSON.stringify({
        error: "Too many requests. Please slow down.",
      }),
      {
        status: 429,
        headers: {
          "content-type": "application/json",
          "retry-after": String(
            Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000))
          ),
        },
      }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/auth/:path*", "/login", "/register", "/roadmaps/:path*"],
};
