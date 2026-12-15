import { typo } from "@repo/ui";
import type { WidgetServerProps } from "payload";
import { hasRole } from "@/access";
import { loadTableauPilotage, PERIODE_PAR_DEFAUT } from "@/server/pilotage";
import styles from "./admin.module.css";
import { formatDateGuyane } from "./guyane-time";

const nombre = new Intl.NumberFormat("fr-FR");

/** Dashboard summary for admin and pilotage: alerts, pending orders and a link to the full view. */
export default async function PilotageWidget({ req }: WidgetServerProps) {
  if (!hasRole(req.user, "admin", "pilotage")) return null;
  const tableau = await loadTableauPilotage(PERIODE_PAR_DEFAUT);
  const hautes = tableau.alertes.filter((alerte) => alerte.gravite === "haute").length;
  const { commandesEnAttente, enAttenteDepuis, boxRemises } = tableau.indicateurs;
  return (
    <section
      className={`card ${styles.widget}`}
      aria-labelledby="pilotage-widget-titre"
      data-testid="pilotage-widget"
    >
      <h2 id="pilotage-widget-titre" className={styles.widgetTitle}>
        Pilotage
      </h2>
      <ul className={styles.widgetList}>
        <li data-testid="pilotage-widget-alerts">
          <strong>{nombre.format(tableau.alertes.length)}</strong> alerte(s), dont{" "}
          <strong>{nombre.format(hautes)}</strong> prioritaire(s)
        </li>
        <li data-testid="pilotage-widget-pending">
          <strong>{nombre.format(commandesEnAttente)}</strong> commande(s) en attente
          {enAttenteDepuis
            ? typo(`, la plus ancienne depuis le ${formatDateGuyane(enAttenteDepuis)}`)
            : ""}
        </li>
        <li>
          <strong>{nombre.format(boxRemises)}</strong> box remise(s) ces {PERIODE_PAR_DEFAUT}{" "}
          derniers jours
        </li>
      </ul>
      <a
        className={styles.widgetLink}
        href={`${req.payload.config.routes.admin}/pilotage`}
        data-testid="pilotage-widget-link"
      >
        Ouvrir le tableau de pilotage
      </a>
    </section>
  );
}
