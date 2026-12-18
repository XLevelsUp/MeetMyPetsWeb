import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Nunito_Sans } from "next/font/google";

import { site } from "@/config/business";
import "./globals.css";

// Spots confirmed faces: Bricolage Grotesque (headings), Nunito Sans (everything else), self-hosted by next/font.
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"], display: "swap" });
const body = Nunito_Sans({ variable: "--font-body", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
  applicationName: site.name,
  // Off by default: the home page, /register and verified business pages switch it on for themselves.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Browser bar matches the canvas in each theme (Spots guidelines §02).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fffafa" },
    { media: "(prefers-color-scheme: dark)", color: "#212738" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
