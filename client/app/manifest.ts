import type { MetadataRoute } from "next";

// Installable PWA manifest (§17.1 P4). Icon/theme is deliberately plain — the night-sky
// visual identity is Phase 5.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Thuraya · الثريا",
    short_name: "Thuraya",
    description: "Hands-free multimodal personal assistant",
    start_url: "/",
    display: "standalone",
    background_color: "#05070d",
    theme_color: "#05070d",
    lang: "ar",
    dir: "rtl",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
