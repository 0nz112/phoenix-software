import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "PHOENIX — أنظمة مصممة خصيصاً لمشروعك",
    short_name: "PHOENIX",
    description: "منصة Phoenix: لوحة الإدارة، بوابة المبيعات، وبوابة العملاء.",
    lang: "ar",
    dir: "rtl",
    start_url: "/login?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#150F0C",
    theme_color: "#150F0C",
    categories: ["business", "productivity"],
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "مشروع جديد", short_name: "مشروع جديد", url: "/sales/projects/new", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
      { name: "اشتراكاتي", short_name: "اشتراكاتي", url: "/portal", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
      { name: "لوحة الإدارة", short_name: "الإدارة", url: "/admin", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
