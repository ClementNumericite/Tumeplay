import path from "node:path";
import { fileURLToPath } from "node:url";
import { postgresAdapter, sql } from "@payloadcms/db-postgres";
import { index, uniqueIndex } from "@payloadcms/db-postgres/drizzle/pg-core";
import { fr } from "@payloadcms/translations/languages/fr";
import { buildConfig } from "payload";
import sharp from "sharp";
import { Avis } from "./collections/Avis";
import { Boxes } from "./collections/Boxes";
import { Commandes } from "./collections/Commandes";
import { Communes } from "./collections/Communes";
import { Contenus } from "./collections/Contenus";
import { Evenements } from "./collections/Evenements";
import { LieuxUtiles } from "./collections/LieuxUtiles";
import { LimitesDebit } from "./collections/LimitesDebit";
import { Media } from "./collections/Media";
import { Messages } from "./collections/Messages";
import { Pages } from "./collections/Pages";
import { Produits } from "./collections/Produits";
import { Quartiers } from "./collections/Quartiers";
import { Questions } from "./collections/Questions";
import { Referents } from "./collections/Referents";
import { Relais } from "./collections/Relais";
import { SessionsJeunes } from "./collections/SessionsJeunes";
import { Stocks } from "./collections/Stocks";
import { Themes } from "./collections/Themes";
import { Users } from "./collections/Users";
import { env } from "./env";
import { Accueil } from "./globals/Accueil";
import { Parametres } from "./globals/Parametres";
import { editor } from "./lib/editor";
import { migrations } from "./migrations";

const dirname = path.dirname(fileURLToPath(import.meta.url));

function tableOf<T>(tables: Record<string, T | undefined>, name: string): T {
  const table = tables[name];
  if (!table) throw new Error(`Unknown table ${name}`);
  return table;
}

export default buildConfig({
  serverURL: env.APP_URL,
  csrf: [env.APP_URL],
  cors: [env.APP_URL],
  secret: env.PAYLOAD_SECRET,
  telemetry: false,
  graphQL: { disable: true },
  defaultDepth: 1,
  maxDepth: 5,
  i18n: { fallbackLanguage: "fr", supportedLanguages: { fr } },
  admin: {
    user: Users.slug,
    avatar: "default",
    dateFormat: "dd/MM/yyyy HH:mm",
    importMap: { baseDir: path.resolve(dirname) },
    meta: {
      titleSuffix: " - TuMePlay back-office",
      robots: "noindex, nofollow",
      defaultOGImageType: "off",
    },
  },
  collections: [
    Themes,
    Contenus,
    Questions,
    Pages,
    LieuxUtiles,
    Media,
    Produits,
    Boxes,
    Stocks,
    Referents,
    Communes,
    Quartiers,
    Relais,
    Commandes,
    Avis,
    Messages,
    Evenements,
    SessionsJeunes,
    LimitesDebit,
    Users,
  ],
  globals: [Accueil, Parametres],
  editor,
  sharp,
  upload: { limits: { fileSize: 20 * 1024 * 1024 } },
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
  db: postgresAdapter({
    pool: { connectionString: env.DATABASE_URI },
    push: env.DATABASE_PUSH,
    migrationDir: path.resolve(dirname, "migrations"),
    prodMigrations: migrations,
    afterSchemaInit: [
      ({ schema, extendTable }) => {
        extendTable({
          table: tableOf(schema.tables, "commandes"),
          extraConfig: (table) => ({
            commandes_une_active_par_numero: uniqueIndex("commandes_une_active_par_numero")
              .on(table.telephoneHash)
              .where(sql`${table.statut} in ('a_confirmer', 'confirmee', 'non_venu')`),
            commandes_referent_creneau_idx: index("commandes_referent_creneau_idx").on(
              table.referent,
              table.creneauDebut,
            ),
          }),
        });
        extendTable({
          table: tableOf(schema.tables, "stocks"),
          extraConfig: (table) => ({
            stocks_referent_produit: uniqueIndex("stocks_referent_produit").on(
              table.referent,
              table.produit,
            ),
          }),
        });
        extendTable({
          table: tableOf(schema.tables, "evenements"),
          extraConfig: (table) => ({
            evenements_type_created_at_idx: index("evenements_type_created_at_idx").on(
              table.type,
              table.createdAt,
            ),
          }),
        });
        return schema;
      },
    ],
  }),
});
