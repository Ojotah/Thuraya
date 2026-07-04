import type { MetadataRoute } from "next";

// Installable PWA manifest (§17.1 P4) — night-sky identity (§17 P5). Fullscreen/standalone
// front door (§10.2): launches in its own window with no browser chrome.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Thuraya · الثريّا",
    short_name: "Thuraya",
    description: "Hands-free multimodal personal assistant — a night sky you navigate",
    start_url: "/",
    display: "fullscreen",
    display_override: ["fullscreen", "standalone"],
    orientation: "any",
    background_color: "#020B22",
    theme_color: "#020B22",
    lang: "ar",
    dir: "rtl",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
