import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ProAuthShell } from "@/components/shell/ProAuthShell";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export const viewport: Viewport = { themeColor: "#f7f5f6", colorScheme: "light" };

export default function ReferentAuthLayout({ children }: { children: ReactNode }) {
  return <ProAuthShell>{children}</ProAuthShell>;
}
