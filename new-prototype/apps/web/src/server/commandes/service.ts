import { randomInt } from "node:crypto";
import {
  boxLinesFor,
  canOrder,
  formatDateLong,
  generateOrderCode,
  isDelayElapsed,
  type LangueLivret,
  maskPhone,
  nextOrderAllowedAt,
  normalizePhone,
  normalizePrenom,
  PHONE_ERROR_MESSAGES,
  type SelectionLine,
  type StatutCommande,
  validateSurMesureSelection,
} from "@repo/domain";
import type { ValidationError } from "payload";
import { env } from "@/env";
import type { Box, Commande, Produit, Referent } from "@/payload-types";
import { fingerprint, newToken } from "../crypto";
import { query, sql, type Tx, withTransaction } from "../db";
import { logEvent } from "../evenements";
import { creneauSms, sendReferentAlert, sendSms, type SmsDriver } from "../notifications";
import { loadParametres, type Parametres } from "../parametres";
import { getPayload, payloadErrorName } from "../payload";
import { consume, limitKey } from "../rate-limit";
import {
  type CookieJar,
  getSession,
  getSessionById,
  type SessionJeune,
  spendPoints,
} from "../session";
import { findBox, findReferent, occurrencesOf } from "./catalogue";
import { countOccupiedPlaces, lockSlot, transitionOrder } from "./etat";

export const MAX_COMMANDES_PAR_SESSION_PAR_HEURE = 5;
export const DELAI_RENVOI_SMS_SECONDES = 60;
/** Attempts from one IP fingerprint in a day from which an order is flagged for the team. */
export const SEUIL_SIGNALEMENT_IP = 3;
/** Orders for one number in 24 h (this one included) from which it is flagged. */
export const SEUIL_SIGNALEMENT_NUMERO = 3;
/** Every confirmation-link SMS (first send and resend), all numbers together, counts against `plafondSmsParJour`. */
export const CLE_PLAFOND_SMS = "sms-lien-confirmation:service";

export const MESSAGES = {
  sessionIntrouvable: "Ta session a expiré. Réponds à un quiz pour gagner des points.",
  horsAge: "Les box sont réservées aux 11 – 24 ans.",
  ageInconnu: "Pour accéder à la suite, tu dois répondre à des quiz et augmenter ton score.",
  commandeActive: "Tu as déjà une commande en cours avec ce numéro.",
  creneauComplet: "Ce créneau vient d'être complet, choisis-en un autre.",
  creneauIndisponible: "Ce créneau n'est plus disponible, choisis-en un autre.",
  tropDeTentatives: "Trop de tentatives. Réessaie plus tard.",
  boxIndisponible: "Cette box n'est plus disponible. Choisis-en une autre.",
  langue: "Choisis la langue du livret.",
  referentIndisponible: "Ce référent n'est plus disponible, choisis-en un autre.",
  commune: "Choisis ta commune.",
  quartier: "Choisis ton quartier, ou « Autre / je ne sais pas ».",
  consentement: "Coche la case pour accepter de recevoir les SMS de ta commande.",
  lienInvalide: "Ce lien n'est plus valable. Si tu as reçu un SMS plus récent, utilise son lien.",
  lienExpire: "Ce lien a expiré. Refais ta commande pour recevoir un nouveau SMS.",
  creneauPasse: "Le créneau est déjà passé : contacte ton référent.",
  pointsConfirmation:
    "Tu n'as plus assez de points pour cette commande : elle a été annulée. Réponds aux quiz pour en gagner !",
  plafondSms: "Trop de demandes aujourd'hui. Réessaie demain.",
  commandeAnnulee: "Cette commande a été annulée.",
  commandeRemise: "Cette box t'a déjà été remise.",
  commandeExpiree: "Cette commande a expiré.",
} as const;

type Failure<C extends string> = { ok: false; code: C; message: string };

function fail<C extends string>(code: C, message: string): Failure<C> {
  return { ok: false, code, message };
}

const pointsFormat = new Intl.NumberFormat("fr-FR");

export type AccesRefuse = Failure<
  "commandes_fermees" | "hors_age" | "age_inconnu" | "points_insuffisants"
> & { titre: string };

export type Acces = { ok: true; session: SessionJeune; parametres: Parametres } | AccesRefuse;

/** The guards of every tunnel step: orders open, band 11–24, balance at or above the threshold. */
export function checkAccess(session: SessionJeune | null, parametres: Parametres): Acces {
  if (!parametres.commandesOuvertes) {
    return {
      ...fail("commandes_fermees", parametres.messageCommandesFermees),
      titre: "Commandes fermées",
    };
  }
  const points = session?.points ?? 0;
  const presque = {
    ...fail(
      "points_insuffisants",
      `Pour accéder à la commande de box gratuite, il faut ${pointsFormat.format(parametres.seuilPointsCommande)} points. Réponds aux quiz pour en gagner !`,
    ),
    titre: "Presque !",
  };
  if (!session?.trancheAge) {
    return points < parametres.seuilPointsCommande
      ? presque
      : { ...fail("age_inconnu", MESSAGES.ageInconnu), titre: "Oups !" };
  }
  if (!canOrder(session.trancheAge))
    return { ...fail("hors_age", MESSAGES.horsAge), titre: "Oups !" };
  if (points < parametres.seuilPointsCommande) return presque;
  return { ok: true, session, parametres };
}

export async function loadAccess(jar?: CookieJar): Promise<Acces> {
  const [session, parametres] = await Promise.all([getSession(jar), loadParametres()]);
  return checkAccess(session, parametres);
}

export type Champ =
  | "box"
  | "langueLivret"
  | "produitsChoisis"
  | "referent"
  | "creneau"
  | "prenom"
  | "telephone"
  | "commune"
  | "quartier"
  | "consentementSms";

export type ChoixBox = {
  boxId: number;
  langueLivret?: LangueLivret | null;
  produitsChoisis?: SelectionLine[];
};

/** Box, booklet language and sur-mesure selection, as the order will store them. */
export async function validateChoixBox(
  choix: ChoixBox,
  session: SessionJeune,
  tx?: Tx,
): Promise<
  | { ok: true; langueLivret: LangueLivret | null; produitsChoisis: SelectionLine[] }
  | (Failure<"box_invalide"> & { champ: Champ })
> {
  const box = await findBox(choix.boxId, session.trancheAge, tx);
  if (!box) return { ...fail("box_invalide", MESSAGES.boxIndisponible), champ: "box" };
  if (box.type === "sur_mesure") {
    const selection = choix.produitsChoisis ?? [];
    const check = validateSurMesureSelection(selection, {
      nbProduitsAuChoix: box.nbProduitsAuChoix,
      maxParProduit: box.maxParProduit,
      produitsDisponibles: box.produitsSurMesure.map((produit) => produit.id),
    });
    if (!check.ok) return { ...fail("box_invalide", check.message), champ: "produitsChoisis" };
    return { ok: true, langueLivret: null, produitsChoisis: selection };
  }
  if (box.langues.length === 0) return { ok: true, langueLivret: null, produitsChoisis: [] };
  const langue = choix.langueLivret ?? (box.langues.length === 1 ? (box.langues[0] ?? null) : null);
  if (!langue || !box.langues.includes(langue)) {
    return { ...fail("box_invalide", MESSAGES.langue), champ: "langueLivret" };
  }
  return { ok: true, langueLivret: langue, produitsChoisis: [] };
}

/** The référent (active) and the occurrence of `creneauCle` among its upcoming slots. */
export async function validateCreneau(
  referentId: number,
  creneauCle: string,
  parametres: Parametres,
  now: Date,
  tx?: Tx,
): Promise<
  | {
      ok: true;
      referent: Referent;
      debut: Date;
      fin: Date;
      capacite: number;
      placesRestantes: number;
    }
  | (Failure<"referent_invalide" | "creneau_indisponible" | "creneau_complet"> & { champ: Champ })
> {
  const referent = await findReferent(referentId, tx);
  if (!referent) {
    return { ...fail("referent_invalide", MESSAGES.referentIndisponible), champ: "referent" };
  }
  const slot = occurrencesOf(referent, parametres, now).find((o) => o.cle === creneauCle);
  if (!slot) {
    return { ...fail("creneau_indisponible", MESSAGES.creneauIndisponible), champ: "creneau" };
  }
  const occupied = await countOccupiedPlaces(referent.id, slot.debut, { tx, now });
  const placesRestantes = slot.capacite - occupied;
  if (placesRestantes <= 0) {
    return { ...fail("creneau_complet", MESSAGES.creneauComplet), champ: "creneau" };
  }
  return {
    ok: true,
    referent,
    debut: slot.debut,
    fin: slot.fin,
    capacite: slot.capacite,
    placesRestantes,
  };
}

/** The commune (open to orders) and, unless "Autre / je ne sais pas" (null), one of its quartiers. */
export async function validateLocalisation(
  communeId: number | undefined,
  quartierId: number | null | undefined,
): Promise<{ ok: true } | (Failure<"localisation_invalide"> & { champ: Champ })> {
  const payload = await getPayload();
  const commune = communeId
    ? await payload.findByID({
        collection: "communes",
        id: communeId,
        depth: 0,
        disableErrors: true,
      })
    : null;
  if (!commune || commune.ouverteAuxCommandes === false) {
    return { ...fail("localisation_invalide", MESSAGES.commune), champ: "commune" };
  }
  if (quartierId === null) return { ok: true };
  const quartier = quartierId
    ? await payload.findByID({
        collection: "quartiers",
        id: quartierId,
        depth: 0,
        disableErrors: true,
      })
    : null;
  const quartierCommune =
    quartier && (typeof quartier.commune === "number" ? quartier.commune : quartier.commune.id);
  if (!quartier || quartierCommune !== commune.id) {
    return { ...fail("localisation_invalide", MESSAGES.quartier), champ: "quartier" };
  }
  return { ok: true };
}

export type CreateOrderInput = ChoixBox & {
  referentId: number;
  creneauCle: string;
  prenom: string;
  telephone: string;
  communeId: number;
  quartierId: number | null;
  consentementSms: boolean;
};

export type CreateOrderErrorCode =
  | "session_introuvable"
  | AccesRefuse["code"]
  | "box_invalide"
  | "referent_invalide"
  | "creneau_indisponible"
  | "creneau_complet"
  | "prenom_invalide"
  | "telephone_invalide"
  | "localisation_invalide"
  | "consentement_requis"
  | "trop_de_tentatives"
  | "plafond_sms"
  | "delai_non_ecoule"
  | "commande_active";

export type CreateOrderResult =
  | { ok: true; code: string; telephoneMasque: string; lienDemo: string | null; smsEnvoye: boolean }
  | (Failure<CreateOrderErrorCode> & { champ?: Champ });

export type OrderContext = {
  jar?: CookieJar;
  /** Client IP when TRUST_PROXY is on; the per-IP limit is skipped when null. */
  ip?: string | null;
  now?: Date;
  /** Defaults to DEMO_MODE: return the SMS link so the page can show it. */
  demo?: boolean;
  driver?: SmsDriver;
};

function lienJeune(jeton: string): string {
  return `${env.APP_URL}/c/${jeton}`;
}

async function unusedOrderCode(tx: Tx): Promise<string> {
  for (;;) {
    const code = generateOrderCode((max) => randomInt(max));
    const [row] = await query(sql`select 1 from commandes where code = ${code}`, tx);
    if (!row) return code;
  }
}

/**
 * Counts one confirmation-link SMS against the service-wide daily budget, inside the caller's
 * transaction (a rolled-back order gives its unit back). Warns once per window when it runs out.
 */
async function consumeSmsBudget(parametres: Parametres, now: Date, tx: Tx): Promise<boolean> {
  const budget = await consume(CLE_PLAFOND_SMS, parametres.plafondSmsParJour, 86_400, { now, tx });
  if (!budget.allowed && budget.count === budget.limit + 1) {
    const payload = await getPayload();
    payload.logger.warn(
      `Plafond de ${budget.limit} SMS de confirmation sur 24 h atteint : commandes et renvois refusés jusqu'au ${budget.resetAt.toISOString()}.`,
    );
  }
  return budget.allowed;
}

function isActiveNumberViolation(error: unknown): boolean {
  if (payloadErrorName(error) === "ValidationError") {
    return (error as ValidationError).data.errors.some((e) =>
      /telephone_?hash/i.test(e.path ?? ""),
    );
  }
  const text = error instanceof Error ? `${error.message} ${String(error.cause ?? "")}` : "";
  return text.includes("commandes_une_active_par_numero");
}

/**
 * Creates an order awaiting its SMS-link confirmation (architecture §4.5): guards, validation and
 * rate limits, then in one transaction the slot lock, the one-active-order rule, the delay rule,
 * capacity and the service's daily SMS budget.
 */
export async function createOrder(
  input: CreateOrderInput,
  context: OrderContext = {},
): Promise<CreateOrderResult> {
  const now = context.now ?? new Date();
  const session = await getSession(context.jar);
  if (!session) return fail("session_introuvable", MESSAGES.sessionIntrouvable);
  const parametres = await loadParametres();
  const acces = checkAccess(session, parametres);
  if (!acces.ok) return fail(acces.code, acces.message);

  const choix = await validateChoixBox(input, session);
  if (!choix.ok) return choix;
  const creneau = await validateCreneau(input.referentId, input.creneauCle, parametres, now);
  if (!creneau.ok) return creneau;
  const prenom = normalizePrenom(input.prenom);
  if (!prenom.ok) return { ...fail("prenom_invalide", prenom.message), champ: "prenom" };
  const phone = normalizePhone(input.telephone);
  if (!phone.ok) {
    return {
      ...fail("telephone_invalide", PHONE_ERROR_MESSAGES[phone.reason]),
      champ: "telephone",
    };
  }
  const localisation = await validateLocalisation(input.communeId, input.quartierId);
  if (!localisation.ok) return localisation;
  if (input.consentementSms !== true) {
    return { ...fail("consentement_requis", MESSAGES.consentement), champ: "consentementSms" };
  }

  const day = 86_400;
  let ipCount = 0;
  if (context.ip) {
    const parIp = await consume(
      limitKey("commande-ip", "ip", context.ip),
      parametres.maxCommandesParIpParJour,
      day,
      { now },
    );
    if (!parIp.allowed) return fail("trop_de_tentatives", MESSAGES.tropDeTentatives);
    ipCount = parIp.count;
  }
  const parSession = await consume(
    `commande-session:${session.id}`,
    MAX_COMMANDES_PAR_SESSION_PAR_HEURE,
    3600,
    { now },
  );
  if (!parSession.allowed) return fail("trop_de_tentatives", MESSAGES.tropDeTentatives);
  const parNumero = await consume(
    limitKey("sms-tel", "tel", phone.e164),
    parametres.maxSmsParNumeroParJour,
    day,
    { now },
  );
  if (!parNumero.allowed) return fail("trop_de_tentatives", MESSAGES.tropDeTentatives);

  const telephoneHash = fingerprint("tel", phone.e164);
  const jeton = newToken();
  const nowIso = now.toISOString();
  let created: { commande: Commande } | (Failure<CreateOrderErrorCode> & { champ?: Champ });
  try {
    created = await withTransaction(async (tx) => {
      await lockSlot(tx, creneau.referent.id, creneau.debut);
      // A hand-over of this number committing meanwhile drops its row from the locked set, and
      // the delay query below, run after the lock, then sees its committed `remise_le`.
      const actives = await query<{ id: number; statut: StatutCommande }>(
        sql`select id, statut::text as statut from commandes
             where telephone_hash = ${telephoneHash}
               and statut in ('a_confirmer', 'confirmee', 'non_venu')
             order by id for update`,
        tx,
      );
      if (actives.some((row) => row.statut !== "a_confirmer")) {
        return fail("commande_active", MESSAGES.commandeActive);
      }
      const [derniere] = await query<{ remise_le: string | Date | null }>(
        sql`select max(remise_le) as remise_le from commandes
             where telephone_hash = ${telephoneHash} and statut = 'remise'`,
        tx,
      );
      const derniereRemise = derniere?.remise_le ? new Date(derniere.remise_le) : null;
      if (!isDelayElapsed(derniereRemise, parametres.delaiEntreCommandesJours, now)) {
        const prochaine = nextOrderAllowedAt(derniereRemise, parametres.delaiEntreCommandesJours);
        return fail(
          "delai_non_ecoule",
          `Tu as déjà reçu une box le ${formatDateLong(derniereRemise as Date)}. Tu pourras en commander une nouvelle à partir du ${formatDateLong(prochaine as Date)}.`,
        );
      }

      const occupied = await countOccupiedPlaces(creneau.referent.id, creneau.debut, { tx, now });
      const [replaced] = await query<{ total: number }>(
        sql`select count(*)::int as total from commandes
             where telephone_hash = ${telephoneHash} and statut = 'a_confirmer'
               and referent_id = ${creneau.referent.id}
               and creneau_debut = ${creneau.debut.toISOString()}::timestamptz
               and (jeton_expire_le is null or jeton_expire_le > ${nowIso}::timestamptz)`,
        tx,
      );
      if (occupied - (replaced?.total ?? 0) >= creneau.capacite) {
        return { ...fail("creneau_complet", MESSAGES.creneauComplet), champ: "creneau" as const };
      }
      if (!(await consumeSmsBudget(parametres, now, tx))) {
        return fail("plafond_sms", MESSAGES.plafondSms);
      }
      for (const { id } of actives) {
        await transitionOrder(id, "annulee", {
          acteur: "systeme",
          motif: "Remplacée par une nouvelle commande",
          tx,
          now,
        });
      }

      const [historique] = await query<{ numero: number; session: number }>(
        sql`select
              (select count(*)::int from commandes
                where telephone_hash = ${telephoneHash}
                  and created_at > ${new Date(now.getTime() - day * 1000).toISOString()}::timestamptz) as numero,
              (select count(*)::int from commandes
                where session_id = ${session.id} and telephone_hash <> ${telephoneHash}
                  and created_at > ${new Date(now.getTime() - 7 * day * 1000).toISOString()}::timestamptz) as session`,
        tx,
      );
      const motifs: NonNullable<Commande["motifsSignalement"]> = [];
      if (ipCount >= SEUIL_SIGNALEMENT_IP) motifs.push("ip_repetee");
      if ((historique?.numero ?? 0) + 1 >= SEUIL_SIGNALEMENT_NUMERO)
        motifs.push("numero_insistant");
      if ((historique?.session ?? 0) > 0) motifs.push("session_repetee");

      const payload = await getPayload();
      const commande = await payload.create({
        collection: "commandes",
        data: {
          code: await unusedOrderCode(tx),
          statut: "a_confirmer",
          box: input.boxId,
          langueLivret: choix.langueLivret,
          produitsChoisis: choix.produitsChoisis.map(({ produitId, quantite }) => ({
            produit: produitId,
            quantite,
          })),
          referent: creneau.referent.id,
          creneauDebut: creneau.debut.toISOString(),
          creneauFin: creneau.fin.toISOString(),
          prenom: prenom.value,
          telephone: phone.e164,
          telephoneHash,
          trancheAge: session.trancheAge ?? "18-24",
          commune: input.communeId,
          quartier: input.quartierId,
          origine: session.origine,
          relais: session.relais,
          session: session.id,
          pointsDepenses: 0,
          consentementSms: true,
          jetonHash: fingerprint("jeton", jeton),
          jetonExpireLe: new Date(
            now.getTime() + parametres.validiteLienSmsMinutes * 60_000,
          ).toISOString(),
          smsEnvoyes: 0,
          empreinteIp: context.ip ? fingerprint("ip", context.ip) : null,
          signalee: motifs.length > 0,
          motifsSignalement: motifs,
          historique: [{ date: nowIso, statut: "a_confirmer", acteur: "jeune" }],
        },
        depth: 0,
        req: tx.req,
      });
      return { commande };
    });
  } catch (error) {
    if (isActiveNumberViolation(error)) return fail("commande_active", MESSAGES.commandeActive);
    throw error;
  }
  if (!("commande" in created)) return created;

  const { commande } = created;
  const sms = await sendSms(
    "lien_confirmation",
    phone.e164,
    { minutes: parametres.validiteLienSmsMinutes, lien: lienJeune(jeton) },
    { commandeId: commande.id, driver: context.driver },
  );
  await logEvent("commande_creee", {
    session: session.id,
    trancheAge: session.trancheAge,
    origine: session.origine,
    commune: input.communeId,
    referent: creneau.referent.id,
    box: input.boxId,
  });
  return {
    ok: true,
    code: commande.code,
    telephoneMasque: maskPhone(phone.e164),
    lienDemo: (context.demo ?? env.DEMO_MODE) ? `/c/${jeton}` : null,
    smsEnvoye: sms.ok,
  };
}

export type CommandeVue = {
  id: number;
  code: string;
  statut: StatutCommande;
  box: { titre: string; type: Box["type"] };
  langueLivret: LangueLivret | null;
  articles: { nom: string; quantite: number }[];
  referent: { structure: string; adresse: string | null; horaires: string | null };
  creneau: { debut: string; fin: string };
  telephoneMasque: string | null;
  jetonExpireLe: string | null;
  /** An order awaiting confirmation whose SMS link has run out. */
  lienExpire: boolean;
  /** The young person may still cancel: active order whose slot has not started. */
  annulable: boolean;
};

function produitNom(value: number | Produit): string | null {
  return typeof value === "object" && value.actif !== false ? value.nom : null;
}

function toVue(commande: Commande, now: Date): CommandeVue {
  const box = commande.box as Box;
  const referent = commande.referent as Referent;
  const langue = commande.langueLivret ?? null;
  let articles: { nom: string; quantite: number }[];
  if (box.type === "sur_mesure") {
    articles = (commande.produitsChoisis ?? []).flatMap((ligne) => {
      const nom = produitNom(ligne.produit);
      return nom ? [{ nom, quantite: Number(ligne.quantite) }] : [];
    });
  } else {
    const contenu = (box.contenu ?? []).flatMap((ligne) => {
      const nom = produitNom(ligne.produit);
      return nom
        ? [
            {
              nom,
              produitId: typeof ligne.produit === "object" ? ligne.produit.id : ligne.produit,
              quantite: Number(ligne.quantite),
              langue: ligne.langue ?? null,
            },
          ]
        : [];
    });
    articles = boxLinesFor(contenu, langue).map(({ produitId, quantite }) => ({
      nom: contenu.find((ligne) => ligne.produitId === produitId)?.nom ?? "",
      quantite,
    }));
  }
  const actif = ["a_confirmer", "confirmee"].includes(commande.statut);
  return {
    id: commande.id,
    code: commande.code,
    statut: commande.statut,
    box: { titre: box.titre, type: box.type },
    langueLivret: langue,
    articles,
    referent: {
      structure: referent.structure,
      adresse: referent.adresse ?? null,
      horaires: referent.horaires ?? null,
    },
    creneau: { debut: commande.creneauDebut, fin: commande.creneauFin },
    telephoneMasque: commande.telephone ? maskPhone(commande.telephone) : null,
    jetonExpireLe: commande.jetonExpireLe ?? null,
    lienExpire:
      commande.statut === "a_confirmer" &&
      !!commande.jetonExpireLe &&
      new Date(commande.jetonExpireLe).getTime() <= now.getTime(),
    annulable: actif && now.getTime() < new Date(commande.creneauDebut).getTime(),
  };
}

async function loadCommande(id: number, tx?: Tx): Promise<Commande | null> {
  const payload = await getPayload();
  return payload.findByID({
    collection: "commandes",
    id,
    depth: 2,
    disableErrors: true,
    overrideAccess: true,
    req: tx?.req,
  });
}

const JETON = /^[A-Za-z0-9_-]{43}$/;

async function orderIdByToken(jeton: string): Promise<number | null> {
  if (!JETON.test(jeton)) return null;
  const [row] = await query<{ id: number }>(
    sql`select id from commandes where jeton_hash = ${fingerprint("jeton", jeton)}`,
  );
  return row?.id ?? null;
}

/** Read-only: opening the SMS link changes nothing (link previewers and scanners open it too). */
export async function getOrderByToken(
  jeton: string,
  now: Date = new Date(),
): Promise<CommandeVue | null> {
  const id = await orderIdByToken(jeton);
  const commande = id === null ? null : await loadCommande(id);
  return commande ? toVue(commande, now) : null;
}

async function latestSessionOrderId(
  sessionId: number,
  statuts: readonly StatutCommande[],
): Promise<number | null> {
  const [row] = await query<{ id: number }>(
    sql`select id from commandes where session_id = ${sessionId}
           and statut::text in (${sql.join(
             statuts.map((statut) => sql`${statut}`),
             sql`, `,
           )})
         order by created_at desc, id desc limit 1`,
  );
  return row?.id ?? null;
}

/** The session's latest order still awaiting confirmation or pick-up (also `non_venu`). */
export async function getActiveOrderForSession(
  jar?: CookieJar,
  now: Date = new Date(),
): Promise<CommandeVue | null> {
  const session = await getSession(jar);
  if (!session) return null;
  const id = await latestSessionOrderId(session.id, ["a_confirmer", "confirmee", "non_venu"]);
  const commande = id === null ? null : await loadCommande(id);
  return commande ? toVue(commande, now) : null;
}

export type StatutAttente = {
  statut: StatutCommande | null;
  /** The SMS link has run out: the order died of it (`annulee` by the hourly job) or soon will. */
  lienExpire: boolean;
};

/** For the confirmation page's polling: status of the session's latest order. */
export async function getSessionOrderStatus(
  jar?: CookieJar,
  now: Date = new Date(),
): Promise<StatutAttente> {
  const session = await getSession(jar);
  if (!session) return { statut: null, lienExpire: false };
  const [row] = await query<{ statut: StatutCommande; jeton_expire_le: string | Date | null }>(
    sql`select statut::text as statut, jeton_expire_le from commandes
         where session_id = ${session.id}
         order by created_at desc, id desc limit 1`,
  );
  if (!row) return { statut: null, lienExpire: false };
  const lienExpire =
    ["a_confirmer", "annulee", "expiree"].includes(row.statut) &&
    row.jeton_expire_le !== null &&
    new Date(row.jeton_expire_le) <= now;
  return { statut: row.statut, lienExpire };
}

/** DEMO_MODE only: the link of the last simulated confirmation SMS, relative to the site. */
export async function demoLinkFor(commandeId: number): Promise<string | null> {
  if (!env.DEMO_MODE) return null;
  const [row] = await query<{ corps: string | null }>(
    sql`select corps from messages where commande_id = ${commandeId}
           and gabarit = 'lien_confirmation' and statut = 'simule'
         order by created_at desc, id desc limit 1`,
  );
  const jeton = row?.corps?.match(/\/c\/([A-Za-z0-9_-]{43})/)?.[1];
  return jeton ? `/c/${jeton}` : null;
}

export type ResendResult =
  | { ok: true; telephoneMasque: string; prochainRenvoiDans: number }
  | (Failure<
      | "introuvable"
      | "trop_tot"
      | "trop_de_tentatives"
      | "plafond_sms"
      | "creneau_complet"
      | "echec_envoi"
    > & {
      prochainRenvoiDans?: number;
    });

/** Seconds before the session's pending order may get another SMS (0 when it may now). */
export async function resendCooldown(commandeId: number, now: Date = new Date()): Promise<number> {
  const [row] = await query<{ created_at: string | Date }>(
    sql`select created_at from messages where commande_id = ${commandeId}
           and gabarit = 'lien_confirmation'
         order by created_at desc, id desc limit 1`,
  );
  if (!row) return 0;
  const elapsed = (now.getTime() - new Date(row.created_at).getTime()) / 1000;
  return Math.max(0, Math.ceil(DELAI_RENVOI_SMS_SECONDES - elapsed));
}

/** A new link for the session's order awaiting confirmation (cool-down, daily caps per number and for the service). */
export async function resendConfirmation(context: OrderContext = {}): Promise<ResendResult> {
  const now = context.now ?? new Date();
  const session = await getSession(context.jar);
  const id = session ? await latestSessionOrderId(session.id, ["a_confirmer"]) : null;
  const introuvable = fail("introuvable", "Tu n'as pas de commande en attente de confirmation.");
  if (id === null) return introuvable;
  const attente = await resendCooldown(id, now);
  if (attente > 0) {
    return {
      ...fail("trop_tot", `Attends encore ${attente} secondes avant de renvoyer le SMS.`),
      prochainRenvoiDans: attente,
    };
  }
  const parametres = await loadParametres();
  const jeton = newToken();
  const renewed = await withTransaction(async (tx) => {
    const [row] = await query<{
      telephone: string | null;
      referent_id: number;
      creneau_debut: string | Date;
      jeton_expire_le: string | Date | null;
      statut: string;
    }>(
      sql`select telephone, referent_id, creneau_debut, jeton_expire_le, statut::text as statut
            from commandes where id = ${id} for update`,
      tx,
    );
    if (!row?.telephone || row.statut !== "a_confirmer") return introuvable;
    const parNumero = await consume(
      limitKey("sms-tel", "tel", row.telephone),
      parametres.maxSmsParNumeroParJour,
      86_400,
      { now, tx },
    );
    if (!parNumero.allowed) return fail("trop_de_tentatives", MESSAGES.tropDeTentatives);
    if (!(await consumeSmsBudget(parametres, now, tx))) {
      return fail("plafond_sms", MESSAGES.plafondSms);
    }
    const expired = row.jeton_expire_le !== null && new Date(row.jeton_expire_le) <= now;
    if (expired) {
      const debut = new Date(row.creneau_debut);
      await lockSlot(tx, row.referent_id, debut);
      const referent = await findReferent(row.referent_id, tx);
      const slot = referent
        ? occurrencesOf(referent, { ...parametres, delaiMinAvantCreneauHeures: 0 }, now).find(
            (o) => o.debut.getTime() === debut.getTime(),
          )
        : undefined;
      const occupied = await countOccupiedPlaces(row.referent_id, debut, { tx, now });
      if (!slot || occupied >= slot.capacite) {
        await transitionOrder(id, "annulee", {
          acteur: "systeme",
          motif: "Créneau complet au renvoi du SMS",
          tx,
          now,
        });
        return fail("creneau_complet", MESSAGES.creneauComplet);
      }
    }
    await query(
      sql`update commandes set jeton_hash = ${fingerprint("jeton", jeton)},
             jeton_expire_le = ${new Date(now.getTime() + parametres.validiteLienSmsMinutes * 60_000).toISOString()}::timestamptz,
             updated_at = now()
           where id = ${id}`,
      tx,
    );
    return { ok: true as const, telephone: row.telephone };
  });
  if (!renewed.ok) return renewed;
  const sms = await sendSms(
    "lien_confirmation",
    renewed.telephone,
    { minutes: parametres.validiteLienSmsMinutes, lien: lienJeune(jeton) },
    { commandeId: id, driver: context.driver },
  );
  if (!sms.ok) return fail("echec_envoi", sms.message);
  return {
    ok: true,
    telephoneMasque: maskPhone(renewed.telephone),
    prochainRenvoiDans: DELAI_RENVOI_SMS_SECONDES,
  };
}

export type ConfirmResult =
  | { ok: true; commande: CommandeVue; nouvelle: boolean }
  | Failure<
      | "lien_invalide"
      | "lien_expire"
      | "points_insuffisants"
      | "commande_annulee"
      | "commande_remise"
      | "commande_expiree"
    >;

/**
 * The young person's explicit confirmation (a POST from the SMS-link page, never the page load):
 * spends the points once, confirms, then sends the young person's SMS and the référent alert.
 * Idempotent: an already confirmed order returns its recap.
 */
export async function confirmOrder(
  jeton: string,
  options: { now?: Date; driver?: SmsDriver } = {},
): Promise<ConfirmResult> {
  const now = options.now ?? new Date();
  const id = await orderIdByToken(jeton);
  if (id === null) return fail("lien_invalide", MESSAGES.lienInvalide);
  const parametres = await loadParametres();
  const outcome = await withTransaction(async (tx) => {
    const [row] = await query<{
      statut: StatutCommande;
      jeton_expire_le: string | Date | null;
      session_id: number | null;
      motifs: string[] | null;
    }>(
      sql`select c.statut::text as statut, c.jeton_expire_le, c.session_id,
                 array(select m.value::text from commandes_motifs_signalement m
                        where m.parent_id = c.id) as motifs
            from commandes c where c.id = ${id} for update`,
      tx,
    );
    if (!row) return fail("lien_invalide", MESSAGES.lienInvalide);
    switch (row.statut) {
      case "confirmee":
      case "non_venu":
        return { ok: true as const, nouvelle: false };
      case "annulee":
        return fail("commande_annulee", MESSAGES.commandeAnnulee);
      case "remise":
        return fail("commande_remise", MESSAGES.commandeRemise);
      case "expiree":
        return fail("commande_expiree", MESSAGES.commandeExpiree);
      case "a_confirmer":
        break;
    }
    if (row.jeton_expire_le !== null && new Date(row.jeton_expire_le) <= now) {
      return fail("lien_expire", MESSAGES.lienExpire);
    }
    const motifs = new Set((row.motifs ?? []) as NonNullable<Commande["motifsSignalement"]>);
    let depenses = 0;
    const session = row.session_id === null ? null : await getSessionById(row.session_id, tx);
    if (session) {
      const spent = await spendPoints(session.id, parametres.seuilPointsCommande, tx);
      if (!spent.ok) {
        await transitionOrder(id, "annulee", {
          acteur: "systeme",
          motif: "Points insuffisants à la confirmation",
          tx,
          now,
        });
        return fail("points_insuffisants", MESSAGES.pointsConfirmation);
      }
      depenses = parametres.seuilPointsCommande;
    } else {
      motifs.add("session_repetee");
    }
    const transition = await transitionOrder(id, "confirmee", {
      acteur: "jeune",
      changes: {
        pointsDepenses: depenses,
        signalee: motifs.size > 0,
        motifsSignalement: [...motifs],
      },
      tx,
      now,
    });
    if (!transition.ok) return fail("lien_invalide", MESSAGES.lienInvalide);
    return { ok: true as const, nouvelle: true };
  });
  if (!outcome.ok) return outcome;
  const commande = await loadCommande(id);
  if (!commande) return fail("lien_invalide", MESSAGES.lienInvalide);
  if (outcome.nouvelle) {
    const referent = commande.referent as Referent;
    if (commande.telephone) {
      await sendSms(
        "commande_confirmee",
        commande.telephone,
        {
          code: commande.code,
          creneau: creneauSms(new Date(commande.creneauDebut), new Date(commande.creneauFin)),
          structure: referent.structure,
          adresse: referent.adresse ?? "",
        },
        { commandeId: id, driver: options.driver },
      );
    }
    await sendReferentAlert(id, { driver: options.driver, now });
  }
  return { ok: true, commande: toVue(commande, now), nouvelle: outcome.nouvelle };
}

export type CancelResult =
  | { ok: true; code: string; pointsRendus: number }
  | Failure<"introuvable" | "creneau_passe" | "transition_interdite">;

/**
 * Cancellation by the young person, from the SMS link or the session, before the slot starts.
 * Points come back for a confirmed order (transitionOrder); personal data are erased.
 */
export async function cancelOrderByYouth(
  target: { jeton: string } | { jar?: CookieJar; seulementAConfirmer?: boolean },
  options: { now?: Date; driver?: SmsDriver } = {},
): Promise<CancelResult> {
  const now = options.now ?? new Date();
  let id: number | null;
  if ("jeton" in target) {
    id = await orderIdByToken(target.jeton);
  } else {
    const session = await getSession(target.jar);
    id = session
      ? await latestSessionOrderId(
          session.id,
          target.seulementAConfirmer ? ["a_confirmer"] : ["a_confirmer", "confirmee", "non_venu"],
        )
      : null;
  }
  const introuvable = fail("introuvable", "Cette commande est introuvable ou déjà terminée.");
  if (id === null) return introuvable;
  const result = await withTransaction(async (tx) => {
    const [row] = await query<{
      statut: StatutCommande;
      creneau_debut: string | Date;
      telephone: string | null;
      code: string;
    }>(
      sql`select statut::text as statut, creneau_debut, telephone, code
            from commandes where id = ${id} for update`,
      tx,
    );
    if (!row || !["a_confirmer", "confirmee", "non_venu"].includes(row.statut)) return introuvable;
    if (now.getTime() >= new Date(row.creneau_debut).getTime()) {
      return fail("creneau_passe", MESSAGES.creneauPasse);
    }
    const transition = await transitionOrder(id, "annulee", {
      acteur: "jeune",
      motif: "Annulée par le jeune",
      tx,
      now,
    });
    if (!transition.ok) return fail(transition.code, transition.message);
    return {
      ok: true as const,
      code: row.code,
      pointsRendus: transition.pointsRendus,
      telephone: row.statut === "a_confirmer" ? null : row.telephone,
    };
  });
  if (!result.ok) return result;
  if (result.telephone) {
    await sendSms(
      "commande_annulee",
      result.telephone,
      { code: result.code, lien: env.APP_URL },
      { commandeId: id, driver: options.driver },
    );
  }
  return { ok: true, code: result.code, pointsRendus: result.pointsRendus };
}
