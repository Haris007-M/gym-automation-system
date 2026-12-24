import { ViewTransition } from "react";

/**
 * Smooth page changes inside a dashboard: the old page fades out, the new one (or the real content replacing the
 * loading skeleton) fades and rises in. Uses React's <ViewTransition> + the browser View Transitions API, so it
 * costs no JavaScript animation library, and browsers without support simply switch instantly.
 * The sidebar, top bar and bottom bar are outside this wrapper and stay perfectly still.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  return <ViewTransition default="page-fade">{children}</ViewTransition>;
}
