import "./globals.css";
import "@repo/ui/styles.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SkipLink } from "@/components/shell/SkipLink";
import { env } from "@/env";

export const metadata: Metadata = {
  metadataBase: new URL(env.APP_URL),
  title: { default: "TuMePlay Guyane", template: "%s — TuMePlay Guyane" },
  description:
    "Informe-toi sur la sexualité, teste tes connaissances avec des quiz et reçois ta box de prévention gratuitement, dans l'Ouest guyanais.",
  applicationName: "TuMePlay Guyane",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  formatDetection: { telephone: false, email: false, address: false },
};

// Every page reads the database or the session, so nothing is rendered at build time: the build needs no database.
export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
  colorScheme: "dark",
};

export default function FrontendLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <SkipLink />
        {children}
      </body>
    </html>
  );
}
