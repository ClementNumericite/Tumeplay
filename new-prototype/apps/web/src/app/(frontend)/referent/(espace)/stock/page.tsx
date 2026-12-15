import { typo } from "@repo/ui";
import type { Metadata } from "next";
import { StockForm } from "@/components/referent/StockForm";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { PageTitle } from "@/components/shell/PageTitle";
import { loadParametres } from "@/server/parametres";
import { listStock, requireReferent } from "@/server/referent";

export const metadata: Metadata = { title: "Stock" };

export default async function StockPage() {
  const referent = await requireReferent();
  const [lignes, parametres] = await Promise.all([listStock(referent.id), loadParametres()]);
  return (
    <ContentColumn width="wide" data-testid="referent-stock">
      <PageTitle
        title="Stock"
        intro={typo(
          "Indiquez les quantités dont vous disposez. Le stock diminue automatiquement à chaque remise ; un article au seuil d'alerte ou en dessous est signalé sur le tableau de bord.",
        )}
      />
      <StockForm lignes={lignes} seuilParDefaut={parametres.seuilStockBasParDefaut} />
    </ContentColumn>
  );
}
