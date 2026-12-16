import { expect, test } from "../../src/fixtures";
import { labelFor, shown } from "../../src/interactions";
import { latestOrderOfSession, moveSlotToPast, orderByCode, stockOf } from "../../src/scenario";

const POINTS_POUR_UNE_BOX = 1_200;
const JEUNE = { points: POINTS_POUR_UNE_BOX, trancheAge: "18-24" } as const;

function total(stock: Map<number, number>): number {
  return [...stock.values()].reduce((sum, quantite) => sum + quantite, 0);
}

test.describe("Espace référent", () => {
  test("la commande confirmée apparaît, la commande à confirmer non ; recherche par code", async ({
    page,
    referentSpace,
    newReferent,
    newYoungPerson,
    newPhone,
    db,
  }) => {
    const referent = await newReferent();
    const confirme = await newYoungPerson(JEUNE);
    const code = await confirme.tunnel.orderAndConfirm(referent.structure, {
      prenom: "Soraya",
      telephone: await newPhone(),
    });
    const enAttente = await newYoungPerson(JEUNE);
    await enAttente.tunnel.order(referent.structure, {
      prenom: "Elias",
      telephone: await newPhone(),
    });
    const nonConfirmee = await latestOrderOfSession(db, enAttente.sessionId);
    expect(nonConfirmee.statut).toBe("a_confirmer");

    await referentSpace.login(referent.email, referent.password);
    await expect(page.getByTestId("referent-structure")).toContainText(referent.structure);
    await expect(referentSpace.orderRow(code)).toBeVisible();
    await expect(referentSpace.orderRow(nonConfirmee.code)).toHaveCount(0);

    await referentSpace.search(nonConfirmee.code);
    await expect(page.getByTestId("referent-search-form")).toContainText(
      `Aucune commande de votre structure ne porte le code ${nonConfirmee.code}.`,
    );
    await page.goto(`/referent/commandes/${nonConfirmee.code}`);
    await expect(page.getByTestId("not-found")).toBeVisible();

    await page.goto("/referent");
    await referentSpace.search(code.toLowerCase());
    await expect(page).toHaveURL(new RegExp(`/referent/commandes/${code}$`));
    await expect(page.getByTestId("referent-order-code")).toHaveText(code);
    await expect(page.getByTestId("referent-order-firstname")).toHaveText("Soraya");
    await expect(page.getByTestId("referent-order-phone")).toBeVisible();
  });

  test("remise : toutes les erreurs d'un coup, puis la remise efface les coordonnées", async ({
    page,
    referentSpace,
    newReferent,
    newYoungPerson,
    newPhone,
    db,
  }) => {
    const referent = await newReferent();
    const jeune = await newYoungPerson(JEUNE);
    const code = await jeune.tunnel.orderAndConfirm(referent.structure, {
      prenom: "Naïma",
      telephone: await newPhone(),
    });
    const stockAvant = await stockOf(db, referent.id);

    await referentSpace.login(referent.email, referent.password);
    await referentSpace.openOrder(code);
    await expect(referentSpace.orderStatus).toHaveAttribute("data-statut", "confirmee");
    await referentSpace.openHandOver();

    const note = page.getByTestId("referent-handover-note");
    await note.fill("Rappeler au 06 94 12 34 56");
    await referentSpace.submitHandOver();
    await expect(referentSpace.handOverError).toContainText(
      shown("4 champs sont à corriger : ils sont signalés dans le formulaire."),
    );
    await expect(page.locator("#remise-origine")).toHaveClass(/is-invalid/);
    await expect(page.locator("#orientations-error")).toBeVisible();
    await expect(page.locator("#remise-duree")).toHaveClass(/is-invalid/);
    await expect(note).toHaveAttribute("aria-invalid", "true");
    await expect(note).toHaveValue("Rappeler au 06 94 12 34 56");
    await expect(page.locator("#remise-origine-0")).toBeFocused();

    await labelFor(page, "remise-origine-0").click();
    await referentSpace.chooseOrientation("aucune");
    await labelFor(page, "remise-duree-0").click();
    await note.fill("Échange sur la contraception.");
    await referentSpace.submitHandOver();

    await expect(referentSpace.orderStatus).toHaveAttribute("data-statut", "remise");
    await expect(page.getByTestId("referent-order-success")).toBeVisible();
    await expect(page.getByTestId("referent-order-firstname")).toHaveText("Effacé");
    await expect(page.getByTestId("referent-order-phone")).toHaveCount(0);
    await expect(page.getByTestId("referent-order-handover")).toContainText(
      "Échange sur la contraception.",
    );
    expect(await orderByCode(db, code)).toEqual({
      statut: "remise",
      prenom: null,
      telephone: null,
    });
    expect(total(await stockOf(db, referent.id))).toBeLessThan(total(stockAvant));
  });

  test("jeune non venu : rappel, puis reprogrammation sur un autre créneau", async ({
    page,
    referentSpace,
    newReferent,
    newYoungPerson,
    newPhone,
    db,
  }) => {
    const referent = await newReferent();
    const jeune = await newYoungPerson(JEUNE);
    const code = await jeune.tunnel.orderAndConfirm(referent.structure, {
      prenom: "Jordan",
      telephone: await newPhone(),
    });
    await moveSlotToPast(db, code);
    const smsAvant = await db.query(
      `select m.id from messages m join commandes c on c.id = m.commande_id
        where c.code = $1 and m.canal = 'sms'`,
      [code],
    );

    await referentSpace.login(referent.email, referent.password);
    await referentSpace.openOrder(code);
    await page.getByTestId("referent-order-no-show").click();
    await expect(referentSpace.orderStatus).toHaveAttribute("data-statut", "non_venu");

    await page.getByTestId("referent-order-callback").click();
    await expect(page.getByTestId("referent-order-actions")).toContainText(
      shown("1 rappel effectué"),
    );

    await page.getByTestId("referent-order-reschedule-link").click();
    const form = page.getByTestId("referent-reschedule-form");
    await expect(form).toBeVisible();
    const premier = form.locator('input[name="creneau"]').first();
    await labelFor(page, (await premier.getAttribute("id")) ?? "").click();
    await page.getByTestId("referent-reschedule-submit").click();

    await expect(referentSpace.orderStatus).toHaveAttribute("data-statut", "confirmee");
    await expect(page.getByTestId("referent-order-phone")).toBeVisible();
    const smsApres = await db.query(
      `select m.corps from messages m join commandes c on c.id = m.commande_id
        where c.code = $1 and m.canal = 'sms' order by m.id`,
      [code],
    );
    expect(smsApres.rowCount).toBe((smsAvant.rowCount ?? 0) + 1);
  });

  test("un mauvais mot de passe reçoit la même réponse qu'une adresse inconnue", async ({
    referentSpace,
    newReferent,
  }) => {
    const referent = await newReferent();
    await referentSpace.submitLogin(referent.email, "pas-le-bon-mot-de-passe");
    await expect(referentSpace.loginError).toBeVisible();
    const message = await referentSpace.loginError.textContent();
    expect(message).toContain("incorrect");

    await referentSpace.submitLogin(
      `inconnu-${referent.id}@referents.tumeplay.test`,
      "pas-le-bon-mot-de-passe",
    );
    await expect(referentSpace.loginError).toHaveText(message ?? "");
    await expect(referentSpace.dashboard).toHaveCount(0);
  });
});
