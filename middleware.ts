import { NextRequest, NextResponse } from "next/server";

const PROTECTED_PREFIXES = ["/dashboard", "/chat", "/saved", "/onboarding", "/profile", "/jobs", "/settings"];
const AUTH_PREFIXES = ["/signin", "/signup", "/handler/sign-in", "/handler/sign-up"];

function hasStackSession(req: NextRequest): boolean {
  for (const c of req.cookies.getAll()) {
    if (c.name.startsWith("stack-") && c.value) return true;
  }
  return false;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const signedIn = hasStackSession(req);

  if (PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    if (!signedIn) {
      const url = req.nextUrl.clone();
      url.pathname = "/handler/sign-in";
      url.searchParams.set("after_auth_return_to", pathname);
      return NextResponse.redirect(url);
    }
  }

  if (AUTH_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    if (signedIn) {
      const url = req.nextUrl.clone();
      url.pathname = "/dashboard";
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/chat/:path*",
    "/saved/:path*",
    "/onboarding/:path*",
    "/profile/:path*",
    "/jobs/:path*",
    "/settings/:path*",
    "/signin",
    "/signup",
  ],
};
