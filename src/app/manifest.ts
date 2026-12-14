import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Braggio Destro",
    short_name: "Braggio Destro",
    start_url: "/",
    display: "standalone",
    background_color: "#ecedf1",
    theme_color: "#ecedf1",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
