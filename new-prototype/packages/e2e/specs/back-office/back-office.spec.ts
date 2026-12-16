import { formatDateLong, nextOrderAllowedAt } from "@repo/domain";
import { BackOffice } from "../../src/back-office";
import { runSecret, STAFF } from "../../src/env";
import { expect, test } from "../../src/fixtures";
import { parseCount } from "../../src/interactions";
import { handOverInBackOffice } from "../../src/scenario";

const JEUNE = { points: 1_200, trancheAge: "18-24" } as const;
const DELAI_PAR_DEFAUT = 7;

test.describe("Back-office", () => {
  test("connexion admin : la vue de pilotage compte la nouvelle commande", async ({
    page,
    newReferent,
    newYoungPerson,
    newPhone,
  }) => {
    const backOffice = new BackOffice(page);
    await backOffice.login(STAFF.admin, runSecret("seedPassword"));
    await expect(page.getByTestId("pilotage-widget")).toBeVisible();

    await page.goto("/admin/pilotage");
    const commandes = page.getByTestId("pilotage-kpi-orders").locator("dd").first();
    const avant = parseCount(await commandes.textContent());

    const referent = await newReferent();
    const jeune = await newYoungPerson(JEUNE);
    await jeune.tunnel.orderAndConfirm(referent.structure, {
      prenom: "Océane",
      telephone: await newPhone(),
    });

    await page.reload();
    expect(parseCount(await commandes.textContent())).toBeGreaterThanOrEqual(avant + 1);
    await expect(page.getByTestId("pilotage-referents-table")).toContainText(referent.structure);
  });

  test("une modification de contenu paraît sur le site public", async ({
    page,
    browser,
    adminApi,
  }) => {
    const theme = await adminApi.findOne("themes", { slug: "sos-a-qui-tadresser" });
    const [contenu] = await adminApi.list<{ id: number; titre: string }>("contenus", {
      theme: theme.id,
    });
    if (!contenu) throw new Error("[e2e] the SOS theme has no contenu");
    // No other test reads this theme, and the next run starts from a fresh database: the new title
    // stays (Payload locks the document while its editor is open, so the API could not undo it).
    const nouveauTitre = `${contenu.titre} (mis à jour ${Date.now()})`;

    const backOffice = new BackOffice(page);
    await backOffice.login(STAFF.contenu, runSecret("seedPassword"));
    await page.goto(`/admin/collections/contenus/${contenu.id}`);
    await page.locator("#field-titre").fill(nouveauTitre);
    await backOffice.save();

    const visiteur = await browser.newPage();
    await visiteur.goto("/themes/sos-a-qui-tadresser");
    await expect(
      visiteur.getByTestId("contenu-card").filter({ hasText: nouveauTitre }),
    ).toBeVisible();
    await visiteur.close();
  });

  test("le délai entre deux box, changé dans Paramètres, change le message de refus", async ({
    page,
    adminApi,
    db,
    newReferent,
    newYoungPerson,
    newPhone,
  }) => {
    const delai = 30;
    try {
      const backOffice = new BackOffice(page);
      await backOffice.useToken(runSecret("adminToken"));
      await page.goto("/admin/globals/parametres");
      const champ = page.locator("#field-delaiEntreCommandesJours");
      await champ.fill(String(delai));
      await backOffice.save();

      const referent = await newReferent();
      const telephone = await newPhone();
      const premier = await newYoungPerson(JEUNE);
      const code = await premier.tunnel.orderAndConfirm(referent.structure, {
        prenom: "Kélia",
        telephone,
      });
      const remiseLe = await handOverInBackOffice(adminApi, db, code);

      const second = await newYoungPerson(JEUNE);
      await second.tunnel.submitOrder(referent.structure, { prenom: "Kélia", telephone });
      await expect(second.tunnel.recapErreur).toHaveText(
        `Tu as déjà reçu une box le ${formatDateLong(remiseLe)}. Tu pourras en commander une nouvelle à partir du ${formatDateLong(nextOrderAllowedAt(remiseLe, delai) as Date)}.`,
      );
      const refusee = await db.query("select 1 from commandes where session_id = $1", [
        second.sessionId,
      ]);
      expect(refusee.rowCount).toBe(0);
    } finally {
      await adminApi.updateGlobal("parametres", { delaiEntreCommandesJours: DELAI_PAR_DEFAUT });
    }
  });

  test("un compte pilotage ne lit aucune donnée personnelle", async ({
    page,
    newReferent,
    newYoungPerson,
    newPhone,
  }) => {
    const referent = await newReferent();
    const telephone = await newPhone();
    const jeune = await newYoungPerson(JEUNE);
    const code = await jeune.tunnel.orderAndConfirm(referent.structure, {
      prenom: "Anaïs",
      telephone,
    });

    const backOffice = new BackOffice(page);
    await backOffice.login(STAFF.pilotage, runSecret("seedPassword"));
    // The REST API as the signed-in browser calls it (same-origin fetch with the session cookie).
    const reponse = await page.evaluate(async (url) => {
      const response = await fetch(url, { credentials: "same-origin" });
      return { status: response.status, body: (await response.json()) as unknown };
    }, `/api/commandes?where[code][equals]=${code}&depth=0&limit=1`);
    expect(reponse.status, JSON.stringify(reponse.body)).toBe(200);
    const [commande] = (reponse.body as { docs: Record<string, unknown>[] }).docs;
    expect(commande).toBeDefined();
    expect(commande).toMatchObject({ code, statut: "confirmee" });
    for (const champ of ["prenom", "telephone", "telephoneHash", "jetonHash", "empreinteIp"]) {
      expect(commande).not.toHaveProperty(champ);
    }

    await page.goto(`/admin/collections/commandes/${commande?.id}`);
    await expect(page.locator(`text=${code}`).first()).toBeVisible();
    await expect(page.locator("#field-prenom")).toHaveCount(0);
    await expect(page.locator("#field-telephone")).toHaveCount(0);
    const texte = (await page.locator("body").textContent()) ?? "";
    expect(texte).not.toContain("Anaïs");
    expect(texte.replace(/\D/g, "")).not.toContain(telephone.replace(/\D/g, "").slice(1));
  });
});
