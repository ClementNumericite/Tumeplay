import {
  boxLinesFor,
  type IsoWeekday,
  type LangueLivret,
  type SelectionLine,
  type SlotOccurrence,
  type TrancheAge,
  upcomingSlots,
  type WeeklySlot,
} from "@repo/domain";
import type { Box, Commune, Media, Produit, Quartier, Referent, Theme } from "@/payload-types";
import { query, sql, type Tx } from "../db";
import type { Parametres } from "../parametres";
import { getPayload } from "../payload";

export type ImageBox = { url: string; alt: string };

export type ProduitPublic = { id: number; nom: string; description: string | null };

export type LigneBox = {
  produitId: number;
  nom: string;
  quantite: number;
  langue: LangueLivret | null;
};

export type BoxPublique = {
  id: number;
  titre: string;
  description: string | null;
  type: "thematique" | "sur_mesure";
  image: ImageBox | null;
  langues: LangueLivret[];
  lignes: LigneBox[];
  nbProduitsAuChoix: number;
  maxParProduit: number;
  produitsSurMesure: ProduitPublic[];
};

export type CreneauPublic = {
  cle: string;
  debut: string;
  fin: string;
  capacite: number;
  placesRestantes: number;
};

export type ReferentCommande = {
  id: number;
  structure: string;
  nomContact: string | null;
  typeStructure: Referent["typeStructure"];
  reserveAuxEleves: boolean;
  commune: { id: number; nom: string };
  adresse: string | null;
  horaires: string | null;
  creneaux: CreneauPublic[];
};

export type CommunePublique = { id: number; nom: string };
export type QuartierPublic = { id: number; nom: string; communeId: number };

function relationId(value: number | { id: number } | null | undefined): number | null {
  if (value == null) return null;
  return typeof value === "number" ? value : value.id;
}

function imageOf(value: number | Media | null | undefined): ImageBox | null {
  if (!value || typeof value === "number" || !value.url) return null;
  if (!value.mimeType?.startsWith("image/")) return null;
  return { url: value.url, alt: value.alt ?? "" };
}

function toBox(box: Box, surMesure: Produit[]): BoxPublique {
  const theme = typeof box.theme === "object" ? (box.theme as Theme | null) : null;
  const lignes: LigneBox[] = [];
  for (const ligne of box.contenu ?? []) {
    const produit = typeof ligne.produit === "object" ? ligne.produit : null;
    if (!produit || produit.actif === false) continue;
    lignes.push({
      produitId: produit.id,
      nom: produit.nom,
      quantite: Number(ligne.quantite ?? 1),
      langue: ligne.langue ?? null,
    });
  }
  return {
    id: box.id,
    titre: box.titre,
    description: box.description ?? null,
    type: box.type,
    image: imageOf(box.image) ?? imageOf(theme?.image),
    langues: box.languesLivret ?? [],
    lignes,
    nbProduitsAuChoix: Number(box.nbProduitsAuChoix ?? 4),
    maxParProduit: Number(box.maxParProduit ?? 2),
    produitsSurMesure:
      box.type === "sur_mesure"
        ? surMesure.map((produit) => ({
            id: produit.id,
            nom: produit.nom,
            description: produit.description ?? null,
          }))
        : [],
  };
}

async function produitsSurMesure(tx?: Tx): Promise<Produit[]> {
  const payload = await getPayload();
  const { docs } = await payload.find({
    collection: "produits",
    where: { disponibleSurMesure: { equals: true }, actif: { not_equals: false } },
    sort: ["ordre", "nom"],
    depth: 0,
    pagination: false,
    req: tx?.req,
  });
  return docs;
}

/** Active boxes a band may order, in the back-office order. */
export async function listBoxes(trancheAge: TrancheAge | null): Promise<BoxPublique[]> {
  if (!trancheAge) return [];
  const payload = await getPayload();
  const { docs } = await payload.find({
    collection: "boxes",
    where: { actif: { not_equals: false }, tranchesAge: { contains: trancheAge } },
    sort: ["ordre", "titre"],
    depth: 2,
    pagination: false,
  });
  const surMesure = docs.some((box) => box.type === "sur_mesure") ? await produitsSurMesure() : [];
  return docs.map((box) => toBox(box, surMesure));
}

/** The box when it is active and open to the band, else null. */
export async function findBox(
  id: number,
  trancheAge: TrancheAge | null,
  tx?: Tx,
): Promise<BoxPublique | null> {
  if (!trancheAge) return null;
  const payload = await getPayload();
  const box = await payload.findByID({
    collection: "boxes",
    id,
    depth: 2,
    disableErrors: true,
    req: tx?.req,
  });
  if (!box || box.actif === false || !(box.tranchesAge ?? []).some((t) => t === trancheAge)) {
    return null;
  }
  return toBox(box, box.type === "sur_mesure" ? await produitsSurMesure(tx) : []);
}

/** What the young person will receive: the chosen items of a sur-mesure box, else the box lines for the language. */
export function articlesOf(
  box: BoxPublique,
  choix: { langueLivret: LangueLivret | null; produitsChoisis: readonly SelectionLine[] },
): { nom: string; quantite: number }[] {
  if (box.type === "sur_mesure") {
    return choix.produitsChoisis.flatMap(({ produitId, quantite }) => {
      const produit = box.produitsSurMesure.find((p) => p.id === produitId);
      return produit ? [{ nom: produit.nom, quantite }] : [];
    });
  }
  const lignes = boxLinesFor(box.lignes, choix.langueLivret);
  return lignes.flatMap(({ produitId, quantite }) => {
    const ligne = box.lignes.find((l) => l.produitId === produitId);
    return ligne ? [{ nom: ligne.nom, quantite }] : [];
  });
}

export async function listCommunes(): Promise<CommunePublique[]> {
  const payload = await getPayload();
  const { docs } = await payload.find({
    collection: "communes",
    where: { ouverteAuxCommandes: { not_equals: false } },
    sort: ["ordre", "nom"],
    depth: 0,
    pagination: false,
  });
  return docs.map((commune: Commune) => ({ id: commune.id, nom: commune.nom }));
}

export async function listQuartiers(communeId?: number): Promise<QuartierPublic[]> {
  const payload = await getPayload();
  const { docs } = await payload.find({
    collection: "quartiers",
    where: communeId === undefined ? {} : { commune: { equals: communeId } },
    sort: ["ordre", "nom"],
    depth: 0,
    pagination: false,
  });
  return docs.map((quartier: Quartier) => ({
    id: quartier.id,
    nom: quartier.nom,
    communeId: relationId(quartier.commune) ?? 0,
  }));
}

function weeklySlots(referent: Referent): WeeklySlot[] {
  return (referent.creneaux ?? []).map((creneau) => ({
    jour: Number(creneau.jour) as IsoWeekday,
    debut: creneau.debut,
    fin: creneau.fin,
    capacite: Number(creneau.capacite),
  }));
}

/** Upcoming occurrences of a référent's weekly slots (settings horizon and minimum notice). */
export function occurrencesOf(
  referent: Referent,
  parametres: Pick<Parametres, "horizonCreneauxJours" | "delaiMinAvantCreneauHeures">,
  now: Date,
): SlotOccurrence[] {
  return upcomingSlots({
    creneaux: weeklySlots(referent),
    fermetures: (referent.fermetures ?? []).map(({ du, au }) => ({
      du: du.slice(0, 10),
      au: au.slice(0, 10),
    })),
    now,
    horizonJours: parametres.horizonCreneauxJours,
    delaiMinHeures: parametres.delaiMinAvantCreneauHeures,
  });
}

/** Places taken per (référent, slot start), counted like `countOccupiedPlaces`. */
async function occupiedPlaces(referentIds: number[], now: Date): Promise<Map<string, number>> {
  const occupied = new Map<string, number>();
  if (referentIds.length === 0) return occupied;
  const nowIso = now.toISOString();
  const rows = await query<{ referent_id: number; creneau_debut: string | Date; total: number }>(
    sql`select referent_id, creneau_debut, count(*)::int as total from commandes
         where referent_id in (${sql.join(
           referentIds.map((id) => sql`${id}`),
           sql`, `,
         )})
           and creneau_debut >= ${nowIso}::timestamptz
           and (statut = 'confirmee'
                or (statut = 'a_confirmer'
                    and (jeton_expire_le is null or jeton_expire_le > ${nowIso}::timestamptz)))
         group by referent_id, creneau_debut`,
  );
  for (const row of rows) {
    occupied.set(`${row.referent_id}|${new Date(row.creneau_debut).toISOString()}`, row.total);
  }
  return occupied;
}

/** Active référents of communes open to orders, with their upcoming slots and remaining places. */
export async function listReferents(
  parametres: Pick<Parametres, "horizonCreneauxJours" | "delaiMinAvantCreneauHeures">,
  options: { now?: Date; communeId?: number } = {},
): Promise<ReferentCommande[]> {
  const now = options.now ?? new Date();
  const payload = await getPayload();
  const { docs } = await payload.find({
    collection: "referents",
    where: {
      actif: { not_equals: false },
      ...(options.communeId === undefined ? {} : { commune: { equals: options.communeId } }),
    },
    sort: ["structure"],
    depth: 1,
    pagination: false,
    overrideAccess: true,
  });
  const ouverts = docs.filter(
    (referent) =>
      typeof referent.commune === "object" && referent.commune.ouverteAuxCommandes !== false,
  );
  const occupied = await occupiedPlaces(
    ouverts.map((referent) => referent.id),
    now,
  );
  return ouverts
    .map((referent) => {
      const commune = referent.commune as Commune;
      return {
        id: referent.id,
        structure: referent.structure,
        nomContact: referent.nomContact ?? null,
        typeStructure: referent.typeStructure ?? null,
        reserveAuxEleves: referent.reserveAuxEleves === true,
        commune: { id: commune.id, nom: commune.nom, ordre: Number(commune.ordre ?? 0) },
        adresse: referent.adresse ?? null,
        horaires: referent.horaires ?? null,
        creneaux: occurrencesOf(referent, parametres, now).map((slot) => {
          const taken = occupied.get(`${referent.id}|${slot.debut.toISOString()}`) ?? 0;
          return {
            cle: slot.cle,
            debut: slot.debut.toISOString(),
            fin: slot.fin.toISOString(),
            capacite: slot.capacite,
            placesRestantes: Math.max(0, slot.capacite - taken),
          };
        }),
      };
    })
    .toSorted(
      (a, b) => a.commune.ordre - b.commune.ordre || a.structure.localeCompare(b.structure, "fr"),
    )
    .map(({ commune: { ordre: _ordre, ...commune }, ...rest }) => ({ ...rest, commune }));
}

export async function findReferent(id: number, tx?: Tx): Promise<Referent | null> {
  const payload = await getPayload();
  const referent = await payload.findByID({
    collection: "referents",
    id,
    depth: 1,
    disableErrors: true,
    overrideAccess: true,
    req: tx?.req,
  });
  if (!referent || referent.actif === false) return null;
  if (typeof referent.commune === "object" && referent.commune.ouverteAuxCommandes === false) {
    return null;
  }
  return referent;
}
