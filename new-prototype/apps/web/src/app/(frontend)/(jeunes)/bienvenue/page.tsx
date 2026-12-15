import "@/components/contenus/contenus.css";
import { VisuallyHidden } from "@repo/ui";
import type { Metadata } from "next";
import { Onboarding } from "@/components/contenus/Onboarding";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { getAccueil } from "@/server/contenus";

export const metadata: Metadata = { title: "Bienvenue" };

export default async function BienvenuePage() {
  const { diapositives } = await getAccueil();
  return (
    <ContentColumn data-testid="bienvenue">
      <VisuallyHidden as="h1">Bienvenue sur TuMePlay</VisuallyHidden>
      <Onboarding diapositives={diapositives} />
    </ContentColumn>
  );
}
