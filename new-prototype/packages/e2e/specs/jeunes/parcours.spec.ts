import { expect, test } from "../../src/fixtures";
import { QuizPage } from "../../src/quiz-page";
import { latestOrderOfSession } from "../../src/scenario";

test.describe("Parcours d'un jeune", () => {
  test("de la première visite à la box confirmée par le lien SMS", async ({
    page,
    quiz,
    tunnel,
    db,
    newReferent,
    newPhone,
  }) => {
    test.setTimeout(240_000);
    const referent = await newReferent();
    const telephone = await newPhone();

    await test.step("première visite : la présentation, puis l'accueil", async () => {
      await page.goto("/");
      await expect(page).toHaveURL(/\/bienvenue$/);
      await expect(page.getByTestId("onboarding")).toBeVisible();
      await page.getByTestId("onboarding-start").click();
      await expect(page.getByTestId("home-title")).toBeVisible();
      await expect(page.getByTestId("home-theme-card")).toHaveCount(4);
    });

    await test.step("un thème, un contenu lu en entier", async () => {
      await page.getByTestId("home-theme-link").filter({ hasText: "Découvre ton corps" }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Découvre ton corps");
      const toggle = page.getByTestId("contenu-card").first().getByTestId("contenu-toggle");
      await expect(async () => {
        await toggle.click();
        await expect(toggle).toHaveAttribute("aria-expanded", "true", { timeout: 1_000 });
      }).toPass();
      await page.getByTestId("theme-quiz-link").click();
    });

    await test.step("des quiz jusqu'au seuil de points", async () => {
      await expect(quiz.root).toHaveAttribute("data-screen", "age");
      expect(await quiz.points()).toBe(0);
      await quiz.begin("15-17");
      let issue = await quiz.playToEnd();
      for (let essai = 1; issue === "presque" && essai < 6; essai++) {
        await expect(quiz.result.getByRole("heading", { level: 1 })).toContainText("Presque");
        const manquants = 1000 - (await quiz.points());
        await expect(page.getByTestId("quiz-result-message")).toHaveText(
          new RegExp(`Il te manque encore ${manquants}\\spoints`),
        );
        await page.getByTestId("quiz-restart").click();
        await quiz.begin("15-17");
        issue = await quiz.playToEnd();
      }
      expect(issue).toBe("bravo");
      expect(await quiz.points()).toBeGreaterThanOrEqual(1000);
      await page.getByTestId("quiz-order").click();
      await expect(page).toHaveURL(/\/commande$/);
    });

    const pointsAvantCommande = await quiz.points();
    let lien = "";
    let code = "";
    await test.step("le tunnel : box, référent, créneau, coordonnées, récapitulatif", async () => {
      await tunnel.chooseFirstBox();
      await tunnel.chooseReferent(referent.structure);
      await tunnel.chooseFirstOpenSlot();
      await tunnel.submitReferent();
      await tunnel.fillInformations({ prenom: "Maëlys", telephone });
      await tunnel.submitInformations();
      await expect(page).toHaveURL(/\/commande\/recapitulatif$/);
      await expect(page.getByTestId("commande-recap-coordonnees")).toContainText("Maëlys");
      await tunnel.acceptAndValidate();
      await expect(page).toHaveURL(/\/commande\/confirmation$/);
      await expect(page.getByTestId("commande-confirmation-numero")).toHaveText(
        new RegExp(`^06\\s39\\s••\\s••\\s${telephone.slice(-2)}$`),
      );
      lien = await tunnel.demoLink();
      expect(lien).toMatch(/\/c\/[\w-]{20,}$/);
    });

    await test.step("le lien du SMS simulé, puis « Confirmer ma commande »", async () => {
      const confirmation = await tunnel.confirmThroughLink(lien);
      code = confirmation.code;
      const sms = confirmation.page;
      expect(code).toMatch(/^[A-Z]+-[A-Z0-9]{4,}$/);
      const { sessionId } = await db
        .query<{ sessionId: number }>(
          `select session_id as "sessionId" from commandes where code = $1`,
          [code],
        )
        .then(({ rows }) => rows[0]!);
      expect(await latestOrderOfSession(db, sessionId)).toEqual({ code, statut: "confirmee" });
      await expect(sms.getByTestId("commande-confirmee-details")).toContainText(referent.structure);
      await expect.poll(() => new QuizPage(sms).points()).toBe(pointsAvantCommande - 1000);
      await sms.close();
    });

    await test.step("l'écran d'attente passe de lui-même au suivi de la commande", async () => {
      await expect(page).toHaveURL(/\/commande\/suivi$/, { timeout: 15_000 });
      await expect(page.getByTestId("commande-suivi")).toBeVisible();
      await expect(page.getByTestId("commande-code")).toHaveText(code);
      await expect.poll(() => quiz.points()).toBe(pointsAvantCommande - 1000);
    });
  });
});
