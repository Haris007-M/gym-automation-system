import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/env";
import { isGuestOnlyPath, isProtectedPath } from "@/lib/auth/roles";
import { buildCsp } from "@/lib/security/csp";

/**
 * Runs before every page request:
 *  1. adds a per-request CSP nonce,
 *  2. keeps the Supabase session fresh (refreshes expiring tokens into cookies),
 *  3. does a QUICK login check: guests are sent to /login, logged-in users skip /login.
 * The real, role-aware permission check happens on the server in each layout/page
 * (src/lib/auth/session.ts) — this file is only the first, optimistic gate.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const next = () => {
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set("Content-Security-Policy", csp);
    return res;
  };
  let response = next();

  const needsSession = isProtectedPath(pathname) || isGuestOnlyPath(pathname) || pathname.startsWith("/auth/");
  const env = getSupabaseEnv();
  if (!needsSession) return response;

  let userId: string | null = null;
  if (env) {
    const supabase = createServerClient(env.url, env.key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          requestHeaders.set("cookie", request.cookies.toString());
          response = next();
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    // Verifies the token signature; refreshes the session when it is about to expire.
    const { data } = await supabase.auth.getClaims();
    userId = data?.claims?.sub ?? null;
  }

  const redirectTo = (path: string, search = "") => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = search;
    const res = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    res.headers.set("Content-Security-Policy", csp);
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  };

  if (!userId && isProtectedPath(pathname)) {
    const nextParam = pathname !== "/dashboard" ? `?next=${encodeURIComponent(pathname)}` : "";
    return redirectTo("/login", nextParam);
  }
  if (userId && isGuestOnlyPath(pathname)) return redirectTo("/dashboard");

  // never let a browser or CDN cache pages that depend on the session
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    {
      // skip static files and image optimisation; prefetches do not need a CSP of their own
      source: "/((?!_next/static|_next/image|favicon.ico|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
