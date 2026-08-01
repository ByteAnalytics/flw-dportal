import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { EnvironmentHelper } from "./lib/environment-utils";

export function middleware(req: NextRequest) {
  const { nextUrl, cookies } = req;
  const hasSession = Boolean(cookies.get("refresh_token")?.value);

  const isDashboardRoute = nextUrl.pathname.startsWith("/dashboard");
  const isAuthRoute = nextUrl.pathname.startsWith("/auth");
  const isRootRoute = nextUrl.pathname === "/";

  if (nextUrl.pathname === "/favicon.ico") {
    const env = EnvironmentHelper.getCurrent();

    let faviconFile: string;
    switch (env) {
      case "demo":
        faviconFile = "/byteicon.ico";
        break;
      case "production":
      default:
        faviconFile = "/favicon.ico";
        break;
    }

    const publicFaviconUrl = new URL(faviconFile, req.url);
    return NextResponse.rewrite(publicFaviconUrl);
  }

  if (isRootRoute) {
    return NextResponse.redirect(
      new URL(hasSession ? "/dashboard" : "/auth/sign-in", req.url),
    );
  }

  if (isDashboardRoute && !hasSession) {
    const loginUrl = new URL("/auth/sign-in", req.url);
    loginUrl.searchParams.set("from", nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthRoute && hasSession) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/dashboard/:path*", "/auth/:path*", "/favicon.ico"],
};