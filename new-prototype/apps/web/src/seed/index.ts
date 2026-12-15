import config from "@payload-config";
import { loadSnapshot } from "@repo/legacy-import";
import { getPayload } from "payload";
import { seedAccueil, seedParametres } from "./accueil";
import { Seeder } from "./helpers";
import { seedLegacy } from "./legacy";
import { seedPages } from "./pages";
import { seedReseau } from "./reseau";

export const DEFAULT_SEED_PASSWORD = "tumeplay-demo-2026";

const STAFF = [
  { email: "admin@tumeplay.example.org", nom: "Administration (démonstration)", role: "admin" },
  {
    email: "contenu@tumeplay.example.org",
    nom: "Équipe contenus (démonstration)",
    role: "contenu",
  },
  { email: "pilotage@tumeplay.example.org", nom: "Pilotage ARS (démonstration)", role: "pilotage" },
] as const;

const password = process.env.SEED_PASSWORD || DEFAULT_SEED_PASSWORD;
const payload = await getPayload({ config });
const seeder = new Seeder(payload);

try {
  for (const user of STAFF) {
    await seeder.findOrCreate("users", { email: { equals: user.email } }, () => ({
      ...user,
      password,
    }));
  }
  const snapshot = loadSnapshot();
  await seedParametres(seeder, snapshot.parametres);
  await seedAccueil(seeder);
  const { produits } = await seedLegacy(seeder, snapshot);
  await seedPages(seeder);
  await seedReseau(seeder, password, produits);
  for (const [collection, { crees, existants }] of Object.entries(seeder.stats)) {
    payload.logger.info(`seed ${collection}: ${crees} créé(s), ${existants} déjà présent(s)`);
  }
} finally {
  await payload.destroy();
}
