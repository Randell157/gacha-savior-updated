import { NextResponse, type NextRequest } from "next/server";

// Signed-in visitors opening the home page go straight to their dashboard,
// decided on the server from the hint cookie (src/lib/signedInCookie.ts),
// so the home page never shows for a moment first. The cookie name is
// repeated in the matcher because it must be a constant.
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname !== "/") return NextResponse.next();
  return NextResponse.redirect(new URL("/dashboard", request.url));
}

export const config = {
  matcher: [
    {
      source: "/",
      has: [{ type: "cookie", key: "gs_signed_in", value: "1" }],
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
