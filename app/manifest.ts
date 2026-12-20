import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Firsts (working name)",
    short_name: "Firsts",
    start_url: "/home",
    display: "standalone",
    background_color: "#fff8f1",
    theme_color: "#ff6a3d",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
