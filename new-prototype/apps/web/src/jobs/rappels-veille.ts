import { addDays, localDate, localDateTime } from "@repo/domain";
import { env } from "@/env";
import { fingerprint, newToken } from "@/server/crypto";
import { query, sql } from "@/server/db";
import { creneauSms, sendSms, type SmsDriver } from "@/server/notifications";
import { loadParametres } from "@/server/parametres";

/** No reminder is sent at night: the first run from 9 h (Guyane) sends the day's reminders. */
export const HEURE_PREMIER_RAPPEL = "09:00";

export type RappelsVeilleResult = {
  ok: true;
  desactive: boolean;
  envoyes: number;
  echecs: number;
};

type Candidate = {
  id: number;
  code: string;
  telephone: string;
  creneau_debut: string;
  creneau_fin: string;
  structure: string;
};

/**
 * SMS reminder for confirmed orders whose slot is tomorrow (Guyane). Each order is claimed by
 * setting `rappelEnvoyeLe` first, so concurrent runs never send twice; a failed send is released.
 */
export async function runRappelsVeille(
  options: { now?: Date; driver?: SmsDriver } = {},
): Promise<RappelsVeilleResult> {
  const now = options.now ?? new Date();
  const parametres = await loadParametres();
  const today = localDate(now);
  if (!parametres.rappelVeilleActif || now < localDateTime(today, HEURE_PREMIER_RAPPEL)) {
    return { ok: true, desactive: !parametres.rappelVeilleActif, envoyes: 0, echecs: 0 };
  }
  const tomorrow = localDate(addDays(localDateTime(today, "12:00"), 1));
  const from = localDateTime(tomorrow, "00:00");
  const to = addDays(from, 1);
  const candidates = await query<{ id: number }>(
    sql`select id from commandes
         where statut = 'confirmee' and rappel_envoye_le is null and telephone is not null
           and creneau_debut >= ${from.toISOString()}::timestamptz
           and creneau_debut < ${to.toISOString()}::timestamptz
         order by creneau_debut, id`,
  );
  let envoyes = 0;
  let echecs = 0;
  for (const { id } of candidates) {
    const jeton = newToken();
    const [claimed] = await query<Candidate>(
      sql`update commandes c set rappel_envoye_le = ${now.toISOString()}::timestamptz,
                 jeton_hash = ${fingerprint("jeton", jeton)}, updated_at = now()
            from referents r
           where c.id = ${id} and r.id = c.referent_id and c.statut = 'confirmee'
             and c.rappel_envoye_le is null and c.telephone is not null
       returning c.id, c.code, c.telephone, c.creneau_debut, c.creneau_fin, r.structure`,
    );
    if (!claimed) continue;
    const sms = await sendSms(
      "rappel_veille",
      claimed.telephone,
      {
        creneau: creneauSms(new Date(claimed.creneau_debut), new Date(claimed.creneau_fin)),
        structure: claimed.structure,
        code: claimed.code,
        lien: `${env.APP_URL}/c/${jeton}`,
      },
      { commandeId: claimed.id, driver: options.driver },
    );
    if (sms.ok) {
      envoyes += 1;
    } else {
      echecs += 1;
      await query(
        sql`update commandes set rappel_envoye_le = null where id = ${claimed.id}
               and rappel_envoye_le = ${now.toISOString()}::timestamptz`,
      );
    }
  }
  return { ok: true, desactive: false, envoyes, echecs };
}
