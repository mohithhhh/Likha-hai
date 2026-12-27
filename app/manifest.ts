import type { MetadataRoute } from "next";

/** Lets people keep the app on their phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Likha Hai?",
    short_name: "Likha Hai?",
    description: "Check a promise before you sign.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffe14d",
    theme_color: "#ffe14d",
    icons: [
      { src: "/icon.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
