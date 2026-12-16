import { capitalizeFirst, formatDateLong } from "@repo/domain";
import { EmptyState, typo } from "@repo/ui";
import Link from "next/link";
import type { CommandeResume } from "@/server/referent";
import { StatusChip } from "./StatusChip";

export interface OrderListProps {
  commandes: CommandeResume[];
  vide: string;
  testId: string;
  /** What the meta line starts with: the slot (default) or the hand-over date. */
  date?: "creneau" | "remise";
}

export function OrderList({ commandes, vide, testId, date = "creneau" }: OrderListProps) {
  if (commandes.length === 0) {
    return (
      <div data-testid={`${testId}-empty`}>
        <EmptyState variant="compact" title={typo(vide)} />
      </div>
    );
  }
  return (
    <ul className="ref-list" data-testid={testId}>
      {commandes.map((commande) => {
        const quand =
          date === "remise" && commande.remiseLe
            ? `Remise le ${formatDateLong(new Date(commande.remiseLe))}`
            : capitalizeFirst(commande.creneau);
        return (
          <li key={commande.code}>
            <Link
              href={`/referent/commandes/${encodeURIComponent(commande.code)}`}
              className="ref-row"
              data-testid="referent-order-row"
              data-code={commande.code}
            >
              <span className="ref-row__title">
                <span className="ref-row__code">{commande.code}</span>
                {commande.prenom ? <> · {commande.prenom}</> : null}
              </span>
              <StatusChip statut={commande.statut} />
              <span className="ref-row__meta">
                {typo(`${quand} · ${commande.box} · ${commande.tranche}`)}
                {commande.nbRappels > 0
                  ? ` · ${commande.nbRappels} rappel${commande.nbRappels > 1 ? "s" : ""}`
                  : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
