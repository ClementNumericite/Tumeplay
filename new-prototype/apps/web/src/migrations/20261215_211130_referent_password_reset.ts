import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_messages_gabarit" ADD VALUE 'reinitialisation_mot_de_passe';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "messages" ALTER COLUMN "gabarit" SET DATA TYPE text;
  DROP TYPE "public"."enum_messages_gabarit";
  CREATE TYPE "public"."enum_messages_gabarit" AS ENUM('lien_confirmation', 'commande_confirmee', 'rappel_veille', 'alerte_referent', 'commande_annulee', 'commande_reprogrammee');
  ALTER TABLE "messages" ALTER COLUMN "gabarit" SET DATA TYPE "public"."enum_messages_gabarit" USING "gabarit"::"public"."enum_messages_gabarit";`)
}
