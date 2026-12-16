import {
  boxLinesFor,
  canTransition,
  endOfLocalDay,
  formatPhone,
  formatSlot,
  isLowStock,
  LIBELLES_STATUT,
  LIBELLES_TRANCHE_AGE,
  localDate,
  normalizeOrderCode,
  normalizePhone,
  type StatutCommande,
  STATUTS_ACTIFS,
  type TrancheAge,
  validateClosures,
  validateWeeklySlots,
  type IsoWeekday,
} from "@repo/domain";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createLocalReq, generatePayloadCookie, logoutOperation } from "payload";
import { cache } from "react";
import { resetPasswordUrl } from "@/collections/Referents";
import {
  CANAUX_ALERTE,
  DUREES_ECHANGE,
  MOTIF_MAX_LENGTH,
  NOTE_MAX_LENGTH,
  ORIENTATIONS,
  ORIGINES_ORIENTATION,
  SUJETS_ABORDES,
  TYPES_REMISE,
} from "@/components/referent/options";
import { env } from "@/env";
import { containsContactDetails } from "@/lib/texte-libre";
import { MIN_PASSWORD_LENGTH } from "@/hooks/password-policy";
import type { Box, Commande, Commune, Produit, Quartier, Referent } from "@/payload-types";
import { occurrencesOf } from "./commandes/catalogue";
import { countOccupiedPlaces, lockSlot, transitionOrder } from "./commandes/etat";
import { query, sql, type Tx, withTransaction } from "./db";
import { logEvent } from "./evenements";
import { loadParametres } from "./parametres";
import { getPayload, payloadErrorName } from "./payload";
import { clientIp, consume, limitKey } from "./rate-limit";
import { creneauSms, sendEmail, sendSms } from "./notifications";
import { type CookieJar, getSessionById } from "./session";

export const LOGIN_PATH = "/referent/connexion";

export type Failure<C extends string> = { ok: false; code: C; message: string };

function fail<C extends string>(code: C, message: string): Failure<C> {
  return { ok: false, code, message };
}

export const MESSAGES = {
  identifiants: "Adresse e-mail ou mot de passe incorrect.",
  tropDeTentatives: "Trop de tentatives. Réessayez dans 15 minutes.",
  introuvable: "Cette commande est introuvable.",
  demandeEnvoyee:
    "Si un compte correspond à cette adresse, vous allez recevoir un e-mail avec un lien pour choisir un nouveau mot de passe. Pensez à vérifier vos courriers indésirables.",
  lienInvalide: "Ce lien n'est plus valable. Demandez un nouveau lien de réinitialisation.",
  motDePasseCourt: `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`,
  confirmationDifferente: "Les deux mots de passe ne sont pas identiques.",
  motDePasseActuel: "Le mot de passe actuel est incorrect.",
  creneauIndisponible: "Ce créneau n'est plus proposé. Choisissez-en un autre.",
  creneauComplet: "Ce créneau est complet. Choisissez-en un autre.",
} as const;

export {
  CANAUX_ALERTE,
  DUREES_ECHANGE,
  MOTIF_MAX_LENGTH,
  NOTE_MAX_LENGTH,
  ORIENTATIONS,
  ORIGINES_ORIENTATION,
  SUJETS_ABORDES,
  TYPES_REMISE,
};
const LOGIN_WINDOW_SECONDS = 15 * 60;
const MAX_LOGIN_PAR_ADRESSE = 10;
const MAX_LOGIN_PAR_IP = 30;
const RESET_WINDOW_SECONDS = 60 * 60;
const MAX_RESET_PAR_ADRESSE = 3;
const MAX_RESET_PAR_IP = 10;
const MAX_FERMETURES = 20;
const MAX_QUANTITE_STOCK = 9999;
const JOURS_REMISES_RECENTES = 30;

function relationId(value: number | { id: number } | null | undefined): number | null {
  if (value == null) return null;
  return typeof value === "number" ? value : value.id;
}

function asDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

/** The référent authenticated by these request headers when its record is active, else null. */
export async function referentFromHeaders(source: Headers): Promise<Referent | null> {
  const payload = await getPayload();
  const { user } = await payload.auth({ headers: source });
  if (user?.collection !== "referents" || user.actif === false) return null;
  return user;
}

export const currentReferent = cache(async (): Promise<Referent | null> =>
  referentFromHeaders(await headers()),
);

/** Server Components and Server Actions of the espace référent start here. */
export async function requireReferent(): Promise<Referent> {
  const referent = await currentReferent();
  if (!referent) redirect(LOGIN_PATH);
  return referent;
}

export type LoginResult =
  | { ok: true; referentId: number; token: string }
  | Failure<"identifiants_invalides" | "trop_de_tentatives">;

/** Checks the credentials (lockout, rate limits, inactive accounts) without touching cookies. */
export async function authenticateReferent(
  email: string,
  password: string,
  options: { ip?: string | null } = {},
): Promise<LoginResult> {
  const adresse = email.trim().toLowerCase();
  const byAddress = await consume(
    limitKey("referent-connexion", "email", adresse),
    MAX_LOGIN_PAR_ADRESSE,
    LOGIN_WINDOW_SECONDS,
  );
  const byIp = options.ip
    ? await consume(
        limitKey("referent-connexion", "ip", options.ip),
        MAX_LOGIN_PAR_IP,
        LOGIN_WINDOW_SECONDS,
      )
    : null;
  if (!byAddress.allowed || (byIp && !byIp.allowed)) {
    return fail("trop_de_tentatives", MESSAGES.tropDeTentatives);
  }
  const payload = await getPayload();
  const echecs = limitKey("referent-echec", "email", adresse);
  const maxEchecs = payload.collections.referents.config.auth.maxLoginAttempts;
  if (maxEchecs > 0 && (await recentFailures(echecs)) >= maxEchecs) {
    return fail("trop_de_tentatives", MESSAGES.tropDeTentatives);
  }
  try {
    const result = await payload.login({
      collection: "referents",
      data: { email: adresse, password },
    });
    const user = result.user;
    if (!result.token || !user || user.actif === false) {
      await recordFailure(echecs);
      return fail("identifiants_invalides", MESSAGES.identifiants);
    }
    await query(sql`delete from limites_debit where cle = ${echecs}`);
    await logEvent("referent_connexion", { referent: user.id });
    return { ok: true, referentId: user.id, token: result.token };
  } catch (error) {
    const name = payloadErrorName(error);
    if (name === "LockedAuth") return fail("trop_de_tentatives", MESSAGES.tropDeTentatives);
    if (name !== null) {
      await recordFailure(echecs);
      return fail("identifiants_invalides", MESSAGES.identifiants);
    }
    throw error;
  }
}

/**
 * Failed logins per address, unknown addresses included, in a window restarted by each failure:
 * past Payload's lockout threshold an unknown address gets the same answer as a locked account.
 */
async function recentFailures(key: string): Promise<number> {
  const since = new Date(Date.now() - LOGIN_WINDOW_SECONDS * 1000).toISOString();
  const [row] = await query<{ compteur: number }>(
    sql`select compteur::int as compteur from limites_debit
         where cle = ${key} and fenetre_debut > ${since}::timestamptz`,
  );
  return row?.compteur ?? 0;
}

async function recordFailure(key: string): Promise<void> {
  const now = new Date();
  const since = new Date(now.getTime() - LOGIN_WINDOW_SECONDS * 1000).toISOString();
  await query(
    sql`insert into limites_debit (cle, fenetre_debut, compteur)
        values (${key}, ${now.toISOString()}::timestamptz, 1)
        on conflict (cle) do update set
          compteur = case when limites_debit.fenetre_debut <= ${since}::timestamptz
                          then 1 else limites_debit.compteur + 1 end,
          fenetre_debut = ${now.toISOString()}::timestamptz,
          updated_at = now()`,
  );
}

async function setAuthCookie(token: string, jar?: CookieJar): Promise<void> {
  const payload = await getPayload();
  const auth = payload.collections.referents.config.auth;
  const cookie = generatePayloadCookie({
    collectionAuthConfig: auth,
    cookiePrefix: payload.config.cookiePrefix,
    returnCookieAsObject: true,
    token,
  });
  const store = jar ?? (await cookies());
  store.set(cookie.name, cookie.value ?? "", {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: Boolean(auth.cookies.secure),
    maxAge: auth.tokenExpiration,
  });
}

/** Login from the connexion form: on success the Payload auth cookie is set. */
export async function loginReferent(
  email: string,
  password: string,
  jar?: CookieJar,
): Promise<LoginResult> {
  const result = await authenticateReferent(email, password, { ip: await clientIp() });
  if (result.ok) await setAuthCookie(result.token, jar);
  return result;
}

/** Revokes the server session of the current user (if any) and deletes the auth cookie. */
export async function logoutReferent(): Promise<void> {
  const payload = await getPayload();
  const { user } = await payload.auth({ headers: await headers() });
  if (user) {
    const req = await createLocalReq({ user }, payload);
    await logoutOperation({
      allSessions: false,
      collection: payload.collections[user.collection],
      req,
    });
  }
  (await cookies()).delete(`${payload.config.cookiePrefix}-token`);
}

/**
 * Always answers the same sentence, whether the address exists or not. Sends the e-mail through
 * the outbox; never logs the address.
 */
export async function requestPasswordReset(
  email: string,
  options: { ip?: string | null } = {},
): Promise<{ ok: true; message: string }> {
  const done = { ok: true, message: MESSAGES.demandeEnvoyee } as const;
  const adresse = email.trim().toLowerCase();
  if (!adresse.includes("@")) return done;
  const byAddress = await consume(
    limitKey("referent-mdp", "email", adresse),
    MAX_RESET_PAR_ADRESSE,
    RESET_WINDOW_SECONDS,
  );
  const byIp = options.ip
    ? await consume(
        limitKey("referent-mdp", "ip", options.ip),
        MAX_RESET_PAR_IP,
        RESET_WINDOW_SECONDS,
      )
    : null;
  if (!byAddress.allowed || (byIp && !byIp.allowed)) return done;

  const payload = await getPayload();
  const { docs } = await payload.find({
    collection: "referents",
    where: { email: { equals: adresse } },
    depth: 0,
    limit: 1,
    select: { email: true, actif: true },
  });
  const referent = docs[0];
  if (!referent || referent.actif === false) return done;
  const token = await payload.forgotPassword({
    collection: "referents",
    data: { email: adresse },
    disableEmail: true,
  });
  if (!token) return done;
  await sendEmail({
    gabarit: "reinitialisation_mot_de_passe",
    to: referent.email,
    subject: "Réinitialisation de votre mot de passe – TuMePlay",
    text: [
      "Bonjour,",
      "",
      "Vous avez demandé à changer le mot de passe de votre espace référent TuMePlay.",
      "Pour choisir un nouveau mot de passe, ouvrez ce lien (valable 1 heure) :",
      resetPasswordUrl(token),
      "",
      "Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé.",
      "",
      "L'équipe TuMePlay Guyane",
    ].join("\n"),
    referentId: referent.id,
  });
  return done;
}

function checkNewPassword(
  password: string,
  confirmation: string,
): Failure<"mot_de_passe_invalide"> | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return fail("mot_de_passe_invalide", MESSAGES.motDePasseCourt);
  }
  if (password !== confirmation) {
    return fail("mot_de_passe_invalide", MESSAGES.confirmationDifferente);
  }
  return null;
}

export type ResetResult = { ok: true } | Failure<"mot_de_passe_invalide" | "lien_invalide">;

export async function resetReferentPassword(
  token: string,
  password: string,
  confirmation: string,
): Promise<ResetResult> {
  const invalid = checkNewPassword(password, confirmation);
  if (invalid) return invalid;
  const payload = await getPayload();
  try {
    await payload.resetPassword({
      collection: "referents",
      data: { token, password },
      overrideAccess: true,
    });
    return { ok: true };
  } catch (error) {
    const name = payloadErrorName(error);
    if (name === "ValidationError") {
      return fail("mot_de_passe_invalide", MESSAGES.motDePasseCourt);
    }
    if (name !== null) return fail("lien_invalide", MESSAGES.lienInvalide);
    throw error;
  }
}

export type ChangePasswordResult =
  | { ok: true; token: string }
  | Failure<"mot_de_passe_invalide" | "mot_de_passe_actuel" | "trop_de_tentatives">;

/** Changing the password revokes every session; the returned token opens a new one. */
export async function changeReferentPassword(
  referentId: number,
  input: { actuel: string; nouveau: string; confirmation: string },
): Promise<ChangePasswordResult> {
  const invalid = checkNewPassword(input.nouveau, input.confirmation);
  if (invalid) return invalid;
  const payload = await getPayload();
  const referent = await payload.findByID({ collection: "referents", id: referentId, depth: 0 });
  const check = await authenticateReferent(referent.email, input.actuel);
  if (!check.ok) {
    return check.code === "trop_de_tentatives"
      ? fail("trop_de_tentatives", check.message)
      : fail("mot_de_passe_actuel", MESSAGES.motDePasseActuel);
  }
  await payload.update({
    collection: "referents",
    id: referentId,
    data: { password: input.nouveau },
    depth: 0,
  });
  const login = await payload.login({
    collection: "referents",
    data: { email: referent.email, password: input.nouveau },
  });
  return { ok: true, token: login.token ?? "" };
}

/** Changes the password then re-opens the session in the browser. */
export async function changePassword(
  referentId: number,
  input: { actuel: string; nouveau: string; confirmation: string },
  jar?: CookieJar,
): Promise<ChangePasswordResult> {
  const result = await changeReferentPassword(referentId, input);
  if (result.ok && result.token) await setAuthCookie(result.token, jar);
  return result;
}

export type CommandeResume = {
  code: string;
  statut: StatutCommande;
  statutLibelle: string;
  creneau: string;
  creneauDebut: string;
  prenom: string | null;
  tranche: string;
  box: string;
  nbRappels: number;
  remiseLe: string | null;
};

export type StockBas = { produit: string; quantite: number; seuil: number };

export type TableauDeBord = {
  aujourdhui: CommandeResume[];
  aVenir: CommandeResume[];
  aRappeler: CommandeResume[];
  remisesRecentes: CommandeResume[];
  stockBas: StockBas[];
};

type ResumeRow = {
  code: string;
  statut: StatutCommande;
  creneau_debut: string | Date;
  creneau_fin: string | Date;
  prenom: string | null;
  tranche_age: TrancheAge;
  nb_rappels: number | null;
  remise_le: string | Date | null;
  box: string;
};

function toResume(row: ResumeRow): CommandeResume {
  const debut = asDate(row.creneau_debut);
  return {
    code: row.code,
    statut: row.statut,
    statutLibelle: LIBELLES_STATUT[row.statut],
    creneau: formatSlot(debut, asDate(row.creneau_fin)),
    creneauDebut: debut.toISOString(),
    prenom: STATUTS_ACTIFS.includes(row.statut) ? row.prenom : null,
    tranche: LIBELLES_TRANCHE_AGE[row.tranche_age] ?? row.tranche_age,
    box: row.box,
    nbRappels: Number(row.nb_rappels ?? 0),
    remiseLe: row.remise_le ? asDate(row.remise_le).toISOString() : null,
  };
}

async function lowStock(referentId: number, seuilParDefaut: number): Promise<StockBas[]> {
  const rows = await query<{ nom: string; quantite: number; seuil: number }>(
    sql`select p.nom, s.quantite::int as quantite,
               coalesce(s.seuil_alerte, ${seuilParDefaut})::int as seuil
          from stocks s join produits p on p.id = s.produit_id
         where s.referent_id = ${referentId} and coalesce(p.actif, true)
         order by s.quantite, p.nom`,
  );
  return rows
    .filter((row) => isLowStock(row.quantite, row.seuil))
    .map((row) => ({ produit: row.nom, quantite: row.quantite, seuil: row.seuil }));
}

export async function getDashboard(
  referentId: number,
  options: { now?: Date } = {},
): Promise<TableauDeBord> {
  const now = options.now ?? new Date();
  const finDuJour = endOfLocalDay(now).getTime();
  const depuis = new Date(now.getTime() - JOURS_REMISES_RECENTES * 86_400_000).toISOString();
  const rows = await query<ResumeRow>(
    sql`select c.code, c.statut::text as statut, c.creneau_debut, c.creneau_fin, c.prenom,
               c.tranche_age::text as tranche_age, c.nb_rappels::int as nb_rappels, c.remise_le,
               b.titre as box
          from commandes c join boxes b on b.id = c.box_id
         where c.referent_id = ${referentId}
           and (c.statut in ('confirmee', 'non_venu')
                or (c.statut = 'remise' and c.remise_le >= ${depuis}::timestamptz))
         order by c.creneau_debut`,
  );
  const resumes = rows.map(toResume);
  const confirmees = resumes.filter((r) => r.statut === "confirmee");
  const parametres = await loadParametres();
  return {
    aujourdhui: confirmees.filter((r) => new Date(r.creneauDebut).getTime() <= finDuJour),
    aVenir: confirmees.filter((r) => new Date(r.creneauDebut).getTime() > finDuJour),
    aRappeler: resumes.filter((r) => r.statut === "non_venu"),
    remisesRecentes: resumes
      .filter((r) => r.statut === "remise")
      .toSorted((a, b) => (b.remiseLe ?? "").localeCompare(a.remiseLe ?? ""))
      .slice(0, 10),
    stockBas: await lowStock(referentId, parametres.seuilStockBasParDefaut),
  };
}

export type ActionsCommande = {
  remettre: boolean;
  nonVenu: boolean;
  rappel: boolean;
  reprogrammer: boolean;
  annuler: boolean;
};

export type CommandeDetail = {
  code: string;
  statut: StatutCommande;
  statutLibelle: string;
  prenom: string | null;
  tranche: string;
  commune: string | null;
  quartier: string | null;
  box: { titre: string; surMesure: boolean };
  langueLivret: "fr" | "nenge" | null;
  produits: { nom: string; quantite: number }[];
  creneau: string;
  creneauDebut: string;
  telephone: { affiche: string; lien: string } | null;
  quiz: { points: number; quizTermines: number; themes: string[] } | null;
  dejaRemises: { nombre: number; derniereLe: string | null } | null;
  nbRappels: number;
  dernierRappelLe: string | null;
  annulationMotif: string | null;
  remise: {
    type: (typeof TYPES_REMISE)[number] | null;
    boxRemise: string | null;
    produitsRemis: { nom: string; quantite: number }[];
    origineOrientation: string | null;
    sujetsAbordes: string[];
    orientations: string[];
    dureeEchange: string | null;
    note: string | null;
  } | null;
  historique: { date: string; statut: string; acteur: string; detail: string | null }[];
  actions: ActionsCommande;
};

function boxLines(
  box: Box,
): { produitId: number; quantite: number; langue: "fr" | "nenge" | null }[] {
  return (box.contenu ?? []).flatMap((ligne) => {
    const produitId = relationId(ligne.produit);
    return produitId === null
      ? []
      : [{ produitId, quantite: Number(ligne.quantite ?? 1), langue: ligne.langue ?? null }];
  });
}

function produitNom(value: number | Produit | null | undefined): string {
  return value && typeof value === "object" ? value.nom : "Article";
}

/** Products the young person receives for the ordered box (chosen items or the booklet-language lines). */
function orderedLines(commande: Commande, box: Box): { produitId: number; quantite: number }[] {
  if ((commande.produitsChoisis ?? []).length > 0) {
    return (commande.produitsChoisis ?? []).flatMap((ligne) => {
      const produitId = relationId(ligne.produit);
      return produitId === null ? [] : [{ produitId, quantite: Number(ligne.quantite) }];
    });
  }
  return boxLinesFor(boxLines(box), commande.langueLivret ?? null);
}

async function findOwnOrderDoc(referentId: number, code: string): Promise<Commande | null> {
  const normalized = normalizeOrderCode(code);
  if (!normalized) return null;
  const payload = await getPayload();
  const { docs } = await payload.find({
    collection: "commandes",
    where: {
      and: [
        { code: { equals: normalized } },
        { referent: { equals: referentId } },
        { statut: { not_equals: "a_confirmer" } },
      ],
    },
    depth: 2,
    limit: 1,
  });
  return docs[0] ?? null;
}

function availableActions(statut: StatutCommande, debut: Date, now: Date): ActionsCommande {
  return {
    remettre: canTransition(statut, "remise"),
    nonVenu: statut === "confirmee" && now.getTime() >= debut.getTime(),
    rappel: statut === "non_venu",
    reprogrammer: statut === "non_venu",
    annuler: canTransition(statut, "annulee"),
  };
}

/**
 * One of the référent's own orders, or null (unknown code, another référent's order, or an order
 * still awaiting its SMS confirmation: its first name and number are not verified yet).
 */
export async function getOrder(
  referentId: number,
  code: string,
  options: { now?: Date } = {},
): Promise<CommandeDetail | null> {
  const now = options.now ?? new Date();
  const commande = await findOwnOrderDoc(referentId, code);
  if (!commande) return null;
  const payload = await getPayload();
  const box = commande.box as Box;
  const produitsParId = new Map<number, string>();
  for (const ligne of box.contenu ?? []) {
    if (typeof ligne.produit === "object") produitsParId.set(ligne.produit.id, ligne.produit.nom);
  }
  for (const ligne of commande.produitsChoisis ?? []) {
    if (typeof ligne.produit === "object") produitsParId.set(ligne.produit.id, ligne.produit.nom);
  }
  const debut = new Date(commande.creneauDebut);
  const actif = STATUTS_ACTIFS.includes(commande.statut);

  let dejaRemises: CommandeDetail["dejaRemises"] = null;
  if (commande.telephoneHash && commande.telephoneHash !== "efface") {
    const [row] = await query<{ nombre: number; derniere: string | Date | null }>(
      sql`select count(*)::int as nombre, max(remise_le) as derniere from commandes
           where telephone_hash = ${commande.telephoneHash} and statut = 'remise'
             and id <> ${commande.id}`,
    );
    dejaRemises = {
      nombre: row?.nombre ?? 0,
      derniereLe: row?.derniere ? asDate(row.derniere).toISOString() : null,
    };
  }

  let quiz: CommandeDetail["quiz"] = null;
  const sessionId = relationId(commande.session as number | { id: number } | null);
  if (sessionId !== null) {
    const session = await getSessionById(sessionId);
    if (session) {
      const { docs } =
        session.themesTermines.length > 0
          ? await payload.find({
              collection: "themes",
              where: { id: { in: session.themesTermines } },
              depth: 0,
              pagination: false,
              select: { titre: true },
            })
          : { docs: [] };
      quiz = {
        points: session.points,
        quizTermines: session.quizTermines,
        themes: docs.map((theme) => theme.titre),
      };
    }
  }

  const phone = actif && commande.telephone ? normalizePhone(commande.telephone) : null;
  const remise = commande.remise;
  return {
    code: commande.code,
    statut: commande.statut,
    statutLibelle: LIBELLES_STATUT[commande.statut],
    prenom: actif ? (commande.prenom ?? null) : null,
    tranche: LIBELLES_TRANCHE_AGE[commande.trancheAge] ?? commande.trancheAge,
    commune: typeof commande.commune === "object" ? (commande.commune as Commune).nom : null,
    quartier:
      commande.quartier && typeof commande.quartier === "object"
        ? (commande.quartier as Quartier).nom
        : null,
    box: { titre: box.titre, surMesure: box.type === "sur_mesure" },
    langueLivret: commande.langueLivret ?? null,
    produits: orderedLines(commande, box).map(({ produitId, quantite }) => ({
      nom: produitsParId.get(produitId) ?? "Article",
      quantite,
    })),
    creneau: formatSlot(debut, new Date(commande.creneauFin)),
    creneauDebut: debut.toISOString(),
    telephone: phone?.ok ? { affiche: formatPhone(phone.e164), lien: `tel:${phone.e164}` } : null,
    quiz,
    dejaRemises,
    nbRappels: Number(commande.nbRappels ?? 0),
    dernierRappelLe: commande.dernierRappelLe ?? null,
    annulationMotif: commande.statut === "annulee" ? (commande.annulationMotif ?? null) : null,
    remise:
      commande.statut === "remise" && remise?.type
        ? {
            type: remise.type,
            boxRemise:
              remise.boxRemise && typeof remise.boxRemise === "object"
                ? remise.boxRemise.titre
                : null,
            produitsRemis: (remise.produitsRemis ?? []).map((ligne) => ({
              nom: produitNom(ligne.produit),
              quantite: Number(ligne.quantite),
            })),
            origineOrientation: remise.origineOrientation ?? null,
            sujetsAbordes: remise.sujetsAbordes ?? [],
            orientations: remise.orientations ?? [],
            dureeEchange: remise.dureeEchange ?? null,
            note: remise.note ?? null,
          }
        : null,
    historique: (commande.historique ?? []).map((entree) => ({
      date: entree.date,
      statut: LIBELLES_STATUT[entree.statut],
      acteur: entree.acteur,
      detail: entree.detail ?? null,
    })),
    actions: availableActions(commande.statut, debut, now),
  };
}

type OwnOrderRow = {
  id: number;
  code: string;
  statut: StatutCommande;
  creneau_debut: string | Date;
  creneau_fin: string | Date;
  telephone: string | null;
  consentement_sms: boolean | null;
};

/** Locks the référent's own confirmed-or-later order; anything else reads as unknown. */
async function lockOwnOrder(tx: Tx, referentId: number, code: string): Promise<OwnOrderRow | null> {
  const normalized = normalizeOrderCode(code);
  if (!normalized) return null;
  const [row] = await query<OwnOrderRow>(
    sql`select id, code, statut::text as statut, creneau_debut, creneau_fin, telephone,
               consentement_sms
          from commandes
         where code = ${normalized} and referent_id = ${referentId} and statut <> 'a_confirmer'
         for update`,
    tx,
  );
  return row ?? null;
}

export type RemiseInput = {
  type: (typeof TYPES_REMISE)[number];
  boxRemiseId?: number | null;
  produitsRemis?: { produitId: number; quantite: number }[];
  origineOrientation: (typeof ORIGINES_ORIENTATION)[number];
  sujetsAbordes: (typeof SUJETS_ABORDES)[number][];
  orientations: (typeof ORIENTATIONS)[number][];
  dureeEchange: (typeof DUREES_ECHANGE)[number];
  note?: string | null;
};

/** The hand-over form as posted: any choice may be missing or outside its list. */
export type RemiseSaisie = {
  type: string;
  boxRemiseId?: number | null;
  produitsRemis?: { produitId: number; quantite: number }[];
  origineOrientation: string;
  sujetsAbordes: readonly string[];
  orientations: readonly string[];
  dureeEchange: string;
  note?: string | null;
};

/** In the order of the form, so the first one is the first to correct. */
export const CHAMPS_REMISE = [
  "type",
  "boxRemise",
  "produitsRemis",
  "origineOrientation",
  "orientations",
  "dureeEchange",
  "note",
] as const;

export type RemiseChamp = (typeof CHAMPS_REMISE)[number];

export type ErreursRemise = Partial<Record<RemiseChamp, string>>;

type HandOverFailure =
  | Failure<"introuvable" | "transition_interdite">
  | (Failure<"remise_invalide"> & { champ: RemiseChamp; erreurs: ErreursRemise });

export type HandOverResult = { ok: true; stockInsuffisant: string[] } | HandOverFailure;

function includes<T extends string>(list: readonly T[], value: string): value is T {
  return (list as readonly string[]).includes(value);
}

/** Every field error of the form at once; `champ` is the first field to correct. */
function invalidRemise(erreurs: ErreursRemise): HandOverFailure {
  const champs = CHAMPS_REMISE.filter((champ) => erreurs[champ]);
  const champ = champs[0] ?? "type";
  const message =
    champs.length === 1
      ? (erreurs[champ] ?? "")
      : `${champs.length} champs sont à corriger : ils sont signalés dans le formulaire.`;
  return { ...fail("remise_invalide", message), champ, erreurs };
}

/** Checks that need no database; the products and the other box are checked with the order. */
function checkRemise(saisie: RemiseSaisie): { input: RemiseInput | null; erreurs: ErreursRemise } {
  const erreurs: ErreursRemise = {};
  const type = includes(TYPES_REMISE, saisie.type) ? saisie.type : null;
  if (!type) erreurs.type = "Indiquez ce qui a été remis.";
  if (type === "autre_box" && !saisie.boxRemiseId) {
    erreurs.boxRemise = "Choisissez la box que vous avez remise.";
  }
  const lignes = saisie.produitsRemis ?? [];
  if (type === "kit_partiel") {
    const ids = lignes.map((ligne) => ligne.produitId);
    if (lignes.length === 0) {
      erreurs.produitsRemis = "Indiquez au moins un article remis.";
    } else if (new Set(ids).size !== ids.length) {
      erreurs.produitsRemis = "Chaque article ne doit apparaître qu'une fois.";
    } else if (
      lignes.some(
        (ligne) => !Number.isInteger(ligne.quantite) || ligne.quantite < 1 || ligne.quantite > 20,
      )
    ) {
      erreurs.produitsRemis = "Indiquez une quantité entre 1 et 20 pour chaque article.";
    }
  }
  const origine = includes(ORIGINES_ORIENTATION, saisie.origineOrientation)
    ? saisie.origineOrientation
    : null;
  if (!origine) erreurs.origineOrientation = "Indiquez l'origine de l'orientation.";
  const orientations = saisie.orientations.filter((value) => includes(ORIENTATIONS, value));
  if (orientations.length === 0) {
    erreurs.orientations = "Indiquez l'orientation proposée (ou « Aucune »).";
  } else if (orientations.includes("aucune") && orientations.length > 1) {
    erreurs.orientations = "« Aucune » ne peut pas être cochée avec une autre orientation.";
  }
  const duree = includes(DUREES_ECHANGE, saisie.dureeEchange) ? saisie.dureeEchange : null;
  if (!duree) erreurs.dureeEchange = "Indiquez la durée de l'échange.";
  const note = saisie.note?.trim() || null;
  if (note && note.length > NOTE_MAX_LENGTH) {
    erreurs.note = `La note ne doit pas dépasser ${NOTE_MAX_LENGTH} caractères.`;
  } else if (note && containsContactDetails(note)) {
    erreurs.note = "La note ne doit contenir ni numéro de téléphone ni adresse e-mail.";
  }
  if (!type || !origine || !duree || Object.keys(erreurs).length > 0)
    return { input: null, erreurs };
  return {
    input: {
      type,
      boxRemiseId: saisie.boxRemiseId ?? null,
      produitsRemis: lignes,
      origineOrientation: origine,
      sujetsAbordes: [
        ...new Set(saisie.sujetsAbordes.filter((value) => includes(SUJETS_ABORDES, value))),
      ],
      orientations: [...new Set(orientations)],
      dureeEchange: duree,
      note,
    },
    erreurs,
  };
}

type LignesRemises =
  | { ok: true; lignes: { produitId: number; quantite: number }[] }
  | { ok: false; champ: "boxRemise" | "produitsRemis"; message: string };

async function remisedLines(
  saisie: RemiseSaisie,
  commande: Commande,
  tx: Tx,
): Promise<LignesRemises> {
  const payload = await getPayload();
  if (saisie.type === "box_commandee") {
    return { ok: true, lignes: orderedLines(commande, commande.box as Box) };
  }
  if (saisie.type === "autre_box") {
    const box = saisie.boxRemiseId
      ? await payload.findByID({
          collection: "boxes",
          id: saisie.boxRemiseId,
          depth: 0,
          disableErrors: true,
          req: tx.req,
        })
      : null;
    if (!box || box.actif === false) {
      return { ok: false, champ: "boxRemise", message: "Choisissez la box que vous avez remise." };
    }
    const langues = box.languesLivret ?? [];
    const langue =
      commande.langueLivret && langues.includes(commande.langueLivret)
        ? commande.langueLivret
        : (langues[0] ?? null);
    return { ok: true, lignes: boxLinesFor(boxLines(box), langue) };
  }
  const lignes = saisie.produitsRemis ?? [];
  const ids = lignes.map((ligne) => ligne.produitId);
  const { totalDocs } = await payload.count({
    collection: "produits",
    where: { and: [{ id: { in: ids } }, { actif: { not_equals: false } }] },
    req: tx.req,
  });
  if (totalDocs !== ids.length) {
    return {
      ok: false,
      champ: "produitsRemis",
      message: "Un des articles choisis n'est plus disponible.",
    };
  }
  return { ok: true, lignes };
}

/**
 * Hand-over: status `remise`, anonymous exchange facts, stock decrement (never below 0), erasure.
 * A refused form reports every invalid field in `erreurs`.
 */
export async function handOver(
  referentId: number,
  code: string,
  saisie: RemiseSaisie,
  options: { now?: Date } = {},
): Promise<HandOverResult> {
  const checked = checkRemise(saisie);
  return withTransaction(async (tx) => {
    const own = await lockOwnOrder(tx, referentId, code);
    if (!own) return fail("introuvable", MESSAGES.introuvable);
    if (!canTransition(own.statut, "remise")) {
      return fail(
        "transition_interdite",
        `Cette commande est « ${LIBELLES_STATUT[own.statut]} » : elle ne peut plus être remise.`,
      );
    }
    const payload = await getPayload();
    const commande = await payload.findByID({
      collection: "commandes",
      id: own.id,
      depth: 1,
      req: tx.req,
    });
    const erreurs = { ...checked.erreurs };
    const lignes =
      erreurs.type || erreurs.boxRemise || erreurs.produitsRemis
        ? null
        : await remisedLines(saisie, commande, tx);
    if (lignes && !lignes.ok) erreurs[lignes.champ] = lignes.message;
    const input = checked.input;
    if (!input || !lignes?.ok || Object.keys(erreurs).length > 0) return invalidRemise(erreurs);

    const transition = await transitionOrder(own.id, "remise", {
      acteur: "referent",
      tx,
      now: options.now,
      changes: {
        remise: {
          type: input.type,
          boxRemise: input.type === "autre_box" ? (input.boxRemiseId ?? null) : null,
          produitsRemis:
            input.type === "kit_partiel"
              ? (input.produitsRemis ?? []).map(({ produitId, quantite }) => ({
                  produit: produitId,
                  quantite,
                }))
              : [],
          origineOrientation: input.origineOrientation,
          sujetsAbordes: input.sujetsAbordes,
          orientations: input.orientations,
          dureeEchange: input.dureeEchange,
          note: input.note ?? null,
        },
      },
    });
    if (!transition.ok) return transition;

    const parProduit = new Map<number, number>();
    for (const { produitId, quantite } of lignes.lignes) {
      parProduit.set(produitId, (parProduit.get(produitId) ?? 0) + quantite);
    }
    const stockInsuffisant: string[] = [];
    for (const [produitId, quantite] of parProduit) {
      const [row] = await query<{ avant: number; nom: string }>(
        sql`update stocks s set quantite = greatest(s.quantite - ${quantite}, 0), updated_at = now()
              from stocks avant join produits p on p.id = avant.produit_id
             where s.id = avant.id and s.referent_id = ${referentId} and s.produit_id = ${produitId}
         returning avant.quantite::int as avant, p.nom`,
        tx,
      );
      if (row && row.avant < quantite) stockInsuffisant.push(row.nom);
    }
    return { ok: true, stockInsuffisant };
  });
}

export type OrderActionResult =
  | { ok: true }
  | Failure<"introuvable" | "transition_interdite" | "trop_tot" | "motif_invalide">;

export async function markNoShow(
  referentId: number,
  code: string,
  options: { now?: Date } = {},
): Promise<OrderActionResult> {
  const now = options.now ?? new Date();
  return withTransaction(async (tx) => {
    const own = await lockOwnOrder(tx, referentId, code);
    if (!own) return fail("introuvable", MESSAGES.introuvable);
    if (own.statut === "confirmee" && now.getTime() < asDate(own.creneau_debut).getTime()) {
      return fail(
        "trop_tot",
        "Vous pourrez indiquer que le jeune n'est pas venu une fois le créneau commencé.",
      );
    }
    const result = await transitionOrder(own.id, "non_venu", { acteur: "referent", tx, now });
    return result.ok ? { ok: true } : result;
  });
}

export async function logCallback(
  referentId: number,
  code: string,
  options: { now?: Date } = {},
): Promise<OrderActionResult> {
  const now = options.now ?? new Date();
  return withTransaction(async (tx) => {
    const own = await lockOwnOrder(tx, referentId, code);
    if (!own) return fail("introuvable", MESSAGES.introuvable);
    if (own.statut !== "non_venu") {
      return fail("transition_interdite", "Le rappel concerne les jeunes qui ne sont pas venus.");
    }
    const payload = await getPayload();
    const commande = await payload.findByID({
      collection: "commandes",
      id: own.id,
      depth: 0,
      req: tx.req,
    });
    await payload.update({
      collection: "commandes",
      id: own.id,
      data: {
        nbRappels: Number(commande.nbRappels ?? 0) + 1,
        dernierRappelLe: now.toISOString(),
        historique: [
          ...(commande.historique ?? []),
          {
            date: now.toISOString(),
            statut: "non_venu",
            acteur: "referent",
            detail: "Rappel effectué",
          },
        ],
      },
      depth: 0,
      req: tx.req,
    });
    await logEvent(
      "rappel_effectue",
      {
        referent: referentId,
        commune: relationId(commande.commune),
        trancheAge: commande.trancheAge,
      },
      { tx },
    );
    return { ok: true };
  });
}

export type CreneauLibre = {
  cle: string;
  libelle: string;
  debut: string;
  placesRestantes: number;
};

/** Upcoming occurrences of the référent's own slots with their remaining places. */
export async function listFreeSlots(
  referentId: number,
  options: { now?: Date } = {},
): Promise<CreneauLibre[]> {
  const now = options.now ?? new Date();
  const payload = await getPayload();
  const referent = await payload.findByID({ collection: "referents", id: referentId, depth: 0 });
  const parametres = await loadParametres();
  const occurrences = occurrencesOf(referent, parametres, now);
  const result: CreneauLibre[] = [];
  for (const slot of occurrences) {
    const taken = await countOccupiedPlaces(referentId, slot.debut, { now });
    result.push({
      cle: slot.cle,
      libelle: formatSlot(slot.debut, slot.fin),
      debut: slot.debut.toISOString(),
      placesRestantes: Math.max(0, slot.capacite - taken),
    });
  }
  return result;
}

export type RescheduleResult =
  | { ok: true; creneau: string }
  | Failure<"introuvable" | "transition_interdite" | "creneau_indisponible" | "creneau_complet">;

/** A no-show gets a new slot among the référent's free occurrences; the young person gets an SMS. */
export async function reschedule(
  referentId: number,
  code: string,
  creneauCle: string,
  options: { now?: Date } = {},
): Promise<RescheduleResult> {
  const now = options.now ?? new Date();
  const payload = await getPayload();
  const referent = await payload.findByID({ collection: "referents", id: referentId, depth: 0 });
  const parametres = await loadParametres();
  const slot = occurrencesOf(referent, parametres, now).find((o) => o.cle === creneauCle);
  const result = await withTransaction(async (tx) => {
    const own = await lockOwnOrder(tx, referentId, code);
    if (!own) return fail("introuvable", MESSAGES.introuvable);
    if (own.statut !== "non_venu") {
      return fail(
        "transition_interdite",
        "Seule une commande dont le jeune n'est pas venu peut être reprogrammée.",
      );
    }
    if (!slot) return fail("creneau_indisponible", MESSAGES.creneauIndisponible);
    await lockSlot(tx, referentId, slot.debut);
    if ((await countOccupiedPlaces(referentId, slot.debut, { tx, now })) >= slot.capacite) {
      return fail("creneau_complet", MESSAGES.creneauComplet);
    }
    const libelle = formatSlot(slot.debut, slot.fin);
    const transition = await transitionOrder(own.id, "confirmee", {
      acteur: "referent",
      tx,
      now,
      detail: `Reprogrammée : ${libelle}`,
      changes: {
        creneauDebut: slot.debut.toISOString(),
        creneauFin: slot.fin.toISOString(),
        rappelEnvoyeLe: null,
      },
    });
    if (!transition.ok) return transition;
    return { ok: true as const, creneau: libelle, own };
  });
  if (!result.ok) return result;
  if (result.own.telephone && result.own.consentement_sms !== false && slot) {
    await sendSms(
      "commande_reprogrammee",
      result.own.telephone,
      {
        creneau: creneauSms(slot.debut, slot.fin),
        structure: referent.structure,
        code: result.own.code,
      },
      { commandeId: result.own.id },
    );
  }
  return { ok: true, creneau: result.creneau };
}

export type CancelResult =
  | { ok: true; pointsRendus: number }
  | Failure<"introuvable" | "transition_interdite" | "motif_invalide">;

/** Cancellation by the référent: points refunded when spent, personal data erased, SMS to the young person. */
export async function cancelByReferent(
  referentId: number,
  code: string,
  motif: string,
  options: { now?: Date } = {},
): Promise<CancelResult> {
  const raison = motif.trim();
  if (raison.length < 3 || raison.length > MOTIF_MAX_LENGTH) {
    return fail(
      "motif_invalide",
      `Indiquez le motif de l'annulation (entre 3 et ${MOTIF_MAX_LENGTH} caractères).`,
    );
  }
  if (containsContactDetails(raison)) {
    return fail(
      "motif_invalide",
      "Le motif ne doit contenir ni numéro de téléphone ni adresse e-mail.",
    );
  }
  const result = await withTransaction(async (tx) => {
    const own = await lockOwnOrder(tx, referentId, code);
    if (!own) return fail("introuvable", MESSAGES.introuvable);
    const transition = await transitionOrder(own.id, "annulee", {
      acteur: "referent",
      tx,
      now: options.now,
      motif: raison,
    });
    if (!transition.ok) return transition;
    return { ok: true as const, pointsRendus: transition.pointsRendus, own };
  });
  if (!result.ok) return result;
  if (result.own.telephone && result.own.consentement_sms !== false) {
    await sendSms(
      "commande_annulee",
      result.own.telephone,
      { code: result.own.code, lien: env.APP_URL },
      { commandeId: result.own.id },
    );
  }
  return { ok: true, pointsRendus: result.pointsRendus };
}

export type CreneauSaisi = { jour: number; debut: string; fin: string; capacite: number };
export type FermetureSaisie = { du: string; au: string; motif?: string | null };

export type SaveSlotsResult = { ok: true } | Failure<"creneaux_invalides" | "fermetures_invalides">;

export async function saveSlots(
  referentId: number,
  creneaux: CreneauSaisi[],
  fermetures: FermetureSaisie[],
): Promise<SaveSlotsResult> {
  const slotError = validateWeeklySlots(
    creneaux.map((c) => ({ ...c, jour: c.jour as IsoWeekday })),
  );
  if (slotError) return fail("creneaux_invalides", slotError);
  if (fermetures.length > MAX_FERMETURES) {
    return fail(
      "fermetures_invalides",
      `Vous pouvez enregistrer ${MAX_FERMETURES} périodes de fermeture au maximum.`,
    );
  }
  const closureError = validateClosures(fermetures.map(({ du, au }) => ({ du, au })));
  if (closureError) return fail("fermetures_invalides", closureError);
  if (fermetures.some((f) => (f.motif ?? "").trim().length > 80)) {
    return fail(
      "fermetures_invalides",
      "Le motif d'une fermeture ne doit pas dépasser 80 caractères.",
    );
  }
  const payload = await getPayload();
  await payload.update({
    collection: "referents",
    id: referentId,
    data: {
      creneaux: creneaux.map((c) => ({
        jour: String(c.jour) as NonNullable<Referent["creneaux"]>[number]["jour"],
        debut: c.debut,
        fin: c.fin,
        capacite: c.capacite,
      })),
      // Noon UTC is the same calendar day in Cayenne, like the back-office date picker.
      fermetures: fermetures.map((f) => ({
        du: `${f.du}T12:00:00.000Z`,
        au: `${f.au}T12:00:00.000Z`,
        motif: f.motif?.trim() || null,
      })),
    },
    depth: 0,
  });
  return { ok: true };
}

export type LigneStock = {
  produitId: number;
  produit: string;
  quantite: number;
  seuilAlerte: number | null;
  seuilEffectif: number;
  bas: boolean;
};

/** Every active product with the référent's quantity (0 when no stock line exists yet). */
export async function listStock(referentId: number): Promise<LigneStock[]> {
  const parametres = await loadParametres();
  const rows = await query<{
    produit_id: number;
    nom: string;
    quantite: number | null;
    seuil_alerte: number | null;
  }>(
    sql`select p.id as produit_id, p.nom, s.quantite::int as quantite,
               s.seuil_alerte::int as seuil_alerte
          from produits p
          left join stocks s on s.produit_id = p.id and s.referent_id = ${referentId}
         where coalesce(p.actif, true)
         order by p.ordre nulls last, p.nom`,
  );
  return rows.map((row) => {
    const quantite = row.quantite ?? 0;
    const seuilEffectif = row.seuil_alerte ?? parametres.seuilStockBasParDefaut;
    return {
      produitId: row.produit_id,
      produit: row.nom,
      quantite,
      seuilAlerte: row.seuil_alerte,
      seuilEffectif,
      bas: row.quantite !== null && isLowStock(quantite, seuilEffectif),
    };
  });
}

export type SaveStockResult = { ok: true } | Failure<"stock_invalide">;

export async function saveStock(
  referentId: number,
  lignes: { produitId: number; quantite: number; seuilAlerte: number | null }[],
): Promise<SaveStockResult> {
  const invalid = lignes.find(
    (l) =>
      !Number.isInteger(l.quantite) ||
      l.quantite < 0 ||
      l.quantite > MAX_QUANTITE_STOCK ||
      (l.seuilAlerte !== null &&
        (!Number.isInteger(l.seuilAlerte) ||
          l.seuilAlerte < 0 ||
          l.seuilAlerte > MAX_QUANTITE_STOCK)),
  );
  if (invalid) {
    return fail(
      "stock_invalide",
      `Les quantités et les seuils sont des nombres entiers entre 0 et ${MAX_QUANTITE_STOCK}.`,
    );
  }
  const payload = await getPayload();
  return withTransaction(async (tx) => {
    for (const ligne of lignes) {
      const updated = await query<{ id: number }>(
        sql`update stocks set quantite = ${ligne.quantite}, seuil_alerte = ${ligne.seuilAlerte},
                              updated_at = now()
             where referent_id = ${referentId} and produit_id = ${ligne.produitId}
         returning id`,
        tx,
      );
      if (updated.length > 0) continue;
      const produit = await payload.findByID({
        collection: "produits",
        id: ligne.produitId,
        depth: 0,
        disableErrors: true,
        req: tx.req,
      });
      if (!produit || produit.actif === false) {
        return fail("stock_invalide", "Un des articles n'est plus proposé.");
      }
      if (ligne.quantite === 0 && ligne.seuilAlerte === null) continue;
      await payload.create({
        collection: "stocks",
        data: {
          referent: referentId,
          produit: ligne.produitId,
          quantite: ligne.quantite,
          seuilAlerte: ligne.seuilAlerte,
        },
        depth: 0,
        req: tx.req,
      });
    }
    return { ok: true as const };
  });
}

export type ProfilInput = {
  structure: string;
  adresse: string;
  horaires: string;
  canalAlerte: (typeof CANAUX_ALERTE)[number];
  telephoneAlerte: string;
};

export type ProfilChamp = keyof ProfilInput;

export type SaveProfileResult =
  | { ok: true }
  | (Failure<"profil_invalide"> & { champ: ProfilChamp });

export async function saveProfile(
  referentId: number,
  input: ProfilInput,
): Promise<SaveProfileResult> {
  const invalid = (champ: ProfilChamp, message: string): SaveProfileResult => ({
    ...fail("profil_invalide", message),
    champ,
  });
  const structure = input.structure.trim().replace(/\s+/g, " ");
  if (structure.length < 2 || structure.length > 80) {
    return invalid("structure", "Indiquez le nom de la structure (2 à 80 caractères).");
  }
  if (input.adresse.trim().length > 300) {
    return invalid("adresse", "L'adresse ne doit pas dépasser 300 caractères.");
  }
  if (input.horaires.trim().length > 500) {
    return invalid("horaires", "Les horaires ne doivent pas dépasser 500 caractères.");
  }
  let telephone: string | null = null;
  if (input.telephoneAlerte.trim()) {
    const phone = normalizePhone(input.telephoneAlerte);
    if (!phone.ok) {
      return invalid(
        "telephoneAlerte",
        "Ce numéro n'est pas un numéro de portable valide. Exemple : 06 94 12 34 56.",
      );
    }
    telephone = phone.e164;
  } else if (input.canalAlerte !== "email") {
    return invalid(
      "telephoneAlerte",
      "Indiquez le numéro de portable qui recevra les alertes SMS.",
    );
  }
  const payload = await getPayload();
  await payload.update({
    collection: "referents",
    id: referentId,
    data: {
      structure,
      adresse: input.adresse.trim() || null,
      horaires: input.horaires.trim() || null,
      canalAlerte: input.canalAlerte,
      telephoneAlerte: telephone,
    },
    depth: 0,
  });
  return { ok: true };
}

export type Profil = {
  structure: string;
  email: string;
  commune: string | null;
  adresse: string;
  horaires: string;
  canalAlerte: (typeof CANAUX_ALERTE)[number];
  telephoneAlerte: string;
};

export async function getProfile(referentId: number): Promise<Profil> {
  const payload = await getPayload();
  const referent = await payload.findByID({ collection: "referents", id: referentId, depth: 1 });
  const phone = referent.telephoneAlerte ? normalizePhone(referent.telephoneAlerte) : null;
  return {
    structure: referent.structure,
    email: referent.email,
    commune: typeof referent.commune === "object" ? referent.commune.nom : null,
    adresse: referent.adresse ?? "",
    horaires: referent.horaires ?? "",
    canalAlerte: referent.canalAlerte ?? "email",
    telephoneAlerte: phone?.ok ? formatPhone(phone.e164) : (referent.telephoneAlerte ?? ""),
  };
}

export type Planning = {
  creneaux: CreneauSaisi[];
  fermetures: { du: string; au: string; motif: string }[];
};

export async function getPlanning(referentId: number): Promise<Planning> {
  const payload = await getPayload();
  const referent = await payload.findByID({ collection: "referents", id: referentId, depth: 0 });
  return {
    creneaux: (referent.creneaux ?? []).map((c) => ({
      jour: Number(c.jour),
      debut: c.debut,
      fin: c.fin,
      capacite: Number(c.capacite),
    })),
    fermetures: (referent.fermetures ?? []).map((f) => ({
      du: localDate(new Date(f.du)),
      au: localDate(new Date(f.au)),
      motif: f.motif ?? "",
    })),
  };
}

export type BoxOption = { id: number; titre: string };
export type ProduitOption = { id: number; nom: string };

/** Choices of the hand-over form. */
export async function handOverOptions(): Promise<{
  boxes: BoxOption[];
  produits: ProduitOption[];
}> {
  const payload = await getPayload();
  const [boxes, produits] = await Promise.all([
    payload.find({
      collection: "boxes",
      where: { actif: { not_equals: false } },
      sort: ["ordre", "titre"],
      depth: 0,
      pagination: false,
      select: { titre: true },
    }),
    payload.find({
      collection: "produits",
      where: { actif: { not_equals: false } },
      sort: ["ordre", "nom"],
      depth: 0,
      pagination: false,
      select: { nom: true },
    }),
  ]);
  return {
    boxes: boxes.docs.map((b) => ({ id: b.id, titre: b.titre })),
    produits: produits.docs.map((p) => ({ id: p.id, nom: p.nom })),
  };
}
