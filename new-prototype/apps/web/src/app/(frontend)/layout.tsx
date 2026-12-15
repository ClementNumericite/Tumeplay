import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "TuMePlay Guyane",
  description: "Informe-toi, teste-toi et reçois ta box de prévention gratuitement.",
};

export default function FrontendLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
