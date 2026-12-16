import { formatDateLong, nextOrderAllowedAt, PHONE_ERROR_MESSAGES } from "@repo/domain";
import { expect, test } from "../../src/fixtures";
import { shown } from "../../src/interactions";
import { handOverInBackOffice, latestOrderOfSession, orderByCode } from "../../src/scenario";

/** Enough points for one box (the threshold is 1 000), and a little more. */
const POINTS_POUR_UNE_BOX = 1_200;

test.describe("Garde-fous de la commande", () => {
  test("sans assez de points, la commande ouvre « Presque ! »", async ({ page, seedSession }) => {
    await seedSession({ points: 400, trancheAge: "15-17" });
    await page.goto("/commande");
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading")).toContainText("Presque");
    await expect(page.getByTestId("commande-acces-dialog")).toContainText(
      shown("il faut 1 000 points"),
    );
    await expect(page.getByTestId("commande-boxes")).toHaveCount(0);
  });

  test("un numéro invalide est expliqué, champ par champ", async ({
    page,
    seedSession,
    tunnel,
    newReferent,
  }) => {
    const referent = await newReferent();
    await seedSession({ points: POINTS_POUR_UNE_BOX, trancheAge: "18-24" });
    await tunnel.open();
    await tunnel.chooseFirstBox();
    await tunnel.chooseReferent(referent.structure);
    await tunnel.chooseFirstOpenSlot();
    await tunnel.submitReferent();

    const telephone = page.getByTestId("commande-telephone");
    const form = page.getByTestId("commande-informations-form");
    await tunnel.fillInformations({ prenom: "Kenzo", telephone: "" });
    await tunnel.submitInformations();
    await expect(form).toContainText(shown(PHONE_ERROR_MESSAGES.vide));
    await expect(telephone).toHaveAttribute("aria-invalid", "true");

    await telephone.fill("06 94 12");
    await telephone.blur();
    await expect(form).toContainText(shown(PHONE_ERROR_MESSAGES.format));

    await telephone.fill("05 94 12 34 56");
    await telephone.blur();
    await expect(form).toContainText(shown(PHONE_ERROR_MESSAGES.non_mobile));
    await tunnel.submitInformations();
    await expect(page).toHaveURL(/\/commande\/informations$/);
  });

  test("un second numéro déjà engagé dans une commande en cours est refusé", async ({
    newYoungPerson,
    newReferent,
    newPhone,
  }) => {
    const referent = await newReferent();
    const telephone = await newPhone();
    const premier = await newYoungPerson({ points: POINTS_POUR_UNE_BOX, trancheAge: "18-24" });
    await premier.tunnel.orderAndConfirm(referent.structure, { prenom: "Inès", telephone });

    const second = await newYoungPerson({ points: POINTS_POUR_UNE_BOX, trancheAge: "18-24" });
    await second.tunnel.submitOrder(referent.structure, { prenom: "Inès", telephone });
    await expect(second.tunnel.recapErreur).toHaveText(
      "Tu as déjà une commande en cours avec ce numéro.",
    );
    await expect(second.page).toHaveURL(/\/commande\/recapitulatif$/);
  });

  test("après une remise, le délai entre deux box donne les deux dates", async ({
    newYoungPerson,
    newReferent,
    newPhone,
    adminApi,
    db,
  }) => {
    const referent = await newReferent();
    const telephone = await newPhone();
    const premier = await newYoungPerson({ points: POINTS_POUR_UNE_BOX, trancheAge: "15-17" });
    const code = await premier.tunnel.orderAndConfirm(referent.structure, {
      prenom: "Yanis",
      telephone,
    });
    const remiseLe = await handOverInBackOffice(adminApi, db, code);

    const second = await newYoungPerson({ points: POINTS_POUR_UNE_BOX, trancheAge: "15-17" });
    await second.tunnel.submitOrder(referent.structure, { prenom: "Yanis", telephone });
    // The back-office test may change the delay meanwhile: only the hand-over date is fixed.
    await expect(second.tunnel.recapErreur).toContainText(
      `Tu as déjà reçu une box le ${formatDateLong(remiseLe)}.`,
    );
    await expect(second.tunnel.recapErreur).toHaveText(
      /Tu pourras en commander une nouvelle à partir du \p{L}+ \d+(er)? \p{L}+\.$/u,
    );
    const { delaiEntreCommandesJours } = await adminApi.global<{
      delaiEntreCommandesJours: number;
    }>("parametres");
    if (delaiEntreCommandesJours === 7) {
      await expect(second.tunnel.recapErreur).toContainText(
        formatDateLong(nextOrderAllowedAt(remiseLe, 7) as Date),
      );
    }
  });

  test("un créneau complet ne peut pas être choisi", async ({
    newYoungPerson,
    newReferent,
    newPhone,
  }) => {
    const referent = await newReferent({ capacite: 1 });
    const premier = await newYoungPerson({ points: POINTS_POUR_UNE_BOX, trancheAge: "18-24" });
    const { slot } = await premier.tunnel.order(referent.structure, {
      prenom: "Lina",
      telephone: await newPhone(),
    });

    const second = await newYoungPerson({ points: POINTS_POUR_UNE_BOX, trancheAge: "18-24" });
    await second.tunnel.open();
    await second.tunnel.chooseFirstBox();
    await second.tunnel.chooseReferent(referent.structure);
    const pris = second.tunnel.slotInputs().and(second.page.locator(`[value="${slot}"]`));
    await expect(pris).toBeDisabled();
    const label = second.page.locator(`label[for="${await pris.getAttribute("id")}"]`);
    await expect(label).toContainText("Complet");
    const autre = await second.tunnel.chooseFirstOpenSlot();
    expect(autre).not.toBe(slot);
  });

  test("à 25 ans et plus, on joue au quiz mais on ne commande pas", async ({
    page,
    quiz,
    seedSession,
  }) => {
    await seedSession({ points: 0, trancheAge: null });
    await quiz.open("explore-ta-sexualite");
    await quiz.begin("25-plus");
    expect(await quiz.playToEnd()).toBe("hors_age");
    await expect(page.getByTestId("quiz-result-age")).toContainText(
      shown("Les box sont réservées aux 11 – 24 ans"),
    );
    await expect(page.getByTestId("quiz-order")).toHaveCount(0);
    expect(await quiz.points()).toBeGreaterThan(0);

    await page.goto("/commande");
    await expect(page.getByTestId("commande-acces-dialog")).toContainText(
      shown("Les box sont réservées aux 11 – 24 ans"),
    );
    await expect(page.getByTestId("commande-boxes")).toHaveCount(0);
  });

  test("ouvrir le lien du SMS ne confirme rien sans le bouton", async ({
    page,
    tunnel,
    seedSession,
    newReferent,
    newPhone,
    db,
  }) => {
    const referent = await newReferent();
    const { sessionId } = await seedSession({ points: POINTS_POUR_UNE_BOX, trancheAge: "18-24" });
    await tunnel.order(referent.structure, { prenom: "Noah", telephone: await newPhone() });
    const lien = await tunnel.demoLink();
    const { code } = await latestOrderOfSession(db, sessionId);

    const response = await page.request.get(lien);
    expect(response.status()).toBe(200);
    await page.goto(lien);
    await expect(page.getByTestId("commande-a-confirmer")).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("commande-lien-confirmer")).toBeVisible();
    expect((await orderByCode(db, code)).statut).toBe("a_confirmer");

    await page.getByTestId("commande-lien-confirmer").click();
    await expect(page.getByTestId("commande-confirmee")).toBeVisible();
    expect((await orderByCode(db, code)).statut).toBe("confirmee");
  });
});
