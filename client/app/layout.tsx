import type { Metadata, Viewport } from "next";
import "./globals.css";

// Arabic is the default/primary language (§15.3) — server-rendered dir="rtl" so there is no
// RTL/LTR flash for the default reader. The client-side I18nProvider corrects this after
// mount if the device previously chose English. Fonts are vendored offline in /public/fonts
// (P5 offline constraint) and linked below — no CDN.
export const metadata: Metadata = {
  title: "Thuraya · الثريّا",
  description: "Thuraya (الثريّا) — hands-free multimodal personal assistant, a night sky you navigate",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#020B22",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" data-fidelity="high">
      <head>
        {/* Vendored webfonts (offline). @font-face rules only. */}
        <link rel="stylesheet" href="/fonts/fonts.css" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
      </head>
      <body>{children}</body>
    </html>
  );
}
