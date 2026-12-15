/** Anything with pg's `query(text, values)`: a Pool, a Client or Payload's adapter pool. */
export type Queryable = {
  query: (text: string, values?: unknown[]) => Promise<{ rows: unknown[] }>;
};

export const PERIODES_JOURS = [7, 30, 90] as const;
export type PeriodeJours = (typeof PERIODES_JOURS)[number];

export function isPeriode(value: unknown): value is PeriodeJours {
  return typeof value === "number" && PERIODES_JOURS.includes(value as PeriodeJours);
}

export type StatutCommande =
  | "a_confirmer"
  | "confirmee"
  | "remise"
  | "non_venu"
  | "expiree"
  | "annulee";

export type Indicateurs = {
  jeunesConnectes: number;
  jeunesViaRelais: number;
  quizTermines: number;
  commandesParStatut: Record<StatutCommande, number>;
  venus: number;
  nonVenus: number;
  boxRemises: number;
  commandesEnAttente: number;
  enAttenteDepuis: Date | null;
};

export type LigneCommuneAge = { commune: string; trancheAge: string | null; total: number };
export type LigneFait = { fait: string; valeur: string; libelle: string; total: number };
export type LigneStock = {
  referentId: number;
  referent: string;
  commune: string | null;
  produit: string;
  quantite: number;
  seuil: number;
  stockBas: boolean;
};
export type LigneReferent = {
  referentId: number;
  referent: string;
  commune: string | null;
  actif: boolean;
  derniereConnexionLe: Date | null;
  nbCreneaux: number;
  commandesEnCours: number;
  boxRemises: number;
  produitsStockBas: number;
  inactif: boolean;
};
export type Alerte = {
  type: "commande_sans_reponse" | "stock_bas" | "referent_inactif" | "commande_signalee";
  gravite: "haute" | "moyenne";
  libelle: string;
  referentId: number | null;
  referent: string | null;
  commandeCode: string | null;
  depuis: Date | null;
};

async function rows<T>(db: Queryable, text: string, values: unknown[] = []): Promise<T[]> {
  return (await db.query(text, values)).rows as T[];
}

const toDate = (value: unknown): Date | null =>
  value === null || value === undefined ? null : new Date(value as string);

/** Start of the period: `jours` days before `now`. */
export function debutPeriode(now: Date, jours: number): Date {
  return new Date(now.getTime() - jours * 86_400_000);
}

export async function indicateurs(db: Queryable, depuis: Date): Promise<Indicateurs> {
  const [sessions] = await rows<{ connectes: number; via_relais: number }>(
    db,
    `select count(*)::int as connectes,
            count(*) filter (where origine in ('pair', 'partenaire'))::int as via_relais
       from pilotage.v_sessions where derniere_activite >= $1`,
    [depuis],
  );
  const [quiz] = await rows<{ termines: number }>(
    db,
    `select coalesce(sum(termines), 0)::int as termines from pilotage.v_quiz
      where jour >= ($1::timestamptz at time zone 'America/Cayenne')::date`,
    [depuis],
  );
  const statuts = await rows<{ statut: StatutCommande; total: number }>(
    db,
    `select statut, count(*)::int as total from pilotage.v_commandes where cree_le >= $1 group by statut`,
    [depuis],
  );
  const [presence] = await rows<{ venus: number; non_venus: number; remises: number }>(
    db,
    `select count(*) filter (where statut = 'remise' and creneau_debut >= $1)::int as venus,
            count(*) filter (where statut in ('non_venu', 'expiree') and non_venu_le is not null
                             and creneau_debut >= $1)::int as non_venus,
            count(*) filter (where statut = 'remise' and remise_le >= $1)::int as remises
       from pilotage.v_commandes`,
    [depuis],
  );
  const [attente] = await rows<{ total: number; depuis: string | null }>(
    db,
    `select count(*)::int as total, min(cree_le) as depuis from pilotage.v_commandes where active`,
  );
  const commandesParStatut: Record<StatutCommande, number> = {
    a_confirmer: 0,
    confirmee: 0,
    remise: 0,
    non_venu: 0,
    expiree: 0,
    annulee: 0,
  };
  for (const ligne of statuts) commandesParStatut[ligne.statut] = ligne.total;
  return {
    jeunesConnectes: sessions?.connectes ?? 0,
    jeunesViaRelais: sessions?.via_relais ?? 0,
    quizTermines: quiz?.termines ?? 0,
    commandesParStatut,
    venus: presence?.venus ?? 0,
    nonVenus: presence?.non_venus ?? 0,
    boxRemises: presence?.remises ?? 0,
    commandesEnAttente: attente?.total ?? 0,
    enAttenteDepuis: toDate(attente?.depuis),
  };
}

export async function commandesParCommuneEtAge(
  db: Queryable,
  depuis: Date,
): Promise<LigneCommuneAge[]> {
  const result = await rows<{ commune: string | null; tranche_age: string | null; total: number }>(
    db,
    `select commune, tranche_age, count(*)::int as total from pilotage.v_commandes
      where cree_le >= $1 group by commune, tranche_age order by commune, tranche_age`,
    [depuis],
  );
  return result.map((ligne) => ({
    commune: ligne.commune ?? "Non renseignée",
    trancheAge: ligne.tranche_age,
    total: ligne.total,
  }));
}

/** Hand-over facts of the period, counted per fact and value (one hand-over may have several subjects). */
export async function faitsDeRemise(db: Queryable, depuis: Date): Promise<LigneFait[]> {
  return rows<LigneFait>(
    db,
    `select fait, valeur, coalesce(libelle, valeur) as libelle, count(*)::int as total
       from pilotage.v_remises where remise_le >= $1
      group by fait, valeur, libelle order by fait, total desc, libelle`,
    [depuis],
  );
}

export async function stocks(db: Queryable): Promise<LigneStock[]> {
  const result = await rows<{
    referent_id: number;
    referent: string;
    commune: string | null;
    produit: string;
    quantite: number;
    seuil: number;
    stock_bas: boolean;
  }>(
    db,
    `select referent_id, referent, commune, produit, quantite, seuil, stock_bas
       from pilotage.v_stocks where referent_actif order by referent, produit`,
  );
  return result.map((ligne) => ({
    referentId: ligne.referent_id,
    referent: ligne.referent,
    commune: ligne.commune,
    produit: ligne.produit,
    quantite: ligne.quantite,
    seuil: ligne.seuil,
    stockBas: ligne.stock_bas,
  }));
}

export async function referents(db: Queryable): Promise<LigneReferent[]> {
  const result = await rows<{
    referent_id: number;
    referent: string;
    commune: string | null;
    actif: boolean;
    derniere_connexion_le: string | null;
    nb_creneaux: number;
    commandes_en_cours: number;
    box_remises: number;
    produits_stock_bas: number;
    inactif: boolean;
  }>(db, `select * from pilotage.v_referents order by referent`);
  return result.map((ligne) => ({
    referentId: ligne.referent_id,
    referent: ligne.referent,
    commune: ligne.commune,
    actif: ligne.actif,
    derniereConnexionLe: toDate(ligne.derniere_connexion_le),
    nbCreneaux: ligne.nb_creneaux,
    commandesEnCours: ligne.commandes_en_cours,
    boxRemises: ligne.box_remises,
    produitsStockBas: ligne.produits_stock_bas,
    inactif: ligne.inactif,
  }));
}

const ORDRE_ALERTES = `case gravite when 'haute' then 0 else 1 end, depuis nulls first, libelle`;

export async function alertes(db: Queryable): Promise<Alerte[]> {
  const result = await rows<{
    type: Alerte["type"];
    gravite: Alerte["gravite"];
    libelle: string;
    referent_id: number | null;
    referent: string | null;
    commande_code: string | null;
    depuis: string | null;
  }>(db, `select * from pilotage.v_alertes order by ${ORDRE_ALERTES}`);
  return result.map((ligne) => ({
    type: ligne.type,
    gravite: ligne.gravite,
    libelle: ligne.libelle,
    referentId: ligne.referent_id,
    referent: ligne.referent,
    commandeCode: ligne.commande_code,
    depuis: toDate(ligne.depuis),
  }));
}
