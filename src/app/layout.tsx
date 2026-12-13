import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "GUSTOS — Prevención del Desperdicio Alimentario",
    template: "%s | GUSTOS",
  },
  description:
    "Plataforma para cuantificar y reducir el desperdicio alimentario en comedores escolares de España. Proyecto europeo.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico",        sizes: "16x16 32x32 48x48", type: "image/x-icon" },
      { url: "/favicon-16x16.png",  sizes: "16x16",  type: "image/png" },
      { url: "/favicon-32x32.png",  sizes: "32x32",  type: "image/png" },
      { url: "/favicon-96x96.png",  sizes: "96x96",  type: "image/png" },
      { url: "/icon-192.png",       sizes: "192x192",type: "image/png" },
      { url: "/icon-512.png",       sizes: "512x512",type: "image/png" },
      { url: "/favicon.svg",        type: "image/svg+xml" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "GUSTOS",
  },
  openGraph: {
    type: "website",
    siteName: "GUSTOS",
    title: "GUSTOS — Prevención del Desperdicio Alimentario",
    description: "Plataforma para cuantificar y reducir el desperdicio alimentario en comedores escolares de España.",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
};

export const viewport: Viewport = {
  themeColor: "#1C2F3C",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
      data-scroll-behavior="smooth"
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster position="top-right" />
      </body>
    </html>
  );
}
