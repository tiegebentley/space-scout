import type { MetadataRoute } from "next";

// Lets phones install the app from the browser (Add to Home Screen) with a
// proper icon and full-screen launch — works on iPhone without the App Store.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Soccer IQ Lab",
    short_name: "Soccer IQ",
    description: "Train your soccer brain — lessons, live games and rondos.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#1F6E3D",
    theme_color: "#1F6E3D",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
