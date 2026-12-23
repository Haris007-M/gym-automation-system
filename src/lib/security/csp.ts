import { getSiteUrl, getSupabaseEnv } from "@/lib/env";

/**
 * Content-Security-Policy with a per-request nonce.
 * Scripts may only run when they carry the nonce (blocks injected <script>), nothing can frame the
 * site, forms can only post to ourselves, and the browser may only talk to us and Supabase.
 */
export function buildCsp(nonce: string) {
  const isDev = process.env.NODE_ENV === "development";
  const supabase = getSupabaseEnv();
  const supabaseOrigin = supabase ? new URL(supabase.url).origin : "";
  const supabaseWs = supabaseOrigin.replace(/^http/, "ws");
  const forceHttps = !isDev && getSiteUrl().startsWith("https://");

  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // Inline style attributes (used by next/image and charts) cannot carry a nonce.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${supabaseOrigin}`.trim(),
    "font-src 'self'",
    `connect-src 'self' ${supabaseOrigin} ${supabaseWs}${isDev ? " ws://localhost:* http://localhost:*" : ""}`.replace(/\s+/g, " ").trim(),
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(forceHttps ? ["upgrade-insecure-requests"] : []),
  ];
  return directives.join("; ");
}
