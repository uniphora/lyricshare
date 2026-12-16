import type { Metadata, Viewport } from "next";
import { Fraunces, IBM_Plex_Sans, Noto_Sans_SC, Noto_Serif_SC } from "next/font/google";
import { SiteGuard } from "@/components/SiteGuard";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display-latin",
  display: "swap",
});

const displayCJK = Noto_Serif_SC({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-display-cjk",
  display: "swap",
});

const body = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body-latin",
  display: "swap",
});

const bodyCJK = Noto_Sans_SC({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body-cjk",
  display: "swap",
});

export const metadata: Metadata = {
  title: "LShare — LyricShare",
  description: "Share the lyrics behind the music you love.",
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🎵</text></svg>",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f4ef" },
    { media: "(prefers-color-scheme: dark)", color: "#12110f" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${displayCJK.variable} ${body.variable} ${bodyCJK.variable}`}
    >
      <body>
        <SiteGuard>{children}</SiteGuard>
      </body>
    </html>
  );
}
