import { capitalizeFirst } from "@repo/domain";
import { typo } from "@repo/ui";
import type { Commande } from "@/payload-types";
import styles from "./admin.module.css";
import { formatCreneauGuyane, formatDateGuyane, toDate } from "./guyane-time";

type OrderData = Partial<Commande> | undefined | null;

function creneauText(order: OrderData): string | null {
  const debut = toDate(order?.creneauDebut);
  return debut
    ? typo(capitalizeFirst(formatCreneauGuyane(debut, toDate(order?.creneauFin))))
    : null;
}

/** List cell: the slot in Guyane wall-clock time, whatever the browser's time zone. */
export function CreneauGuyaneCell({ rowData }: { rowData?: OrderData }) {
  const text = creneauText(rowData);
  return <span data-testid="commande-creneau-guyane-cell">{text ?? "—"}</span>;
}

/** Edit view: read-only slot in Guyane time, next to the stored (browser-zone) date fields. */
export function CreneauGuyaneField({ data }: { data?: OrderData }) {
  const text = creneauText(data);
  return (
    <div className={styles.readonlyField} data-testid="commande-creneau-guyane">
      <p className={styles.readonlyLabel}>Créneau de retrait (heure de Guyane)</p>
      <p className={styles.readonlyValue}>{text ?? "—"}</p>
    </div>
  );
}

const DATES: readonly [keyof Commande, string][] = [
  ["createdAt", "Commande passée"],
  ["confirmeeLe", "Confirmée"],
  ["alerteReferentLe", "Référent alerté"],
  ["rappelEnvoyeLe", "Rappel envoyé"],
  ["nonVenuLe", "Non venu"],
  ["dernierRappelLe", "Dernier rappel"],
  ["remiseLe", "Remise"],
  ["expireeLe", "Expirée"],
  ["annuleeLe", "Annulée"],
  ["donneesEffaceesLe", "Données effacées"],
];

/** Sidebar: every operational date of the order in Guyane time. */
export function DatesGuyaneField({ data }: { data?: OrderData }) {
  const lines = DATES.flatMap(([key, label]) => {
    const date = toDate(data?.[key]);
    return date ? [{ key, label, text: typo(capitalizeFirst(formatDateGuyane(date))) }] : [];
  });
  if (lines.length === 0) return null;
  return (
    <div className={styles.readonlyField} data-testid="commande-dates-guyane">
      <p className={styles.readonlyLabel}>Dates clés (heure de Guyane)</p>
      <dl className={styles.dates}>
        {lines.map((line) => (
          <div key={line.key} className={styles.dateRow}>
            <dt>{line.label}</dt>
            <dd>{line.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
