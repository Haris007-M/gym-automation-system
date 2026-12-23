import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { brand } from "@/config/site-data";
import { getGym } from "@/lib/gym";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const gym = await getGym(); // the name edited under Gym settings
  return {
    title: { default: `${gym.name} — ${brand.tagline}`, template: `%s · ${gym.name}` },
    description: brand.description,
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f0e1" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
};

/** Applies the saved (or system) theme before first paint to avoid a flash. */
const themeScript = `(function(){try{var t=localStorage.getItem("theme");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The proxy creates a fresh nonce per request; our one inline script must carry it (see CSP).
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
