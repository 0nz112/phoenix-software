import type { Metadata, Viewport } from "next";
import { Alexandria, IBM_Plex_Sans_Arabic } from "next/font/google";
import { Toaster } from "sonner";
import { ThemeScript } from "@/components/theme/theme-script";
import { PwaRegister } from "@/components/pwa/pwa";
import "./globals.css";

const body = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

const display = Alexandria({
  subsets: ["arabic", "latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display-face",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: {
    default: "PHOENIX — أنظمة مصممة خصيصاً لمشروعك",
    template: "%s | PHOENIX",
  },
  description:
    "Phoenix تبني أنظمة محاسبية وإدارية مخصصة، منصات SaaS، مواقع، ومنيو إلكتروني للمشاريع في العراق — باشتراكات شهرية بأسعار تنافسية.",
  applicationName: "PHOENIX",
  appleWebApp: { capable: true, title: "PHOENIX", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  icons: { icon: "/brand/phoenix-mark.svg", apple: "/brand/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#150F0C",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" data-theme="dark" suppressHydrationWarning className={`${body.variable} ${display.variable}`}>
      <head>
        <ThemeScript defaultTheme="dark" />
      </head>
      <body className="min-h-dvh">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
          تخطَّ إلى المحتوى
        </a>
        {children}
        <PwaRegister />
        <Toaster dir="rtl" position="top-center" richColors closeButton theme="system" />
      </body>
    </html>
  );
}
