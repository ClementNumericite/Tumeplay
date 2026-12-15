import { PILOTAGE_SCHEMA, type ViewName } from "../src/views";

export const COLLECTION_NAME = "Pilotage TuMePlay Guyane";
export const COLLECTION_DESCRIPTION =
  "Indicateurs anonymes de TuMePlay Guyane, lus dans les vues du schéma « pilotage » avec un rôle en lecture seule.";
export const DASHBOARD_NAME = "Tableau de pilotage TuMePlay Guyane";
export const DASHBOARD_DESCRIPTION =
  "Activité des jeunes, commandes, échanges et stocks. Données anonymes ; dates en heure de Guyane.";
export const DATABASE_NAME = "TuMePlay Guyane (pilotage)";

export type Display = "table" | "bar" | "row" | "line";

export type Question = {
  view: ViewName;
  name: string;
  description: string;
  display: Display;
  query: string;
  visualization: Record<string, unknown>;
  /** Position on the 24-column dashboard grid. */
  layout: { row: number; col: number; sizeX: number; sizeY: number };
};

const from = (view: ViewName) => `${PILOTAGE_SCHEMA}.${view}`;

const chart = (dimension: string, metrics: string[]) => ({
  "graph.dimensions": [dimension],
  "graph.metrics": metrics,
  "graph.show_values": true,
});

/** One question per pilotage view, in dashboard order. */
export const QUESTIONS: readonly Question[] = [
  {
    view: "v_sessions",
    name: "Jeunes connectés par jour",
    description:
      "Sessions anonymes créées chaque jour (heure de Guyane), dont celles venues par un relais.",
    display: "line",
    query: `select jour_creation as "Jour",
  count(*)::int as "Jeunes connectés",
  count(relais)::int as "Via un relais"
from ${from("v_sessions")}
group by jour_creation
order by jour_creation`,
    visualization: chart("Jour", ["Jeunes connectés", "Via un relais"]),
    layout: { row: 0, col: 0, sizeX: 12, sizeY: 6 },
  },
  {
    view: "v_commandes",
    name: "Commandes par statut",
    description: "Toutes les commandes de box, par statut actuel.",
    display: "row",
    query: `select statut_libelle as "Statut", count(*)::int as "Commandes"
from ${from("v_commandes")}
group by statut, statut_libelle
order by count(*) desc, statut_libelle`,
    visualization: chart("Statut", ["Commandes"]),
    layout: { row: 0, col: 12, sizeX: 12, sizeY: 6 },
  },
  {
    view: "v_alertes",
    name: "Alertes en cours",
    description: "Commandes sans réponse, stocks bas, référents inactifs et commandes signalées.",
    display: "table",
    query: `select case gravite when 'haute' then 'Priorité haute' else 'À surveiller' end as "Gravité",
  libelle as "Alerte", referent as "Référent", commande_code as "Commande",
  depuis as "Depuis"
from ${from("v_alertes")}
order by gravite = 'haute' desc, depuis nulls last`,
    visualization: {},
    layout: { row: 6, col: 0, sizeX: 24, sizeY: 7 },
  },
  {
    view: "v_quiz",
    name: "Quiz commencés et terminés par thème",
    description: "Quiz commencés et terminés, tous jours et tranches d'âge confondus.",
    display: "bar",
    query: `select theme as "Thème", sum(commences)::int as "Commencés", sum(termines)::int as "Terminés"
from ${from("v_quiz")}
group by theme
order by sum(termines) desc, theme`,
    visualization: chart("Thème", ["Commencés", "Terminés"]),
    layout: { row: 13, col: 0, sizeX: 12, sizeY: 7 },
  },
  {
    view: "v_remises",
    name: "Échanges et orientations lors des remises",
    description:
      "Durée, sujets abordés, orientations proposées et origine de l'orientation, par remise de box.",
    display: "table",
    query: `select case fait when 'duree' then 'Durée de l''échange' when 'sujet' then 'Sujet abordé'
    when 'orientation' then 'Orientation proposée'
    when 'origine_orientation' then 'Origine de l''orientation' else 'Type d''échange' end as "Indicateur",
  libelle as "Valeur", count(*)::int as "Remises"
from ${from("v_remises")}
group by fait, libelle
order by fait, count(*) desc, libelle`,
    visualization: {},
    layout: { row: 13, col: 12, sizeX: 12, sizeY: 7 },
  },
  {
    view: "v_stocks",
    name: "Stocks par référent",
    description: "Quantités en stock par référent et par produit, stocks bas en premier.",
    display: "table",
    query: `select referent as "Référent", commune as "Commune", produit as "Produit",
  quantite as "Quantité", seuil as "Seuil",
  case when stock_bas then 'Oui' else 'Non' end as "Stock bas"
from ${from("v_stocks")}
order by stock_bas desc, referent, produit`,
    visualization: {},
    layout: { row: 20, col: 0, sizeX: 12, sizeY: 8 },
  },
  {
    view: "v_referents",
    name: "Activité des référents",
    description: "Dernière connexion, créneaux, commandes en cours et box remises par référent.",
    display: "table",
    query: `select referent as "Référent", commune as "Commune",
  derniere_connexion_le as "Dernière connexion", nb_creneaux as "Créneaux",
  commandes_en_cours as "Commandes en cours", box_remises as "Box remises",
  box_remises_30_jours as "Box remises (30 jours)",
  case when inactif then 'Oui' else 'Non' end as "Inactif"
from ${from("v_referents")}
order by inactif desc, referent`,
    visualization: {},
    layout: { row: 20, col: 12, sizeX: 12, sizeY: 8 },
  },
  {
    view: "v_questions",
    name: "Réussite par question de quiz",
    description: "Réponses, taux de bonnes réponses et avis par question.",
    display: "table",
    query: `select theme as "Thème", enonce as "Question", reponses as "Réponses",
  taux_reussite as "Taux de réussite (%)", avis as "Avis"
from ${from("v_questions")}
order by reponses desc, theme, question_id`,
    visualization: {},
    layout: { row: 28, col: 0, sizeX: 24, sizeY: 8 },
  },
];
