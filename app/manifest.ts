import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/home",
    name: "Lively",
    short_name: "Lively",
    description: "Find hobbies, places, events and goals worth trying in London and Toronto, Ontario.",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    background_color: "#fbf5e5",
    theme_color: "#164a3a",
    categories: ["lifestyle", "social", "travel"],
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Explore", url: "/discover", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
      { name: "What's on", url: "/events", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
      { name: "Life Board", url: "/board", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
