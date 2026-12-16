import { expectAccessible } from "../../src/a11y";
import { expect, test } from "../../src/fixtures";
import { clickUntilVisible } from "../../src/interactions";

const POINTS_POUR_UNE_BOX = 1_200;

test.describe("Accessibilité du site jeunes", () => {
  test("présentation, accueil, thème et pages d'information", async ({
    page,
    seedSession,
  }, testInfo) => {
    await page.goto("/");
    await expect(page.getByTestId("onboarding")).toBeVisible();
    await expectAccessible(page, testInfo, "bienvenue");

    await seedSession({ points: 0, trancheAge: null });
    const ecrans: [string, string, string][] = [
      ["accueil", "/", "home"],
      ["theme", "/themes/decouvre-ton-corps", "theme"],
      ["lieux-utiles", "/lieux-utiles", "lieux"],
      ["contact", "/contact", "contact"],
      ["statistiques", "/statistiques", "statistiques"],
      ["mentions-legales", "/mentions-legales", "mentions-legales"],
      ["charte", "/charte", "charte"],
      ["introuvable", "/themes/inconnu", "not-found"],
    ];
    for (const [nom, url, testId] of ecrans) {
      await page.goto(url);
      await expect(page.getByTestId(testId)).toBeVisible();
      await expectAccessible(page, testInfo, nom);
    }
  });

  test("quiz : âge, question, retour et résultat", async ({
    page,
    quiz,
    seedSession,
  }, testInfo) => {
    await seedSession({ points: 0, trancheAge: null });
    await quiz.open("les-premieres-fois");
    await expectAccessible(page, testInfo, "quiz-age");
    await quiz.begin("15-17");
    await expectAccessible(page, testInfo, "quiz-question");
    await quiz.answer(0);
    await expectAccessible(page, testInfo, "quiz-retour");
    await quiz.next();
    await quiz.playToEnd();
    await expectAccessible(page, testInfo, "quiz-resultat");
  });

  test("commande : « Presque ! », tunnel, attente, lien SMS et suivi", async ({
    page,
    tunnel,
    seedSession,
    newReferent,
    newPhone,
    db,
  }, testInfo) => {
    const { sessionId } = await seedSession({ points: 400, trancheAge: "18-24" });
    await page.goto("/commande");
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await expectAccessible(page, testInfo, "commande-presque");

    const referent = await newReferent();
    await db.query("update sessions_jeunes set points = $1 where id = $2", [
      POINTS_POUR_UNE_BOX,
      sessionId,
    ]);
    await tunnel.open();
    await expect(page.getByTestId("commande-boxes")).toBeVisible();
    await expectAccessible(page, testInfo, "commande-choix");
    await clickUntilVisible(
      page.getByTestId("commande-box-details").first(),
      page.getByTestId("commande-box-detail"),
      "box details",
    );
    await expectAccessible(page, testInfo, "commande-box-detail");
    await page.getByTestId("commande-box-submit").click();
    await page.waitForURL("**/commande/retrait");
    await expectAccessible(page, testInfo, "commande-retrait");
    await page.getByTestId("commande-retrait-referent").click();
    await page.waitForURL("**/commande/referent**");
    await tunnel.chooseReferent(referent.structure);
    await tunnel.chooseFirstOpenSlot();
    await expectAccessible(page, testInfo, "commande-referent");
    await tunnel.submitReferent();
    await tunnel.submitInformations();
    await expect(page.getByTestId("commande-telephone")).toHaveAttribute("aria-invalid", "true");
    await expectAccessible(page, testInfo, "commande-informations-erreurs");
    await tunnel.fillInformations({ prenom: "Tiago", telephone: await newPhone() });
    await tunnel.submitInformations();
    await page.waitForURL("**/commande/recapitulatif");
    await expectAccessible(page, testInfo, "commande-recapitulatif");
    await tunnel.acceptAndValidate();
    await page.waitForURL("**/commande/confirmation");
    await expectAccessible(page, testInfo, "commande-confirmation");

    const lien = await tunnel.demoLink();
    const sms = await page.context().newPage();
    await sms.goto(lien);
    await expect(sms.getByTestId("commande-a-confirmer")).toBeVisible();
    await expectAccessible(sms, testInfo, "lien-a-confirmer");
    await sms.getByTestId("commande-lien-confirmer").click();
    await expect(sms.getByTestId("commande-confirmee")).toBeVisible();
    await expectAccessible(sms, testInfo, "lien-confirmee");
    await sms.close();

    await page.goto("/commande/suivi");
    await expect(page.getByTestId("commande-suivi")).toBeVisible();
    await expectAccessible(page, testInfo, "commande-suivi");
  });
});
