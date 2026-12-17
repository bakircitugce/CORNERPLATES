import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CORNER Pilates",
    short_name: "CORNER",
    description: "CORNER Pilates ders rezervasyon ve takip",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f1ea",
    theme_color: "#24211d",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
