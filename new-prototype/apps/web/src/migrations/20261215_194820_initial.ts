import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_contenus_tranches_age" AS ENUM('11-14', '15-17', '18-24', '25-plus');
  CREATE TYPE "public"."enum_questions_tranches_age" AS ENUM('11-14', '15-17', '18-24', '25-plus');
  CREATE TYPE "public"."enum_questions_type" AS ENUM('oui_non', 'choix');
  CREATE TYPE "public"."enum_questions_bonne_reponse" AS ENUM('oui', 'non');
  CREATE TYPE "public"."enum_lieux_utiles_categorie" AS ENUM('sante_sexuelle', 'depistage', 'ecoute', 'urgence', 'social', 'autre');
  CREATE TYPE "public"."enum_produits_categorie" AS ENUM('preservatif_externe', 'preservatif_interne', 'lubrifiant', 'depistage', 'protection_menstruelle', 'contraception', 'information', 'autre');
  CREATE TYPE "public"."enum_boxes_contenu_langue" AS ENUM('fr', 'nenge');
  CREATE TYPE "public"."enum_boxes_tranches_age" AS ENUM('11-14', '15-17', '18-24');
  CREATE TYPE "public"."enum_boxes_langues_livret" AS ENUM('fr', 'nenge');
  CREATE TYPE "public"."enum_boxes_type" AS ENUM('thematique', 'sur_mesure');
  CREATE TYPE "public"."enum_referents_creneaux_jour" AS ENUM('1', '2', '3', '4', '5', '6', '7');
  CREATE TYPE "public"."enum_referents_type_structure" AS ENUM('sante', 'scolaire', 'association', 'institution', 'autre');
  CREATE TYPE "public"."enum_referents_canal_alerte" AS ENUM('email', 'sms', 'email_sms');
  CREATE TYPE "public"."enum_relais_type" AS ENUM('pair', 'partenaire');
  CREATE TYPE "public"."enum_commandes_motifs_signalement" AS ENUM('ip_repetee', 'numero_insistant', 'session_repetee');
  CREATE TYPE "public"."enum_commandes_remise_sujets_abordes" AS ENUM('contraception', 'ist_depistage', 'consentement', 'puberte_corps', 'grossesse', 'violences', 'vie_affective', 'autre');
  CREATE TYPE "public"."enum_commandes_remise_orientations" AS ENUM('aucune', 'cegidd', 'pmi', 'medecin_sage_femme', 'psychologue_mda', 'assistante_sociale', 'association', 'autre');
  CREATE TYPE "public"."enum_commandes_historique_statut" AS ENUM('a_confirmer', 'confirmee', 'remise', 'non_venu', 'expiree', 'annulee');
  CREATE TYPE "public"."enum_commandes_historique_acteur" AS ENUM('jeune', 'referent', 'equipe', 'systeme');
  CREATE TYPE "public"."enum_commandes_statut" AS ENUM('a_confirmer', 'confirmee', 'remise', 'non_venu', 'expiree', 'annulee');
  CREATE TYPE "public"."enum_commandes_langue_livret" AS ENUM('fr', 'nenge');
  CREATE TYPE "public"."enum_commandes_tranche_age" AS ENUM('11-14', '15-17', '18-24', '25-plus');
  CREATE TYPE "public"."enum_commandes_origine" AS ENUM('seul', 'pair', 'partenaire');
  CREATE TYPE "public"."enum_commandes_annulee_par" AS ENUM('jeune', 'referent', 'equipe', 'systeme');
  CREATE TYPE "public"."enum_commandes_remise_type" AS ENUM('box_commandee', 'autre_box', 'kit_partiel');
  CREATE TYPE "public"."enum_commandes_remise_origine_orientation" AS ENUM('seul', 'pair', 'partenaire', 'etablissement', 'autre');
  CREATE TYPE "public"."enum_commandes_remise_duree_echange" AS ENUM('moins_5', '5_15', 'plus_15');
  CREATE TYPE "public"."enum_avis_motif" AS ENUM('pas_compris', 'reponse_incorrecte', 'faute', 'autre');
  CREATE TYPE "public"."enum_avis_tranche_age" AS ENUM('11-14', '15-17', '18-24', '25-plus');
  CREATE TYPE "public"."enum_messages_canal" AS ENUM('sms', 'email');
  CREATE TYPE "public"."enum_messages_gabarit" AS ENUM('lien_confirmation', 'commande_confirmee', 'rappel_veille', 'alerte_referent', 'commande_annulee', 'commande_reprogrammee');
  CREATE TYPE "public"."enum_messages_statut" AS ENUM('envoye', 'echec', 'simule');
  CREATE TYPE "public"."enum_evenements_type" AS ENUM('session_creee', 'age_renseigne', 'quiz_commence', 'reponse_quiz', 'quiz_termine', 'commande_creee', 'commande_confirmee', 'commande_remise', 'commande_non_venu', 'commande_expiree', 'commande_annulee', 'referent_connexion', 'rappel_effectue');
  CREATE TYPE "public"."enum_evenements_tranche_age" AS ENUM('11-14', '15-17', '18-24', '25-plus');
  CREATE TYPE "public"."enum_evenements_origine" AS ENUM('seul', 'pair', 'partenaire');
  CREATE TYPE "public"."enum_sessions_jeunes_tranche_age" AS ENUM('11-14', '15-17', '18-24', '25-plus');
  CREATE TYPE "public"."enum_sessions_jeunes_origine" AS ENUM('seul', 'pair', 'partenaire');
  CREATE TYPE "public"."enum_users_role" AS ENUM('admin', 'contenu', 'pilotage');
  CREATE TABLE "themes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"titre" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"description" varchar,
  	"image_id" integer,
  	"audio_id" integer,
  	"ordre" numeric,
  	"quiz_actif" boolean DEFAULT true,
  	"publie" boolean DEFAULT true,
  	"legacy_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "contenus_tranches_age" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_contenus_tranches_age",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "contenus" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"titre" varchar NOT NULL,
  	"texte" jsonb NOT NULL,
  	"lien_externe" varchar,
  	"image_id" integer,
  	"audio_id" integer,
  	"theme_id" integer NOT NULL,
  	"ordre" numeric,
  	"publie" boolean DEFAULT true,
  	"legacy_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "questions_reponses" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"libelle" varchar,
  	"correcte" boolean DEFAULT false,
  	"neutre" boolean DEFAULT false
  );
  
  CREATE TABLE "questions_tranches_age" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_questions_tranches_age",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "questions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"enonce" varchar NOT NULL,
  	"theme_id" integer NOT NULL,
  	"type" "enum_questions_type" DEFAULT 'oui_non' NOT NULL,
  	"bonne_reponse" "enum_questions_bonne_reponse",
  	"explication" varchar NOT NULL,
  	"contenu_lie_id" integer,
  	"image_id" integer,
  	"audio_question_id" integer,
  	"audio_reponse_id" integer,
  	"actif" boolean DEFAULT true,
  	"legacy_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar NOT NULL,
  	"titre" varchar NOT NULL,
  	"contenu" jsonb NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "lieux_utiles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nom" varchar NOT NULL,
  	"categorie" "enum_lieux_utiles_categorie",
  	"commune_id" integer,
  	"adresse" varchar,
  	"telephone" varchar,
  	"horaires" varchar,
  	"description" varchar,
  	"url" varchar,
  	"actif" boolean DEFAULT true,
  	"ordre" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_thumbnail_url" varchar,
  	"sizes_thumbnail_width" numeric,
  	"sizes_thumbnail_height" numeric,
  	"sizes_thumbnail_mime_type" varchar,
  	"sizes_thumbnail_filesize" numeric,
  	"sizes_thumbnail_filename" varchar,
  	"sizes_card_url" varchar,
  	"sizes_card_width" numeric,
  	"sizes_card_height" numeric,
  	"sizes_card_mime_type" varchar,
  	"sizes_card_filesize" numeric,
  	"sizes_card_filename" varchar
  );
  
  CREATE TABLE "produits" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nom" varchar NOT NULL,
  	"description" varchar,
  	"image_id" integer,
  	"categorie" "enum_produits_categorie",
  	"disponible_sur_mesure" boolean DEFAULT false,
  	"actif" boolean DEFAULT true,
  	"ordre" numeric,
  	"legacy_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "boxes_contenu" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"produit_id" integer,
  	"quantite" numeric DEFAULT 1,
  	"langue" "enum_boxes_contenu_langue"
  );
  
  CREATE TABLE "boxes_tranches_age" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_boxes_tranches_age",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "boxes_langues_livret" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_boxes_langues_livret",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "boxes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"titre" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"description" varchar,
  	"image_id" integer,
  	"type" "enum_boxes_type" DEFAULT 'thematique' NOT NULL,
  	"theme_id" integer,
  	"nb_produits_au_choix" numeric DEFAULT 4,
  	"max_par_produit" numeric DEFAULT 2,
  	"actif" boolean DEFAULT true,
  	"ordre" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "stocks" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"referent_id" integer NOT NULL,
  	"produit_id" integer NOT NULL,
  	"quantite" numeric DEFAULT 0 NOT NULL,
  	"seuil_alerte" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "referents_creneaux" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"jour" "enum_referents_creneaux_jour" NOT NULL,
  	"debut" varchar NOT NULL,
  	"fin" varchar NOT NULL,
  	"capacite" numeric NOT NULL
  );
  
  CREATE TABLE "referents_fermetures" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"du" timestamp(3) with time zone NOT NULL,
  	"au" timestamp(3) with time zone NOT NULL,
  	"motif" varchar
  );
  
  CREATE TABLE "referents_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "referents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"structure" varchar NOT NULL,
  	"nom_contact" varchar,
  	"type_structure" "enum_referents_type_structure",
  	"reserve_aux_eleves" boolean DEFAULT false,
  	"commune_id" integer NOT NULL,
  	"adresse" varchar,
  	"horaires" varchar,
  	"telephone_alerte" varchar,
  	"canal_alerte" "enum_referents_canal_alerte" DEFAULT 'email',
  	"actif" boolean DEFAULT true,
  	"derniere_connexion_le" timestamp(3) with time zone,
  	"forme_le" timestamp(3) with time zone,
  	"notes_internes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "communes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nom" varchar NOT NULL,
  	"code_postal" varchar,
  	"ordre" numeric,
  	"ouverte_aux_commandes" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "quartiers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nom" varchar NOT NULL,
  	"commune_id" integer NOT NULL,
  	"ordre" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "relais" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nom" varchar NOT NULL,
  	"type" "enum_relais_type" NOT NULL,
  	"code" varchar NOT NULL,
  	"actif" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "commandes_produits_choisis" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"produit_id" integer NOT NULL,
  	"quantite" numeric NOT NULL
  );
  
  CREATE TABLE "commandes_motifs_signalement" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_commandes_motifs_signalement",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "commandes_remise_produits_remis" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"produit_id" integer NOT NULL,
  	"quantite" numeric NOT NULL
  );
  
  CREATE TABLE "commandes_remise_sujets_abordes" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_commandes_remise_sujets_abordes",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "commandes_remise_orientations" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_commandes_remise_orientations",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "commandes_historique" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"date" timestamp(3) with time zone NOT NULL,
  	"statut" "enum_commandes_historique_statut" NOT NULL,
  	"acteur" "enum_commandes_historique_acteur" NOT NULL,
  	"detail" varchar
  );
  
  CREATE TABLE "commandes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"statut" "enum_commandes_statut" DEFAULT 'a_confirmer' NOT NULL,
  	"box_id" integer NOT NULL,
  	"langue_livret" "enum_commandes_langue_livret",
  	"referent_id" integer NOT NULL,
  	"creneau_debut" timestamp(3) with time zone NOT NULL,
  	"creneau_fin" timestamp(3) with time zone NOT NULL,
  	"prenom" varchar,
  	"telephone" varchar,
  	"telephone_hash" varchar NOT NULL,
  	"tranche_age" "enum_commandes_tranche_age" NOT NULL,
  	"commune_id" integer NOT NULL,
  	"quartier_id" integer,
  	"origine" "enum_commandes_origine",
  	"relais_id" integer,
  	"session_id" integer,
  	"points_depenses" numeric,
  	"consentement_sms" boolean,
  	"jeton_hash" varchar,
  	"jeton_expire_le" timestamp(3) with time zone,
  	"sms_envoyes" numeric DEFAULT 0,
  	"confirmee_le" timestamp(3) with time zone,
  	"alerte_referent_le" timestamp(3) with time zone,
  	"rappel_envoye_le" timestamp(3) with time zone,
  	"remise_le" timestamp(3) with time zone,
  	"non_venu_le" timestamp(3) with time zone,
  	"expiree_le" timestamp(3) with time zone,
  	"annulee_le" timestamp(3) with time zone,
  	"annulee_par" "enum_commandes_annulee_par",
  	"annulation_motif" varchar,
  	"nb_rappels" numeric DEFAULT 0,
  	"dernier_rappel_le" timestamp(3) with time zone,
  	"empreinte_ip" varchar,
  	"signalee" boolean DEFAULT false,
  	"donnees_effacees_le" timestamp(3) with time zone,
  	"remise_type" "enum_commandes_remise_type",
  	"remise_box_remise_id" integer,
  	"remise_origine_orientation" "enum_commandes_remise_origine_orientation",
  	"remise_duree_echange" "enum_commandes_remise_duree_echange",
  	"remise_note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "avis" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"question_id" integer NOT NULL,
  	"motif" "enum_avis_motif" NOT NULL,
  	"commentaire" varchar,
  	"tranche_age" "enum_avis_tranche_age",
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"canal" "enum_messages_canal" NOT NULL,
  	"gabarit" "enum_messages_gabarit" NOT NULL,
  	"destinataire_masque" varchar,
  	"statut" "enum_messages_statut" NOT NULL,
  	"erreur" varchar,
  	"commande_id" integer,
  	"referent_id" integer,
  	"corps" varchar,
  	"id_fournisseur" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "evenements" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"type" "enum_evenements_type" NOT NULL,
  	"session" varchar,
  	"theme_id" integer,
  	"question_id" integer,
  	"correcte" boolean,
  	"tranche_age" "enum_evenements_tranche_age",
  	"origine" "enum_evenements_origine",
  	"commune_id" integer,
  	"referent_id" integer,
  	"box_id" integer,
  	"valeur" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "sessions_jeunes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"jeton_hash" varchar NOT NULL,
  	"points" numeric DEFAULT 0,
  	"tranche_age" "enum_sessions_jeunes_tranche_age",
  	"origine" "enum_sessions_jeunes_origine" DEFAULT 'seul',
  	"relais_id" integer,
  	"quiz_termines" numeric DEFAULT 0,
  	"quiz_en_cours" jsonb,
  	"derniere_activite_le" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "sessions_jeunes_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"themes_id" integer
  );
  
  CREATE TABLE "limites_debit" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"cle" varchar NOT NULL,
  	"fenetre_debut" timestamp(3) with time zone NOT NULL,
  	"compteur" numeric DEFAULT 0 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nom" varchar NOT NULL,
  	"role" "enum_users_role" DEFAULT 'pilotage' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"themes_id" integer,
  	"contenus_id" integer,
  	"questions_id" integer,
  	"pages_id" integer,
  	"lieux_utiles_id" integer,
  	"media_id" integer,
  	"produits_id" integer,
  	"boxes_id" integer,
  	"stocks_id" integer,
  	"referents_id" integer,
  	"communes_id" integer,
  	"quartiers_id" integer,
  	"relais_id" integer,
  	"commandes_id" integer,
  	"avis_id" integer,
  	"messages_id" integer,
  	"evenements_id" integer,
  	"sessions_jeunes_id" integer,
  	"limites_debit_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"referents_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "accueil_diapositives" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"titre" varchar NOT NULL,
  	"texte" varchar NOT NULL,
  	"image_id" integer
  );
  
  CREATE TABLE "accueil" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"titre_accueil" varchar,
  	"intro_accueil" varchar,
  	"mention_institutionnelle" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "parametres" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"commandes_ouvertes" boolean DEFAULT true,
  	"message_commandes_fermees" varchar DEFAULT 'Les commandes de box sont momentanément fermées. Reviens bientôt !',
  	"seuil_points_commande" numeric DEFAULT 1000 NOT NULL,
  	"delai_entre_commandes_jours" numeric DEFAULT 7 NOT NULL,
  	"horizon_creneaux_jours" numeric DEFAULT 14 NOT NULL,
  	"delai_min_avant_creneau_heures" numeric DEFAULT 12 NOT NULL,
  	"capacite_creneau_par_defaut" numeric DEFAULT 5 NOT NULL,
  	"delai_expiration_jours" numeric DEFAULT 7 NOT NULL,
  	"points_bonne_reponse" numeric DEFAULT 100 NOT NULL,
  	"points_reponse_neutre" numeric DEFAULT 30 NOT NULL,
  	"points_mauvaise_reponse" numeric DEFAULT 25 NOT NULL,
  	"nb_questions_par_quiz" numeric DEFAULT 10 NOT NULL,
  	"validite_lien_sms_minutes" numeric DEFAULT 30 NOT NULL,
  	"max_sms_par_numero_par_jour" numeric DEFAULT 3 NOT NULL,
  	"max_commandes_par_ip_par_jour" numeric DEFAULT 5 NOT NULL,
  	"rappel_veille_actif" boolean DEFAULT true,
  	"duree_conservation_empreinte_jours" numeric DEFAULT 365 NOT NULL,
  	"seuil_stock_bas_par_defaut" numeric DEFAULT 3 NOT NULL,
  	"delai_alerte_commande_sans_reponse_jours" numeric DEFAULT 2 NOT NULL,
  	"delai_referent_inactif_jours" numeric DEFAULT 30 NOT NULL,
  	"email_contact" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "themes" ADD CONSTRAINT "themes_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "themes" ADD CONSTRAINT "themes_audio_id_media_id_fk" FOREIGN KEY ("audio_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "contenus_tranches_age" ADD CONSTRAINT "contenus_tranches_age_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."contenus"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "contenus" ADD CONSTRAINT "contenus_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "contenus" ADD CONSTRAINT "contenus_audio_id_media_id_fk" FOREIGN KEY ("audio_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "contenus" ADD CONSTRAINT "contenus_theme_id_themes_id_fk" FOREIGN KEY ("theme_id") REFERENCES "public"."themes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "questions_reponses" ADD CONSTRAINT "questions_reponses_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "questions_tranches_age" ADD CONSTRAINT "questions_tranches_age_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "questions" ADD CONSTRAINT "questions_theme_id_themes_id_fk" FOREIGN KEY ("theme_id") REFERENCES "public"."themes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "questions" ADD CONSTRAINT "questions_contenu_lie_id_contenus_id_fk" FOREIGN KEY ("contenu_lie_id") REFERENCES "public"."contenus"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "questions" ADD CONSTRAINT "questions_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "questions" ADD CONSTRAINT "questions_audio_question_id_media_id_fk" FOREIGN KEY ("audio_question_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "questions" ADD CONSTRAINT "questions_audio_reponse_id_media_id_fk" FOREIGN KEY ("audio_reponse_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "lieux_utiles" ADD CONSTRAINT "lieux_utiles_commune_id_communes_id_fk" FOREIGN KEY ("commune_id") REFERENCES "public"."communes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "produits" ADD CONSTRAINT "produits_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "boxes_contenu" ADD CONSTRAINT "boxes_contenu_produit_id_produits_id_fk" FOREIGN KEY ("produit_id") REFERENCES "public"."produits"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "boxes_contenu" ADD CONSTRAINT "boxes_contenu_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."boxes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "boxes_tranches_age" ADD CONSTRAINT "boxes_tranches_age_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."boxes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "boxes_langues_livret" ADD CONSTRAINT "boxes_langues_livret_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."boxes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "boxes" ADD CONSTRAINT "boxes_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "boxes" ADD CONSTRAINT "boxes_theme_id_themes_id_fk" FOREIGN KEY ("theme_id") REFERENCES "public"."themes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stocks" ADD CONSTRAINT "stocks_referent_id_referents_id_fk" FOREIGN KEY ("referent_id") REFERENCES "public"."referents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stocks" ADD CONSTRAINT "stocks_produit_id_produits_id_fk" FOREIGN KEY ("produit_id") REFERENCES "public"."produits"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "referents_creneaux" ADD CONSTRAINT "referents_creneaux_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."referents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "referents_fermetures" ADD CONSTRAINT "referents_fermetures_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."referents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "referents_sessions" ADD CONSTRAINT "referents_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."referents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "referents" ADD CONSTRAINT "referents_commune_id_communes_id_fk" FOREIGN KEY ("commune_id") REFERENCES "public"."communes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "quartiers" ADD CONSTRAINT "quartiers_commune_id_communes_id_fk" FOREIGN KEY ("commune_id") REFERENCES "public"."communes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "commandes_produits_choisis" ADD CONSTRAINT "commandes_produits_choisis_produit_id_produits_id_fk" FOREIGN KEY ("produit_id") REFERENCES "public"."produits"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "commandes_produits_choisis" ADD CONSTRAINT "commandes_produits_choisis_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."commandes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "commandes_motifs_signalement" ADD CONSTRAINT "commandes_motifs_signalement_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."commandes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "commandes_remise_produits_remis" ADD CONSTRAINT "commandes_remise_produits_remis_produit_id_produits_id_fk" FOREIGN KEY ("produit_id") REFERENCES "public"."produits"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "commandes_remise_produits_remis" ADD CONSTRAINT "commandes_remise_produits_remis_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."commandes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "commandes_remise_sujets_abordes" ADD CONSTRAINT "commandes_remise_sujets_abordes_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."commandes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "commandes_remise_orientations" ADD CONSTRAINT "commandes_remise_orientations_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."commandes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "commandes_historique" ADD CONSTRAINT "commandes_historique_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."commandes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "commandes" ADD CONSTRAINT "commandes_box_id_boxes_id_fk" FOREIGN KEY ("box_id") REFERENCES "public"."boxes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "commandes" ADD CONSTRAINT "commandes_referent_id_referents_id_fk" FOREIGN KEY ("referent_id") REFERENCES "public"."referents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "commandes" ADD CONSTRAINT "commandes_commune_id_communes_id_fk" FOREIGN KEY ("commune_id") REFERENCES "public"."communes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "commandes" ADD CONSTRAINT "commandes_quartier_id_quartiers_id_fk" FOREIGN KEY ("quartier_id") REFERENCES "public"."quartiers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "commandes" ADD CONSTRAINT "commandes_relais_id_relais_id_fk" FOREIGN KEY ("relais_id") REFERENCES "public"."relais"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "commandes" ADD CONSTRAINT "commandes_session_id_sessions_jeunes_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions_jeunes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "commandes" ADD CONSTRAINT "commandes_remise_box_remise_id_boxes_id_fk" FOREIGN KEY ("remise_box_remise_id") REFERENCES "public"."boxes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "avis" ADD CONSTRAINT "avis_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "messages" ADD CONSTRAINT "messages_commande_id_commandes_id_fk" FOREIGN KEY ("commande_id") REFERENCES "public"."commandes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "messages" ADD CONSTRAINT "messages_referent_id_referents_id_fk" FOREIGN KEY ("referent_id") REFERENCES "public"."referents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "evenements" ADD CONSTRAINT "evenements_theme_id_themes_id_fk" FOREIGN KEY ("theme_id") REFERENCES "public"."themes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "evenements" ADD CONSTRAINT "evenements_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "evenements" ADD CONSTRAINT "evenements_commune_id_communes_id_fk" FOREIGN KEY ("commune_id") REFERENCES "public"."communes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "evenements" ADD CONSTRAINT "evenements_referent_id_referents_id_fk" FOREIGN KEY ("referent_id") REFERENCES "public"."referents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "evenements" ADD CONSTRAINT "evenements_box_id_boxes_id_fk" FOREIGN KEY ("box_id") REFERENCES "public"."boxes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "sessions_jeunes" ADD CONSTRAINT "sessions_jeunes_relais_id_relais_id_fk" FOREIGN KEY ("relais_id") REFERENCES "public"."relais"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "sessions_jeunes_rels" ADD CONSTRAINT "sessions_jeunes_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."sessions_jeunes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sessions_jeunes_rels" ADD CONSTRAINT "sessions_jeunes_rels_themes_fk" FOREIGN KEY ("themes_id") REFERENCES "public"."themes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_themes_fk" FOREIGN KEY ("themes_id") REFERENCES "public"."themes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_contenus_fk" FOREIGN KEY ("contenus_id") REFERENCES "public"."contenus"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_questions_fk" FOREIGN KEY ("questions_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_lieux_utiles_fk" FOREIGN KEY ("lieux_utiles_id") REFERENCES "public"."lieux_utiles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_produits_fk" FOREIGN KEY ("produits_id") REFERENCES "public"."produits"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_boxes_fk" FOREIGN KEY ("boxes_id") REFERENCES "public"."boxes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stocks_fk" FOREIGN KEY ("stocks_id") REFERENCES "public"."stocks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_referents_fk" FOREIGN KEY ("referents_id") REFERENCES "public"."referents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_communes_fk" FOREIGN KEY ("communes_id") REFERENCES "public"."communes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_quartiers_fk" FOREIGN KEY ("quartiers_id") REFERENCES "public"."quartiers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_relais_fk" FOREIGN KEY ("relais_id") REFERENCES "public"."relais"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_commandes_fk" FOREIGN KEY ("commandes_id") REFERENCES "public"."commandes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_avis_fk" FOREIGN KEY ("avis_id") REFERENCES "public"."avis"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_messages_fk" FOREIGN KEY ("messages_id") REFERENCES "public"."messages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_evenements_fk" FOREIGN KEY ("evenements_id") REFERENCES "public"."evenements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sessions_jeunes_fk" FOREIGN KEY ("sessions_jeunes_id") REFERENCES "public"."sessions_jeunes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_limites_debit_fk" FOREIGN KEY ("limites_debit_id") REFERENCES "public"."limites_debit"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_referents_fk" FOREIGN KEY ("referents_id") REFERENCES "public"."referents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "accueil_diapositives" ADD CONSTRAINT "accueil_diapositives_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "accueil_diapositives" ADD CONSTRAINT "accueil_diapositives_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."accueil"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "themes_slug_idx" ON "themes" USING btree ("slug");
  CREATE INDEX "themes_image_idx" ON "themes" USING btree ("image_id");
  CREATE INDEX "themes_audio_idx" ON "themes" USING btree ("audio_id");
  CREATE UNIQUE INDEX "themes_legacy_id_idx" ON "themes" USING btree ("legacy_id");
  CREATE INDEX "themes_updated_at_idx" ON "themes" USING btree ("updated_at");
  CREATE INDEX "themes_created_at_idx" ON "themes" USING btree ("created_at");
  CREATE INDEX "contenus_tranches_age_order_idx" ON "contenus_tranches_age" USING btree ("order");
  CREATE INDEX "contenus_tranches_age_parent_idx" ON "contenus_tranches_age" USING btree ("parent_id");
  CREATE INDEX "contenus_image_idx" ON "contenus" USING btree ("image_id");
  CREATE INDEX "contenus_audio_idx" ON "contenus" USING btree ("audio_id");
  CREATE INDEX "contenus_theme_idx" ON "contenus" USING btree ("theme_id");
  CREATE UNIQUE INDEX "contenus_legacy_id_idx" ON "contenus" USING btree ("legacy_id");
  CREATE INDEX "contenus_updated_at_idx" ON "contenus" USING btree ("updated_at");
  CREATE INDEX "contenus_created_at_idx" ON "contenus" USING btree ("created_at");
  CREATE INDEX "questions_reponses_order_idx" ON "questions_reponses" USING btree ("_order");
  CREATE INDEX "questions_reponses_parent_id_idx" ON "questions_reponses" USING btree ("_parent_id");
  CREATE INDEX "questions_tranches_age_order_idx" ON "questions_tranches_age" USING btree ("order");
  CREATE INDEX "questions_tranches_age_parent_idx" ON "questions_tranches_age" USING btree ("parent_id");
  CREATE INDEX "questions_theme_idx" ON "questions" USING btree ("theme_id");
  CREATE INDEX "questions_contenu_lie_idx" ON "questions" USING btree ("contenu_lie_id");
  CREATE INDEX "questions_image_idx" ON "questions" USING btree ("image_id");
  CREATE INDEX "questions_audio_question_idx" ON "questions" USING btree ("audio_question_id");
  CREATE INDEX "questions_audio_reponse_idx" ON "questions" USING btree ("audio_reponse_id");
  CREATE UNIQUE INDEX "questions_legacy_id_idx" ON "questions" USING btree ("legacy_id");
  CREATE INDEX "questions_updated_at_idx" ON "questions" USING btree ("updated_at");
  CREATE INDEX "questions_created_at_idx" ON "questions" USING btree ("created_at");
  CREATE UNIQUE INDEX "pages_slug_idx" ON "pages" USING btree ("slug");
  CREATE INDEX "pages_updated_at_idx" ON "pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "pages" USING btree ("created_at");
  CREATE INDEX "lieux_utiles_commune_idx" ON "lieux_utiles" USING btree ("commune_id");
  CREATE INDEX "lieux_utiles_updated_at_idx" ON "lieux_utiles" USING btree ("updated_at");
  CREATE INDEX "lieux_utiles_created_at_idx" ON "lieux_utiles" USING btree ("created_at");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE INDEX "media_sizes_thumbnail_sizes_thumbnail_filename_idx" ON "media" USING btree ("sizes_thumbnail_filename");
  CREATE INDEX "media_sizes_card_sizes_card_filename_idx" ON "media" USING btree ("sizes_card_filename");
  CREATE INDEX "produits_image_idx" ON "produits" USING btree ("image_id");
  CREATE UNIQUE INDEX "produits_legacy_id_idx" ON "produits" USING btree ("legacy_id");
  CREATE INDEX "produits_updated_at_idx" ON "produits" USING btree ("updated_at");
  CREATE INDEX "produits_created_at_idx" ON "produits" USING btree ("created_at");
  CREATE INDEX "boxes_contenu_order_idx" ON "boxes_contenu" USING btree ("_order");
  CREATE INDEX "boxes_contenu_parent_id_idx" ON "boxes_contenu" USING btree ("_parent_id");
  CREATE INDEX "boxes_contenu_produit_idx" ON "boxes_contenu" USING btree ("produit_id");
  CREATE INDEX "boxes_tranches_age_order_idx" ON "boxes_tranches_age" USING btree ("order");
  CREATE INDEX "boxes_tranches_age_parent_idx" ON "boxes_tranches_age" USING btree ("parent_id");
  CREATE INDEX "boxes_langues_livret_order_idx" ON "boxes_langues_livret" USING btree ("order");
  CREATE INDEX "boxes_langues_livret_parent_idx" ON "boxes_langues_livret" USING btree ("parent_id");
  CREATE UNIQUE INDEX "boxes_slug_idx" ON "boxes" USING btree ("slug");
  CREATE INDEX "boxes_image_idx" ON "boxes" USING btree ("image_id");
  CREATE INDEX "boxes_theme_idx" ON "boxes" USING btree ("theme_id");
  CREATE INDEX "boxes_updated_at_idx" ON "boxes" USING btree ("updated_at");
  CREATE INDEX "boxes_created_at_idx" ON "boxes" USING btree ("created_at");
  CREATE INDEX "stocks_referent_idx" ON "stocks" USING btree ("referent_id");
  CREATE INDEX "stocks_produit_idx" ON "stocks" USING btree ("produit_id");
  CREATE INDEX "stocks_updated_at_idx" ON "stocks" USING btree ("updated_at");
  CREATE INDEX "stocks_created_at_idx" ON "stocks" USING btree ("created_at");
  CREATE UNIQUE INDEX "stocks_referent_produit" ON "stocks" USING btree ("referent_id","produit_id");
  CREATE INDEX "referents_creneaux_order_idx" ON "referents_creneaux" USING btree ("_order");
  CREATE INDEX "referents_creneaux_parent_id_idx" ON "referents_creneaux" USING btree ("_parent_id");
  CREATE INDEX "referents_fermetures_order_idx" ON "referents_fermetures" USING btree ("_order");
  CREATE INDEX "referents_fermetures_parent_id_idx" ON "referents_fermetures" USING btree ("_parent_id");
  CREATE INDEX "referents_sessions_order_idx" ON "referents_sessions" USING btree ("_order");
  CREATE INDEX "referents_sessions_parent_id_idx" ON "referents_sessions" USING btree ("_parent_id");
  CREATE INDEX "referents_commune_idx" ON "referents" USING btree ("commune_id");
  CREATE INDEX "referents_updated_at_idx" ON "referents" USING btree ("updated_at");
  CREATE INDEX "referents_created_at_idx" ON "referents" USING btree ("created_at");
  CREATE UNIQUE INDEX "referents_email_idx" ON "referents" USING btree ("email");
  CREATE UNIQUE INDEX "communes_nom_idx" ON "communes" USING btree ("nom");
  CREATE INDEX "communes_updated_at_idx" ON "communes" USING btree ("updated_at");
  CREATE INDEX "communes_created_at_idx" ON "communes" USING btree ("created_at");
  CREATE INDEX "quartiers_commune_idx" ON "quartiers" USING btree ("commune_id");
  CREATE INDEX "quartiers_updated_at_idx" ON "quartiers" USING btree ("updated_at");
  CREATE INDEX "quartiers_created_at_idx" ON "quartiers" USING btree ("created_at");
  CREATE UNIQUE INDEX "relais_code_idx" ON "relais" USING btree ("code");
  CREATE INDEX "relais_updated_at_idx" ON "relais" USING btree ("updated_at");
  CREATE INDEX "relais_created_at_idx" ON "relais" USING btree ("created_at");
  CREATE INDEX "commandes_produits_choisis_order_idx" ON "commandes_produits_choisis" USING btree ("_order");
  CREATE INDEX "commandes_produits_choisis_parent_id_idx" ON "commandes_produits_choisis" USING btree ("_parent_id");
  CREATE INDEX "commandes_produits_choisis_produit_idx" ON "commandes_produits_choisis" USING btree ("produit_id");
  CREATE INDEX "commandes_motifs_signalement_order_idx" ON "commandes_motifs_signalement" USING btree ("order");
  CREATE INDEX "commandes_motifs_signalement_parent_idx" ON "commandes_motifs_signalement" USING btree ("parent_id");
  CREATE INDEX "commandes_remise_produits_remis_order_idx" ON "commandes_remise_produits_remis" USING btree ("_order");
  CREATE INDEX "commandes_remise_produits_remis_parent_id_idx" ON "commandes_remise_produits_remis" USING btree ("_parent_id");
  CREATE INDEX "commandes_remise_produits_remis_produit_idx" ON "commandes_remise_produits_remis" USING btree ("produit_id");
  CREATE INDEX "commandes_remise_sujets_abordes_order_idx" ON "commandes_remise_sujets_abordes" USING btree ("order");
  CREATE INDEX "commandes_remise_sujets_abordes_parent_idx" ON "commandes_remise_sujets_abordes" USING btree ("parent_id");
  CREATE INDEX "commandes_remise_orientations_order_idx" ON "commandes_remise_orientations" USING btree ("order");
  CREATE INDEX "commandes_remise_orientations_parent_idx" ON "commandes_remise_orientations" USING btree ("parent_id");
  CREATE INDEX "commandes_historique_order_idx" ON "commandes_historique" USING btree ("_order");
  CREATE INDEX "commandes_historique_parent_id_idx" ON "commandes_historique" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "commandes_code_idx" ON "commandes" USING btree ("code");
  CREATE INDEX "commandes_statut_idx" ON "commandes" USING btree ("statut");
  CREATE INDEX "commandes_box_idx" ON "commandes" USING btree ("box_id");
  CREATE INDEX "commandes_referent_idx" ON "commandes" USING btree ("referent_id");
  CREATE INDEX "commandes_telephone_hash_idx" ON "commandes" USING btree ("telephone_hash");
  CREATE INDEX "commandes_commune_idx" ON "commandes" USING btree ("commune_id");
  CREATE INDEX "commandes_quartier_idx" ON "commandes" USING btree ("quartier_id");
  CREATE INDEX "commandes_relais_idx" ON "commandes" USING btree ("relais_id");
  CREATE INDEX "commandes_session_idx" ON "commandes" USING btree ("session_id");
  CREATE INDEX "commandes_jeton_hash_idx" ON "commandes" USING btree ("jeton_hash");
  CREATE INDEX "commandes_remise_remise_box_remise_idx" ON "commandes" USING btree ("remise_box_remise_id");
  CREATE INDEX "commandes_updated_at_idx" ON "commandes" USING btree ("updated_at");
  CREATE INDEX "commandes_created_at_idx" ON "commandes" USING btree ("created_at");
  CREATE UNIQUE INDEX "commandes_une_active_par_numero" ON "commandes" USING btree ("telephone_hash") WHERE "commandes"."statut" in ('a_confirmer', 'confirmee', 'non_venu');
  CREATE INDEX "commandes_referent_creneau_idx" ON "commandes" USING btree ("referent_id","creneau_debut");
  CREATE INDEX "avis_question_idx" ON "avis" USING btree ("question_id");
  CREATE INDEX "avis_updated_at_idx" ON "avis" USING btree ("updated_at");
  CREATE INDEX "avis_created_at_idx" ON "avis" USING btree ("created_at");
  CREATE INDEX "messages_commande_idx" ON "messages" USING btree ("commande_id");
  CREATE INDEX "messages_referent_idx" ON "messages" USING btree ("referent_id");
  CREATE INDEX "messages_updated_at_idx" ON "messages" USING btree ("updated_at");
  CREATE INDEX "messages_created_at_idx" ON "messages" USING btree ("created_at");
  CREATE INDEX "evenements_theme_idx" ON "evenements" USING btree ("theme_id");
  CREATE INDEX "evenements_question_idx" ON "evenements" USING btree ("question_id");
  CREATE INDEX "evenements_commune_idx" ON "evenements" USING btree ("commune_id");
  CREATE INDEX "evenements_referent_idx" ON "evenements" USING btree ("referent_id");
  CREATE INDEX "evenements_box_idx" ON "evenements" USING btree ("box_id");
  CREATE INDEX "evenements_updated_at_idx" ON "evenements" USING btree ("updated_at");
  CREATE INDEX "evenements_created_at_idx" ON "evenements" USING btree ("created_at");
  CREATE INDEX "evenements_type_created_at_idx" ON "evenements" USING btree ("type","created_at");
  CREATE UNIQUE INDEX "sessions_jeunes_jeton_hash_idx" ON "sessions_jeunes" USING btree ("jeton_hash");
  CREATE INDEX "sessions_jeunes_relais_idx" ON "sessions_jeunes" USING btree ("relais_id");
  CREATE INDEX "sessions_jeunes_derniere_activite_le_idx" ON "sessions_jeunes" USING btree ("derniere_activite_le");
  CREATE INDEX "sessions_jeunes_updated_at_idx" ON "sessions_jeunes" USING btree ("updated_at");
  CREATE INDEX "sessions_jeunes_created_at_idx" ON "sessions_jeunes" USING btree ("created_at");
  CREATE INDEX "sessions_jeunes_rels_order_idx" ON "sessions_jeunes_rels" USING btree ("order");
  CREATE INDEX "sessions_jeunes_rels_parent_idx" ON "sessions_jeunes_rels" USING btree ("parent_id");
  CREATE INDEX "sessions_jeunes_rels_path_idx" ON "sessions_jeunes_rels" USING btree ("path");
  CREATE INDEX "sessions_jeunes_rels_themes_id_idx" ON "sessions_jeunes_rels" USING btree ("themes_id");
  CREATE UNIQUE INDEX "limites_debit_cle_idx" ON "limites_debit" USING btree ("cle");
  CREATE INDEX "limites_debit_updated_at_idx" ON "limites_debit" USING btree ("updated_at");
  CREATE INDEX "limites_debit_created_at_idx" ON "limites_debit" USING btree ("created_at");
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_themes_id_idx" ON "payload_locked_documents_rels" USING btree ("themes_id");
  CREATE INDEX "payload_locked_documents_rels_contenus_id_idx" ON "payload_locked_documents_rels" USING btree ("contenus_id");
  CREATE INDEX "payload_locked_documents_rels_questions_id_idx" ON "payload_locked_documents_rels" USING btree ("questions_id");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_lieux_utiles_id_idx" ON "payload_locked_documents_rels" USING btree ("lieux_utiles_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_produits_id_idx" ON "payload_locked_documents_rels" USING btree ("produits_id");
  CREATE INDEX "payload_locked_documents_rels_boxes_id_idx" ON "payload_locked_documents_rels" USING btree ("boxes_id");
  CREATE INDEX "payload_locked_documents_rels_stocks_id_idx" ON "payload_locked_documents_rels" USING btree ("stocks_id");
  CREATE INDEX "payload_locked_documents_rels_referents_id_idx" ON "payload_locked_documents_rels" USING btree ("referents_id");
  CREATE INDEX "payload_locked_documents_rels_communes_id_idx" ON "payload_locked_documents_rels" USING btree ("communes_id");
  CREATE INDEX "payload_locked_documents_rels_quartiers_id_idx" ON "payload_locked_documents_rels" USING btree ("quartiers_id");
  CREATE INDEX "payload_locked_documents_rels_relais_id_idx" ON "payload_locked_documents_rels" USING btree ("relais_id");
  CREATE INDEX "payload_locked_documents_rels_commandes_id_idx" ON "payload_locked_documents_rels" USING btree ("commandes_id");
  CREATE INDEX "payload_locked_documents_rels_avis_id_idx" ON "payload_locked_documents_rels" USING btree ("avis_id");
  CREATE INDEX "payload_locked_documents_rels_messages_id_idx" ON "payload_locked_documents_rels" USING btree ("messages_id");
  CREATE INDEX "payload_locked_documents_rels_evenements_id_idx" ON "payload_locked_documents_rels" USING btree ("evenements_id");
  CREATE INDEX "payload_locked_documents_rels_sessions_jeunes_id_idx" ON "payload_locked_documents_rels" USING btree ("sessions_jeunes_id");
  CREATE INDEX "payload_locked_documents_rels_limites_debit_id_idx" ON "payload_locked_documents_rels" USING btree ("limites_debit_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_referents_id_idx" ON "payload_preferences_rels" USING btree ("referents_id");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");
  CREATE INDEX "accueil_diapositives_order_idx" ON "accueil_diapositives" USING btree ("_order");
  CREATE INDEX "accueil_diapositives_parent_id_idx" ON "accueil_diapositives" USING btree ("_parent_id");
  CREATE INDEX "accueil_diapositives_image_idx" ON "accueil_diapositives" USING btree ("image_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "themes" CASCADE;
  DROP TABLE "contenus_tranches_age" CASCADE;
  DROP TABLE "contenus" CASCADE;
  DROP TABLE "questions_reponses" CASCADE;
  DROP TABLE "questions_tranches_age" CASCADE;
  DROP TABLE "questions" CASCADE;
  DROP TABLE "pages" CASCADE;
  DROP TABLE "lieux_utiles" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "produits" CASCADE;
  DROP TABLE "boxes_contenu" CASCADE;
  DROP TABLE "boxes_tranches_age" CASCADE;
  DROP TABLE "boxes_langues_livret" CASCADE;
  DROP TABLE "boxes" CASCADE;
  DROP TABLE "stocks" CASCADE;
  DROP TABLE "referents_creneaux" CASCADE;
  DROP TABLE "referents_fermetures" CASCADE;
  DROP TABLE "referents_sessions" CASCADE;
  DROP TABLE "referents" CASCADE;
  DROP TABLE "communes" CASCADE;
  DROP TABLE "quartiers" CASCADE;
  DROP TABLE "relais" CASCADE;
  DROP TABLE "commandes_produits_choisis" CASCADE;
  DROP TABLE "commandes_motifs_signalement" CASCADE;
  DROP TABLE "commandes_remise_produits_remis" CASCADE;
  DROP TABLE "commandes_remise_sujets_abordes" CASCADE;
  DROP TABLE "commandes_remise_orientations" CASCADE;
  DROP TABLE "commandes_historique" CASCADE;
  DROP TABLE "commandes" CASCADE;
  DROP TABLE "avis" CASCADE;
  DROP TABLE "messages" CASCADE;
  DROP TABLE "evenements" CASCADE;
  DROP TABLE "sessions_jeunes" CASCADE;
  DROP TABLE "sessions_jeunes_rels" CASCADE;
  DROP TABLE "limites_debit" CASCADE;
  DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "accueil_diapositives" CASCADE;
  DROP TABLE "accueil" CASCADE;
  DROP TABLE "parametres" CASCADE;
  DROP TYPE "public"."enum_contenus_tranches_age";
  DROP TYPE "public"."enum_questions_tranches_age";
  DROP TYPE "public"."enum_questions_type";
  DROP TYPE "public"."enum_questions_bonne_reponse";
  DROP TYPE "public"."enum_lieux_utiles_categorie";
  DROP TYPE "public"."enum_produits_categorie";
  DROP TYPE "public"."enum_boxes_contenu_langue";
  DROP TYPE "public"."enum_boxes_tranches_age";
  DROP TYPE "public"."enum_boxes_langues_livret";
  DROP TYPE "public"."enum_boxes_type";
  DROP TYPE "public"."enum_referents_creneaux_jour";
  DROP TYPE "public"."enum_referents_type_structure";
  DROP TYPE "public"."enum_referents_canal_alerte";
  DROP TYPE "public"."enum_relais_type";
  DROP TYPE "public"."enum_commandes_motifs_signalement";
  DROP TYPE "public"."enum_commandes_remise_sujets_abordes";
  DROP TYPE "public"."enum_commandes_remise_orientations";
  DROP TYPE "public"."enum_commandes_historique_statut";
  DROP TYPE "public"."enum_commandes_historique_acteur";
  DROP TYPE "public"."enum_commandes_statut";
  DROP TYPE "public"."enum_commandes_langue_livret";
  DROP TYPE "public"."enum_commandes_tranche_age";
  DROP TYPE "public"."enum_commandes_origine";
  DROP TYPE "public"."enum_commandes_annulee_par";
  DROP TYPE "public"."enum_commandes_remise_type";
  DROP TYPE "public"."enum_commandes_remise_origine_orientation";
  DROP TYPE "public"."enum_commandes_remise_duree_echange";
  DROP TYPE "public"."enum_avis_motif";
  DROP TYPE "public"."enum_avis_tranche_age";
  DROP TYPE "public"."enum_messages_canal";
  DROP TYPE "public"."enum_messages_gabarit";
  DROP TYPE "public"."enum_messages_statut";
  DROP TYPE "public"."enum_evenements_type";
  DROP TYPE "public"."enum_evenements_tranche_age";
  DROP TYPE "public"."enum_evenements_origine";
  DROP TYPE "public"."enum_sessions_jeunes_tranche_age";
  DROP TYPE "public"."enum_sessions_jeunes_origine";
  DROP TYPE "public"."enum_users_role";`)
}
