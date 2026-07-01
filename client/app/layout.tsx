import type { Metadata, Viewport } from "next";
import "./globals.css";

// Arabic is the default/primary language (§15.3) — server-rendered dir="rtl" so there is no
// RTL/LTR flash for the default reader. The client-side I18nProvider corrects this after
// mount if the device previously chose English.
export const metadata: Metadata = {
  title: "Thuraya · الثريا",
  description: "Thuraya (الثريا) — hands-free multimodal personal assistant",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#05070d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
