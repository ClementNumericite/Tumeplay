import { typo } from "@repo/ui";
import type { Metadata } from "next";
import { SlotsEditor } from "@/components/referent/SlotsEditor";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { PageTitle } from "@/components/shell/PageTitle";
import { loadParametres } from "@/server/parametres";
import { getPlanning, requireReferent } from "@/server/referent";

export const metadata: Metadata = { title: "Créneaux" };

export default async function CreneauxPage() {
  const referent = await requireReferent();
  const [planning, parametres] = await Promise.all([getPlanning(referent.id), loadParametres()]);
  return (
    <ContentColumn width="wide" data-testid="referent-slots">
      <PageTitle
        title="Créneaux"
        intro={typo(
          `Les jeunes choisissent un créneau parmi les ${parametres.horizonCreneauxJours} prochains jours, au moins ${parametres.delaiMinAvantCreneauHeures} h à l'avance.`,
        )}
      />
      <SlotsEditor planning={planning} capaciteParDefaut={parametres.capaciteCreneauParDefaut} />
    </ContentColumn>
  );
}
