import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CORNER Pilates",
    short_name: "CORNER",
    description: "CORNER Pilates ders rezervasyon ve takip",
    start_url: "/",
    display: "standalone",
    background_color: "#FFF5F0",
    theme_color: "#FF5A5F",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
