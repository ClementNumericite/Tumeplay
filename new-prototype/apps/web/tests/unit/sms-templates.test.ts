import { describe, expect, it } from "vitest";
import { isGsm7, toGsm7 } from "@/server/notifications/gsm";
import {
  creneauSms,
  renderReferentAlertEmail,
  renderSms,
  SMS_MAX_LENGTH,
  SMS_VARIABLE_MAX_LENGTH,
  type SmsGabarit,
  type SmsVariables,
} from "@/server/notifications/templates";

const LONG = "Très longue structure – « Maison des adolescents » de l'Ouest guyanais œuvre ".repeat(
  5,
);
const LIEN = `https://tumeplay.example.org/c/${"A".repeat(43)}`;

const WORST_CASE: { [G in SmsGabarit]: SmsVariables[G] } = {
  lien_confirmation: { minutes: 1440, lien: LIEN },
  commande_confirmee: { code: "TMP-7K3F", creneau: LONG, structure: LONG, adresse: LONG },
  rappel_veille: { creneau: LONG, structure: LONG, code: "TMP-7K3F", lien: LIEN },
  commande_annulee: { code: "TMP-7K3F", lien: LIEN },
  commande_reprogrammee: { creneau: LONG, structure: LONG, code: "TMP-7K3F" },
  alerte_referent: { code: "TMP-7K3F", creneau: LONG, box: LONG, lien: LIEN },
};

describe("SMS templates", () => {
  it.each(Object.keys(WORST_CASE) as SmsGabarit[])(
    "%s stays within 320 GSM-7 characters with the longest values",
    (gabarit) => {
      const body = renderSms(gabarit, WORST_CASE[gabarit] as never);
      expect(body.length).toBeLessThanOrEqual(SMS_MAX_LENGTH);
      expect(isGsm7(body)).toBe(true);
      expect(body).not.toMatch(/[éèàùçêôîœ–’«»]/);
      expect(body.startsWith("TuMePlay : ")).toBe(true);
    },
  );

  it("renders the texts exactly", () => {
    const debut = new Date("2026-12-22T17:00:00Z");
    const fin = new Date("2026-12-22T19:00:00Z");
    const creneau = creneauSms(debut, fin);
    expect(creneau).toBe("mardi 22 decembre, 14 h 00 - 16 h 00");
    const lien = "https://tumeplay.example.org/c/abc";
    expect(renderSms("lien_confirmation", { minutes: 30, lien })).toBe(
      `TuMePlay : ouvre ce lien pour confirmer ta commande de box (valable 30 min) : ${lien}`,
    );
    expect(
      renderSms("commande_confirmee", {
        code: "TMP-7K3F",
        creneau,
        structure: "Infirmerie du lycée",
        adresse: "12 rue Thiers\n97320 Saint-Laurent-du-Maroni",
      }),
    ).toBe(
      "TuMePlay : commande TMP-7K3F confirmee. Retrait mardi 22 decembre, 14 h 00 - 16 h 00 : Infirmerie du lycee, 12 rue Thiers, 97320 Saint-Laurent-du-Maroni. Montre ce code a ton referent.",
    );
    expect(renderSms("rappel_veille", { creneau, structure: "CDPS", code: "TMP-7K3F", lien })).toBe(
      `TuMePlay : rappel, ta box t'attend demain ${creneau} : CDPS. Code TMP-7K3F. Un empechement ? ${lien}`,
    );
    expect(renderSms("commande_annulee", { code: "TMP-7K3F", lien })).toBe(
      `TuMePlay : ta commande TMP-7K3F a ete annulee. Tu peux en refaire une sur ${lien}`,
    );
    expect(
      renderSms("commande_reprogrammee", { creneau, structure: "CDPS", code: "TMP-7K3F" }),
    ).toBe(`TuMePlay : ton retrait est reprogramme ${creneau} : CDPS. Code TMP-7K3F.`);
    expect(
      renderSms("alerte_referent", {
        code: "TMP-7K3F",
        creneau,
        box: "Box Découvre ton corps",
        lien,
      }),
    ).toBe(
      `TuMePlay : nouvelle commande TMP-7K3F pour ${creneau} (Box Decouvre ton corps). Details : ${lien}`,
    );
  });

  it("refuses a link too long to fit rather than cutting it", () => {
    const lien = `https://${"x".repeat(SMS_VARIABLE_MAX_LENGTH.lien ?? 100)}.example.org/c/abc`;
    expect(() => renderSms("commande_annulee", { code: "TMP-7K3F", lien })).toThrow(RangeError);
  });

  it("keeps accents in the référent e-mail", () => {
    const { subject, text } = renderReferentAlertEmail({
      code: "TMP-7K3F",
      structure: "Infirmerie du lycée",
      creneau: "mardi 22 décembre, 14 h 00 – 16 h 00",
      box: "Box Découvre ton corps",
      lien: "https://tumeplay.example.org/referent/commandes/TMP-7K3F",
    });
    expect(subject).toBe("Nouvelle commande TMP-7K3F – TuMePlay");
    expect(text).toContain("Créneau : mardi 22 décembre, 14 h 00 – 16 h 00.");
    expect(text).toContain("Préparez la box");
  });
});

describe("GSM-7", () => {
  it("transliterates French typography and drops what cannot be sent", () => {
    expect(toGsm7("Ça s’arrête « là » – œuvre…  🙂\n  Mana")).toBe(
      'Ca s\'arrete "la" - oeuvre..., Mana',
    );
    expect(isGsm7("Ca s'arrete")).toBe(true);
    expect(isGsm7("Ça")).toBe(true);
    expect(isGsm7("ê")).toBe(false);
    expect(isGsm7("€")).toBe(false);
  });
});
