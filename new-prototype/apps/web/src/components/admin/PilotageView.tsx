import { DefaultTemplate } from "@payloadcms/next/templates";
import { Gutter } from "@payloadcms/ui";
import {
  capitalizeFirst,
  LIBELLES_STATUT,
  LIBELLES_TRANCHE_AGE,
  STATUTS_COMMANDE,
  TRANCHES_AGE,
  type StatutCommande,
} from "@repo/domain";
import type { Alerte, LigneFait, PeriodeJours } from "@repo/pilotage";
import { PERIODES_JOURS } from "@repo/pilotage";
import { typo } from "@repo/ui";
import { redirect } from "next/navigation";
import type { AdminViewServerProps } from "payload";
import { hasRole } from "@/access";
import { loadTableauPilotage, metabaseEmbedUrl, parsePeriode } from "@/server/pilotage";
import styles from "./admin.module.css";
import { BarList } from "./BarList";
import { formatDateGuyane, HEURE_DE_GUYANE } from "./guyane-time";

const percent = (part: number, total: number) =>
  total === 0 ? null : Math.round((100 * part) / total);

const nombre = new Intl.NumberFormat("fr-FR");

const TYPES_ALERTE: Record<Alerte["type"], string> = {
  commande_sans_reponse: "Commande sans réponse",
  stock_bas: "Stock bas",
  referent_inactif: "Référent inactif",
  commande_signalee: "Commande signalée",
};

const FAITS: readonly { fait: string; titre: string }[] = [
  { fait: "duree", titre: "Durée de l'échange" },
  { fait: "sujet", titre: "Sujets abordés" },
  { fait: "orientation", titre: "Orientations proposées" },
  { fait: "origine_orientation", titre: "Origine de l'orientation" },
];

function Kpi(props: { id: string; label: string; value: string; detail?: string | null }) {
  return (
    <div className={styles.kpi} data-testid={`pilotage-kpi-${props.id}`}>
      <dt className={styles.kpiLabel}>{typo(props.label)}</dt>
      <dd className={styles.kpiValue}>{props.value}</dd>
      {props.detail ? <dd className={styles.kpiDetail}>{typo(props.detail)}</dd> : null}
    </div>
  );
}

function Section(props: { id: string; title: string; children: React.ReactNode; count?: number }) {
  return (
    <section
      className={styles.section}
      aria-labelledby={`pilotage-${props.id}-titre`}
      data-testid={`pilotage-${props.id}`}
    >
      <h2 id={`pilotage-${props.id}-titre`} className={styles.sectionTitle}>
        {typo(props.title)}
        {props.count === undefined ? null : (
          <span className={styles.count}> ({nombre.format(props.count)})</span>
        )}
      </h2>
      {props.children}
    </section>
  );
}

function orderLink(adminRoute: string, code: string): string {
  return `${adminRoute}/collections/commandes?where[code][equals]=${encodeURIComponent(code)}`;
}

function faitsDe(faits: readonly LigneFait[], fait: string) {
  return faits
    .filter((ligne) => ligne.fait === fait)
    .map((ligne) => ({ key: ligne.valeur, label: ligne.libelle, value: ligne.total }));
}

export async function PilotageView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult;
  const user = req.user;
  const adminRoute = req.payload.config.routes.admin;
  if (!user)
    redirect(`${adminRoute}/login?redirect=${encodeURIComponent(`${adminRoute}/pilotage`)}`);
  if (!hasRole(user, "admin", "pilotage")) redirect(`${adminRoute}/unauthorized`);

  const periode: PeriodeJours = parsePeriode(searchParams?.periode);
  const tableau = await loadTableauPilotage(periode);
  const { indicateurs: kpi } = tableau;
  const totalCommandes = STATUTS_COMMANDE.reduce((sum, s) => sum + kpi.commandesParStatut[s], 0);
  const tauxVenue = percent(kpi.venus, kpi.venus + kpi.nonVenus);
  const partRelais = percent(kpi.jeunesViaRelais, kpi.jeunesConnectes);
  const embed = metabaseEmbedUrl();

  const communes = [...new Set(tableau.communesAges.map((ligne) => ligne.commune))];
  const tranches = [...TRANCHES_AGE];
  const cell = (commune: string, tranche: string | null) =>
    tableau.communesAges
      .filter((ligne) => ligne.commune === commune && ligne.trancheAge === tranche)
      .reduce((sum, ligne) => sum + ligne.total, 0);

  const stockParReferent = new Map<
    number,
    { referent: string; commune: string | null; produits: number; unites: number; bas: string[] }
  >();
  for (const ligne of tableau.stocks) {
    const entry = stockParReferent.get(ligne.referentId) ?? {
      referent: ligne.referent,
      commune: ligne.commune,
      produits: 0,
      unites: 0,
      bas: [],
    };
    entry.produits += 1;
    entry.unites += ligne.quantite;
    if (ligne.stockBas) entry.bas.push(`${ligne.produit} (${ligne.quantite})`);
    stockParReferent.set(ligne.referentId, entry);
  }
  const remises = faitsDe(tableau.faits, "type").reduce((sum, ligne) => sum + ligne.value, 0);

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={user}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <div className={styles.view} data-testid="pilotage-view">
          <div className={styles.header}>
            <h1 className={styles.title}>Tableau de pilotage</h1>
            <p className={styles.intro}>
              {typo(
                `Données anonymes des ${periode} derniers jours, calculées à partir des vues du schéma « pilotage ». Les dates sont en ${HEURE_DE_GUYANE}.`,
              )}
            </p>
            <p className={styles.muted} data-testid="pilotage-generated-at">
              {typo(`Mis à jour le ${formatDateGuyane(tableau.genereLe)}.`)}
            </p>
            <nav aria-label="Période" className={styles.periods} data-testid="pilotage-periods">
              {PERIODES_JOURS.map((jours) => (
                <a
                  key={jours}
                  href={`${adminRoute}/pilotage?periode=${jours}`}
                  className={styles.period}
                  aria-current={jours === periode ? "page" : undefined}
                  data-testid={`pilotage-period-${jours}`}
                >
                  {jours} jours
                </a>
              ))}
            </nav>
          </div>

          <Section id="alerts" title="Alertes" count={tableau.alertes.length}>
            {tableau.alertes.length === 0 ? (
              <p className={styles.muted}>Aucune alerte en cours.</p>
            ) : (
              <ul className={styles.alerts}>
                {tableau.alertes.map((alerte, index) => (
                  <li
                    key={`${alerte.type}-${alerte.commandeCode ?? alerte.referentId}-${index}`}
                    className={styles.alert}
                    data-gravite={alerte.gravite}
                    data-testid="pilotage-alert-item"
                    data-type={alerte.type}
                  >
                    <span className={styles.badge} data-gravite={alerte.gravite}>
                      {alerte.gravite === "haute" ? "Priorité haute" : "À surveiller"}
                    </span>
                    <span className={styles.alertType}>{TYPES_ALERTE[alerte.type]}</span>
                    <span className={styles.alertText}>
                      {alerte.commandeCode ? (
                        <a href={orderLink(adminRoute, alerte.commandeCode)}>
                          {typo(alerte.libelle)}
                        </a>
                      ) : (
                        typo(alerte.libelle)
                      )}
                    </span>
                    <span className={styles.alertMeta}>
                      {[
                        alerte.referent,
                        alerte.depuis ? typo(`depuis le ${formatDateGuyane(alerte.depuis)}`) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section id="kpis" title="Indicateurs de la période">
            <dl className={styles.kpis}>
              <Kpi
                id="young-people"
                label="Jeunes connectés"
                value={nombre.format(kpi.jeunesConnectes)}
                detail={
                  partRelais === null
                    ? null
                    : `dont ${partRelais} % venus par un pair ou un partenaire (${nombre.format(kpi.jeunesViaRelais)})`
                }
              />
              <Kpi id="quizzes" label="Quiz terminés" value={nombre.format(kpi.quizTermines)} />
              <Kpi id="orders" label="Commandes passées" value={nombre.format(totalCommandes)} />
              <Kpi
                id="attendance"
                label="Taux de venue"
                value={tauxVenue === null ? "—" : `${tauxVenue} %`}
                detail={`${nombre.format(kpi.venus)} venus, ${nombre.format(kpi.nonVenus)} non venus (créneaux de la période)`}
              />
              <Kpi id="handed-over" label="Box remises" value={nombre.format(kpi.boxRemises)} />
              <Kpi
                id="pending"
                label="Commandes en attente"
                value={nombre.format(kpi.commandesEnAttente)}
                detail={
                  kpi.enAttenteDepuis
                    ? `la plus ancienne depuis le ${formatDateGuyane(kpi.enAttenteDepuis)}`
                    : "aucune commande en attente"
                }
              />
            </dl>
          </Section>

          <div className={styles.columns}>
            <Section id="status" title="Commandes par statut" count={totalCommandes}>
              <BarList
                testId="pilotage-status-bars"
                label="Commandes par statut"
                items={STATUTS_COMMANDE.map((statut: StatutCommande) => ({
                  key: statut,
                  label: LIBELLES_STATUT[statut],
                  value: kpi.commandesParStatut[statut],
                }))}
              />
            </Section>

            <Section id="communes" title="Commandes par commune et tranche d'âge">
              {communes.length === 0 ? (
                <p className={styles.muted}>Aucune commande sur la période.</p>
              ) : (
                <div
                  className={styles.tableWrap}
                  tabIndex={0}
                  role="group"
                  aria-label={typo("Commandes par commune et tranche d'âge")}
                >
                  <table className={styles.table} data-testid="pilotage-commune-table">
                    <caption className={styles.visuallyHidden}>
                      {typo(
                        "Nombre de commandes passées sur la période, par commune et tranche d'âge",
                      )}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Commune</th>
                        {tranches.map((tranche) => (
                          <th key={tranche} scope="col" className={styles.num}>
                            {LIBELLES_TRANCHE_AGE[tranche]}
                          </th>
                        ))}
                        <th scope="col" className={styles.num}>
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {communes.map((commune) => (
                        <tr key={commune}>
                          <th scope="row">{commune}</th>
                          {tranches.map((tranche) => (
                            <td key={tranche} className={styles.num}>
                              {nombre.format(cell(commune, tranche))}
                            </td>
                          ))}
                          <td className={styles.num}>
                            {nombre.format(
                              tableau.communesAges
                                .filter((ligne) => ligne.commune === commune)
                                .reduce((sum, ligne) => sum + ligne.total, 0),
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>
          </div>

          <Section id="exchanges" title="Échanges et orientations" count={remises}>
            {remises === 0 ? (
              <p className={styles.muted}>Aucune remise sur la période.</p>
            ) : (
              <div className={styles.exchanges}>
                {FAITS.map(({ fait, titre }) => (
                  <div key={fait} className={styles.subsection}>
                    <h3 className={styles.subTitle}>{typo(titre)}</h3>
                    <BarList
                      testId={`pilotage-exchanges-${fait}`}
                      label={titre}
                      items={faitsDe(tableau.faits, fait)}
                    />
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section id="stock" title="Stock par référent">
            <div
              className={styles.tableWrap}
              tabIndex={0}
              role="group"
              aria-label={typo("Stock par référent")}
            >
              <table className={styles.table} data-testid="pilotage-stock-table">
                <caption className={styles.visuallyHidden}>
                  Stock déclaré par chaque référent actif
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Référent</th>
                    <th scope="col">Commune</th>
                    <th scope="col" className={styles.num}>
                      Produits suivis
                    </th>
                    <th scope="col" className={styles.num}>
                      Unités en stock
                    </th>
                    <th scope="col">Stock bas</th>
                  </tr>
                </thead>
                <tbody>
                  {[...stockParReferent.entries()].map(([id, ligne]) => (
                    <tr key={id}>
                      <th scope="row">{ligne.referent}</th>
                      <td>{ligne.commune ?? "—"}</td>
                      <td className={styles.num}>{nombre.format(ligne.produits)}</td>
                      <td className={styles.num}>{nombre.format(ligne.unites)}</td>
                      <td>
                        {ligne.bas.length === 0
                          ? "Aucun"
                          : typo(`${ligne.bas.length} produit(s) : ${ligne.bas.join(", ")}`)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="referents" title="Activité des référents">
            <div
              className={styles.tableWrap}
              tabIndex={0}
              role="group"
              aria-label={typo("Activité des référents")}
            >
              <table className={styles.table} data-testid="pilotage-referents-table">
                <caption className={styles.visuallyHidden}>
                  {typo("Dernière connexion, créneaux et commandes de chaque référent")}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Référent</th>
                    <th scope="col">Dernière connexion</th>
                    <th scope="col" className={styles.num}>
                      Créneaux
                    </th>
                    <th scope="col" className={styles.num}>
                      Commandes en cours
                    </th>
                    <th scope="col" className={styles.num}>
                      Box remises
                    </th>
                    <th scope="col">État</th>
                  </tr>
                </thead>
                <tbody>
                  {tableau.referents.map((ligne) => (
                    <tr key={ligne.referentId}>
                      <th scope="row">{ligne.referent}</th>
                      <td>
                        {ligne.derniereConnexionLe
                          ? typo(capitalizeFirst(formatDateGuyane(ligne.derniereConnexionLe)))
                          : "Jamais"}
                      </td>
                      <td className={styles.num}>{nombre.format(ligne.nbCreneaux)}</td>
                      <td className={styles.num}>{nombre.format(ligne.commandesEnCours)}</td>
                      <td className={styles.num}>{nombre.format(ligne.boxRemises)}</td>
                      <td>{!ligne.actif ? "Désactivé" : ligne.inactif ? "Inactif" : "Actif"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {embed ? (
            <Section id="metabase" title="Tableau de bord Metabase">
              <iframe
                className={styles.metabase}
                src={embed}
                title={typo("Tableau de bord Metabase : Pilotage TuMePlay Guyane")}
                loading="lazy"
              />
            </Section>
          ) : null}
        </div>
      </Gutter>
    </DefaultTemplate>
  );
}
