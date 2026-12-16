import { expectAccessible } from "../../src/a11y";
import { BackOffice } from "../../src/back-office";
import { runSecret } from "../../src/env";
import { expect, test } from "../../src/fixtures";

test.describe("Accessibilité des outils professionnels", () => {
  test("espace référent : connexion, tableau de bord, commande, remise, créneaux, stock, compte", async ({
    page,
    referentSpace,
    newReferent,
    newYoungPerson,
    newPhone,
  }, testInfo) => {
    const referent = await newReferent();
    const jeune = await newYoungPerson({ points: 1_200, trancheAge: "15-17" });
    const code = await jeune.tunnel.orderAndConfirm(referent.structure, {
      prenom: "Mathis",
      telephone: await newPhone(),
    });

    await referentSpace.submitLogin(referent.email, "pas-le-bon-mot-de-passe");
    await expect(referentSpace.loginError).toBeVisible();
    await expectAccessible(page, testInfo, "referent-connexion-erreur");
    await referentSpace.login(referent.email, referent.password);
    await expectAccessible(page, testInfo, "referent-tableau-de-bord");
    await referentSpace.openOrder(code);
    await expectAccessible(page, testInfo, "referent-commande");
    await referentSpace.openHandOver();
    await referentSpace.submitHandOver();
    await expect(referentSpace.handOverError).toBeVisible();
    await expectAccessible(page, testInfo, "referent-remise-erreurs");

    const pages: [string, string, string][] = [
      ["referent-creneaux", "/referent/creneaux", "referent-slots"],
      ["referent-stock", "/referent/stock", "referent-stock"],
      ["referent-compte", "/referent/compte", "referent-account"],
      ["referent-introuvable", "/referent/commandes/TMP-ZZZZ", "not-found"],
    ];
    for (const [nom, url, testId] of pages) {
      await page.goto(url);
      await expect(page.getByTestId(testId)).toBeVisible();
      await expectAccessible(page, testInfo, nom);
    }
  });

  test("back-office : connexion, tableau de bord, pilotage, commandes", async ({
    page,
  }, testInfo) => {
    await page.goto("/admin/login");
    await expect(page.locator("#field-email")).toBeVisible();
    await expectAccessible(page, testInfo, "admin-connexion");

    const backOffice = new BackOffice(page);
    await backOffice.useToken(runSecret("adminToken"));
    await page.goto("/admin/pilotage");
    await expect(page.getByTestId("pilotage-view")).toBeVisible();
    await expectAccessible(page, testInfo, "admin-pilotage");

    // Payload's dashboard renders a react-select with no label whose chevron is a focusable button
    // under aria-hidden: its own markup, which the application cannot change.
    await page.goto("/admin");
    await expect(page.getByTestId("pilotage-widget")).toBeVisible();
    await expectAccessible(page, testInfo, "admin-tableau-de-bord", {
      disableRules: ["label", "aria-hidden-focus"],
    });
    await page.goto("/admin/collections/commandes");
    await expect(page.locator(".collection-list")).toBeVisible();
    await page.waitForLoadState("networkidle");
    // Payload's list view: row checkboxes have no label and sortable column headers are light grey.
    await expectAccessible(page, testInfo, "admin-commandes", {
      disableRules: ["label", "color-contrast"],
    });
  });
});
