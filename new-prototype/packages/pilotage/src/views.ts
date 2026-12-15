export const PILOTAGE_SCHEMA = "pilotage";
export const SERVICE_TIME_ZONE = "America/Cayenne";

export type ViewName =
  | "v_sessions"
  | "v_quiz"
  | "v_questions"
  | "v_commandes"
  | "v_remises"
  | "v_stocks"
  | "v_referents"
  | "v_alertes";

export type ViewDefinition = { name: ViewName; description: string; select: string };

/** Column names (or fragments) that must never appear in a pilotage view. */
export const FORBIDDEN_COLUMN_PATTERNS: readonly RegExp[] = [
  /prenom/,
  /telephone/,
  /hash/,
  /jeton/,
  /token/,
  /salt/,
  /email/,
  /empreinte/,
  /corps/,
  /note/,
  /^session/,
  /password/,
];

const local = (column: string) => `(${column} at time zone '${SERVICE_TIME_ZONE}')`;

const setting = (column: string, fallback: number) =>
  `coalesce((select p.${column}::int from public.parametres p order by p.id limit 1), ${fallback})`;

const libelleStatut = (column: string) => `case ${column}
      when 'a_confirmer' then 'À confirmer' when 'confirmee' then 'Confirmée'
      when 'remise' then 'Remise' when 'non_venu' then 'Non venu'
      when 'expiree' then 'Expirée' when 'annulee' then 'Annulée' end`;

const libelleTranche = (column: string) => `case ${column}
      when '11-14' then '11 – 14 ans' when '15-17' then '15 – 17 ans'
      when '18-24' then '18 – 24 ans' when '25-plus' then '25 ans et plus'
      else 'Non renseignée' end`;

const libelleOrigine = (column: string) => `case coalesce(${column}, 'seul')
      when 'seul' then 'Seul' when 'pair' then 'Pair éducateur'
      when 'partenaire' then 'Partenaire' end`;

export const VIEWS: readonly ViewDefinition[] = [
  {
    name: "v_sessions",
    description:
      "Une ligne par session anonyme de jeune : jour de création, dernière activité, tranche d'âge, origine (seul, pair, partenaire) et quiz terminés.",
    select: `
select ${local("s.created_at")}::date as jour_creation,
       ${local("greatest(s.updated_at, coalesce(s.derniere_activite_le, s.updated_at))")}::date as jour_derniere_activite,
       greatest(s.updated_at, coalesce(s.derniere_activite_le, s.updated_at)) as derniere_activite,
       s.tranche_age::text as tranche_age,
       ${libelleTranche("s.tranche_age::text")} as tranche_age_libelle,
       coalesce(s.origine::text, 'seul') as origine,
       ${libelleOrigine("s.origine::text")} as origine_libelle,
       r.nom as relais,
       coalesce(s.quiz_termines, 0)::int as quiz_termines
  from public.sessions_jeunes s
  left join public.relais r on r.id = s.relais_id`,
  },
  {
    name: "v_quiz",
    description: "Quiz commencés et terminés par jour, thème et tranche d'âge.",
    select: `
select ${local("e.created_at")}::date as jour,
       t.titre as theme,
       e.tranche_age::text as tranche_age,
       ${libelleTranche("e.tranche_age::text")} as tranche_age_libelle,
       count(*) filter (where e.type = 'quiz_commence')::int as commences,
       count(*) filter (where e.type = 'quiz_termine')::int as termines
  from public.evenements e
  left join public.themes t on t.id = e.theme_id
 where e.type in ('quiz_commence', 'quiz_termine')
 group by 1, 2, 3, 4`,
  },
  {
    name: "v_questions",
    description:
      "Réponses aux questions de quiz (agrégats anonymes) : nombre de réponses, bonnes réponses, taux de réussite et avis reçus.",
    select: `
select q.id as question_id,
       t.titre as theme,
       left(q.enonce, 200) as enonce,
       q.actif,
       coalesce(a.reponses, 0)::int as reponses,
       coalesce(a.bonnes_reponses, 0)::int as bonnes_reponses,
       case when coalesce(a.reponses, 0) = 0 then null
            else round(100.0 * a.bonnes_reponses / a.reponses, 1) end as taux_reussite,
       (select count(*) from public.avis v where v.question_id = q.id)::int as avis
  from public.questions q
  left join public.themes t on t.id = q.theme_id
  left join (
    select e.question_id, count(*) as reponses, count(*) filter (where e.correcte) as bonnes_reponses
      from public.evenements e where e.type = 'reponse_quiz' group by e.question_id
  ) a on a.question_id = q.id`,
  },
  {
    name: "v_commandes",
    description:
      "Une ligne par commande, sans donnée personnelle : statut, dates, commune, quartier, tranche d'âge, origine, box, référent, délais et signalements.",
    select: `
select c.id as commande_id,
       c.code,
       c.statut::text as statut,
       ${libelleStatut("c.statut::text")} as statut_libelle,
       c.created_at as cree_le,
       ${local("c.created_at")}::date as jour_commande,
       c.creneau_debut,
       c.creneau_fin,
       ${local("c.creneau_debut")}::date as jour_creneau,
       c.confirmee_le,
       c.remise_le,
       c.non_venu_le,
       c.expiree_le,
       c.annulee_le,
       c.annulee_par::text as annulee_par,
       cm.nom as commune,
       qu.nom as quartier,
       c.tranche_age::text as tranche_age,
       ${libelleTranche("c.tranche_age::text")} as tranche_age_libelle,
       coalesce(c.origine::text, 'seul') as origine,
       ${libelleOrigine("c.origine::text")} as origine_libelle,
       rl.nom as relais,
       b.titre as box,
       b.type::text as box_type,
       c.referent_id,
       rf.structure as referent,
       round(extract(epoch from (c.confirmee_le - c.created_at)) / 60.0, 1) as delai_confirmation_minutes,
       round(extract(epoch from (c.remise_le - c.created_at)) / 86400.0, 1) as delai_remise_jours,
       coalesce(c.signalee, false) as signalee,
       (select string_agg(case m.value::text when 'ip_repetee' then 'adresse IP répétée'
                 when 'numero_insistant' then 'numéro insistant'
                 when 'session_repetee' then 'session répétée' else m.value::text end,
                 ', ' order by m."order")
          from public.commandes_motifs_signalement m where m.parent_id = c.id) as motifs_signalement,
       coalesce(c.nb_rappels, 0)::int as nb_rappels,
       coalesce(c.sms_envoyes, 0)::int as sms_envoyes,
       c.statut::text in ('a_confirmer', 'confirmee', 'non_venu') as active
  from public.commandes c
  left join public.communes cm on cm.id = c.commune_id
  left join public.quartiers qu on qu.id = c.quartier_id
  left join public.relais rl on rl.id = c.relais_id
  left join public.boxes b on b.id = c.box_id
  left join public.referents rf on rf.id = c.referent_id`,
  },
  {
    name: "v_remises",
    description:
      "Faits de remise dépliés (une ligne par fait) : type de remise, origine de l'orientation, durée de l'échange, sujets abordés et orientations proposées.",
    select: `
with remises as (
  select c.id, c.remise_le, c.referent_id, c.commune_id, c.tranche_age::text as tranche_age,
         c.remise_type::text as remise_type, c.remise_origine_orientation::text as origine_orientation,
         c.remise_duree_echange::text as duree_echange
    from public.commandes c
   where c.statut = 'remise' and c.remise_le is not null
), faits as (
  select r.id, 'type' as fait, r.remise_type as valeur from remises r where r.remise_type is not null
  union all
  select r.id, 'origine_orientation', r.origine_orientation from remises r where r.origine_orientation is not null
  union all
  select r.id, 'duree', r.duree_echange from remises r where r.duree_echange is not null
  union all
  select s.parent_id, 'sujet', s.value::text from public.commandes_remise_sujets_abordes s
   where s.parent_id in (select id from remises)
  union all
  select o.parent_id, 'orientation', o.value::text from public.commandes_remise_orientations o
   where o.parent_id in (select id from remises)
)
select r.id as commande_id,
       r.remise_le,
       ${local("r.remise_le")}::date as jour,
       r.referent_id,
       rf.structure as referent,
       cm.nom as commune,
       r.tranche_age,
       f.fait,
       f.valeur,
       case f.fait
         when 'type' then case f.valeur when 'box_commandee' then 'La box commandée'
           when 'autre_box' then 'Une autre box' when 'kit_partiel' then 'Un kit partiel' end
         when 'origine_orientation' then case f.valeur when 'seul' then 'Venu seul'
           when 'pair' then 'Pair éducateur' when 'partenaire' then 'Partenaire'
           when 'etablissement' then 'Établissement scolaire' when 'autre' then 'Autre' end
         when 'duree' then case f.valeur when 'moins_5' then 'Moins de 5 min'
           when '5_15' then '5 à 15 min' when 'plus_15' then 'Plus de 15 min' end
         when 'sujet' then case f.valeur when 'contraception' then 'Contraception'
           when 'ist_depistage' then 'IST et dépistage' when 'consentement' then 'Consentement'
           when 'puberte_corps' then 'Puberté et corps' when 'grossesse' then 'Grossesse'
           when 'violences' then 'Violences' when 'vie_affective' then 'Vie affective'
           when 'autre' then 'Autre' end
         when 'orientation' then case f.valeur when 'aucune' then 'Aucune'
           when 'cegidd' then 'CeGIDD / centre de santé sexuelle' when 'pmi' then 'PMI'
           when 'medecin_sage_femme' then 'Médecin / sage-femme'
           when 'psychologue_mda' then 'Psychologue / Maison des adolescents'
           when 'assistante_sociale' then 'Assistante sociale' when 'association' then 'Association'
           when 'autre' then 'Autre' end
       end as libelle
  from faits f
  join remises r on r.id = f.id
  left join public.referents rf on rf.id = r.referent_id
  left join public.communes cm on cm.id = r.commune_id`,
  },
  {
    name: "v_stocks",
    description:
      "Stock par référent et produit : quantité, seuil d'alerte (paramètre par défaut si vide) et indicateur de stock bas.",
    select: `
select s.referent_id,
       r.structure as referent,
       cm.nom as commune,
       r.actif as referent_actif,
       p.id as produit_id,
       p.nom as produit,
       coalesce(s.quantite, 0)::int as quantite,
       coalesce(s.seuil_alerte::int, ${setting("seuil_stock_bas_par_defaut", 3)}) as seuil,
       coalesce(s.quantite, 0) <= coalesce(s.seuil_alerte::int, ${setting("seuil_stock_bas_par_defaut", 3)}) as stock_bas,
       s.updated_at as mis_a_jour_le
  from public.stocks s
  join public.referents r on r.id = s.referent_id
  join public.produits p on p.id = s.produit_id
  left join public.communes cm on cm.id = r.commune_id`,
  },
  {
    name: "v_referents",
    description:
      "Activité des référents : dernière connexion, créneaux hebdomadaires, commandes en cours, box remises et indicateur d'inactivité.",
    select: `
select r.id as referent_id,
       r.structure as referent,
       r.type_structure::text as type_structure,
       cm.nom as commune,
       coalesce(r.actif, false) as actif,
       r.derniere_connexion_le,
       (select count(*) from public.referents_creneaux k where k._parent_id = r.id)::int as nb_creneaux,
       (select count(*) from public.commandes c where c.referent_id = r.id
           and c.statut in ('a_confirmer', 'confirmee', 'non_venu'))::int as commandes_en_cours,
       (select count(*) from public.commandes c where c.referent_id = r.id and c.statut = 'remise')::int as box_remises,
       (select count(*) from public.commandes c where c.referent_id = r.id and c.statut = 'remise'
           and c.remise_le >= now() - interval '30 days')::int as box_remises_30_jours,
       (select max(c.remise_le) from public.commandes c where c.referent_id = r.id) as derniere_remise_le,
       (select count(*) from public.stocks s where s.referent_id = r.id
           and coalesce(s.quantite, 0) <= coalesce(s.seuil_alerte::int, ${setting("seuil_stock_bas_par_defaut", 3)}))::int as produits_stock_bas,
       (r.derniere_connexion_le is null
         or r.derniere_connexion_le <= now() - make_interval(days => ${setting("delai_referent_inactif_jours", 30)})
         or not exists (select 1 from public.referents_creneaux k where k._parent_id = r.id)) as inactif
  from public.referents r
  left join public.communes cm on cm.id = r.commune_id`,
  },
  {
    name: "v_alertes",
    description:
      "Alertes de pilotage : commande sans réponse après son créneau, stock bas, référent inactif, commande signalée.",
    select: `
select 'commande_sans_reponse'::text as type,
       'haute'::text as gravite,
       'Commande ' || c.code || ' toujours « ' || ${libelleStatut("c.statut::text")} || ' » après son créneau' as libelle,
       c.referent_id,
       rf.structure as referent,
       c.code as commande_code,
       c.creneau_fin as depuis
  from public.commandes c
  left join public.referents rf on rf.id = c.referent_id
 where c.statut in ('confirmee', 'non_venu')
   and c.creneau_fin + make_interval(days => ${setting("delai_alerte_commande_sans_reponse_jours", 2)}) <= now()
union all
select 'stock_bas', case when s.quantite = 0 then 'haute' else 'moyenne' end,
       'Stock bas : ' || s.produit || ' (' || s.quantite || ' restant(s), seuil ' || s.seuil || ')',
       s.referent_id, s.referent, null, s.mis_a_jour_le
  from pilotage.v_stocks s
 where s.stock_bas and s.referent_actif
union all
select 'referent_inactif', 'moyenne',
       case when r.nb_creneaux = 0 then 'Aucun créneau de retrait déclaré'
            when r.derniere_connexion_le is null then 'Ne s''est jamais connecté'
            else 'Pas de connexion depuis plus de ' || ${setting("delai_referent_inactif_jours", 30)} || ' jours' end,
       r.referent_id, r.referent, null, r.derniere_connexion_le
  from pilotage.v_referents r
 where r.actif and r.inactif
union all
select 'commande_signalee', 'haute',
       'Commande ' || c.code || ' signalée' || coalesce(' : ' || c.motifs_signalement, ''),
       c.referent_id, c.referent, c.code, c.cree_le
  from pilotage.v_commandes c
 where c.signalee and (c.active or c.cree_le >= now() - interval '30 days')`,
  },
];

export const VIEW_NAMES: readonly ViewName[] = VIEWS.map((view) => view.name);

const quote = (text: string) => `'${text.replaceAll("'", "''")}'`;

/** DDL that (re)creates the schema and every view; views are dropped first so columns may change. */
export function installViewsSql(): string {
  const drops = [...VIEWS]
    .reverse()
    .map((view) => `drop view if exists ${PILOTAGE_SCHEMA}.${view.name};`);
  const creates = VIEWS.flatMap((view) => [
    `create view ${PILOTAGE_SCHEMA}.${view.name} as ${view.select.trim()};`,
    `comment on view ${PILOTAGE_SCHEMA}.${view.name} is ${quote(view.description)};`,
  ]);
  return [`create schema if not exists ${PILOTAGE_SCHEMA};`, ...drops, ...creates].join("\n");
}

export function dropViewsSql(): string {
  return `drop schema if exists ${PILOTAGE_SCHEMA} cascade;`;
}
