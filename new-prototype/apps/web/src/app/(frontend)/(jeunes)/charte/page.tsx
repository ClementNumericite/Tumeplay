import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CmsPage } from "@/components/contenus/CmsPage";
import { getPage } from "@/server/contenus";

export const metadata: Metadata = { title: "Charte de confidentialité" };

export default async function Page() {
  const page = await getPage("charte");
  if (!page) notFound();
  return <CmsPage page={page} data-testid="charte" />;
}
