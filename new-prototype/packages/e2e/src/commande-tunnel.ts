import { expect, type Locator, type Page } from "@playwright/test";
import { clickUntilVisible, labelFor, tick } from "./interactions";
import { COMMUNE, QUARTIER } from "./scenario";

export type Coordonnees = { prenom: string; telephone: string };

/** The young person's order tunnel: box, référent and slot, coordinates, summary, waiting screen. */
export class CommandeTunnel {
  readonly accesRefuse: Locator;
  readonly recapErreur: Locator;
  readonly creneaux: Locator;

  constructor(readonly page: Page) {
    this.accesRefuse = page.getByTestId("commande-acces-refuse");
    this.recapErreur = page.getByTestId("commande-recap-erreur");
    this.creneaux = page.getByTestId("commande-creneaux");
  }

  async open(): Promise<void> {
    await this.page.goto("/commande");
  }

  /** Opens the first box's details and validates it with its default language. */
  async chooseFirstBox(): Promise<string> {
    await expect(this.page.getByTestId("commande-boxes")).toBeVisible();
    const box = this.page.getByTestId("commande-box").first();
    const title = (await box.getByRole("heading").textContent()) ?? "";
    await clickUntilVisible(
      box.getByTestId("commande-box-details"),
      this.page.getByTestId("commande-box-detail"),
      "box details",
    );
    await this.page.getByTestId("commande-box-submit").click();
    await this.page.waitForURL("**/commande/retrait");
    await this.page.getByTestId("commande-retrait-referent").click();
    await this.page.waitForURL("**/commande/referent**");
    return title;
  }

  referentCard(structure: string): Locator {
    return this.page.getByTestId("commande-referent-card").filter({ hasText: structure });
  }

  slotInputs(): Locator {
    return this.creneaux.locator('input[name="creneauCle"]');
  }

  async chooseReferent(structure: string): Promise<void> {
    await clickUntilVisible(
      this.referentCard(structure).getByTestId("commande-referent-choose"),
      this.creneaux,
      `référent ${structure}`,
    );
  }

  /** Picks the first slot still open; returns its key (the radio value). */
  async chooseFirstOpenSlot(): Promise<string> {
    const slot = this.creneaux.locator('input[name="creneauCle"]:not([disabled])').first();
    const id = await slot.getAttribute("id");
    const key = await slot.getAttribute("value");
    if (!id || !key) throw new Error("[e2e] no open slot");
    await labelFor(this.page, id).click();
    await expect(slot).toBeChecked();
    return key;
  }

  async submitReferent(): Promise<void> {
    await this.page.getByTestId("commande-referent-submit").click();
    await this.page.waitForURL("**/commande/informations");
  }

  async fillInformations({ prenom, telephone }: Coordonnees): Promise<void> {
    await this.page.getByTestId("commande-prenom").fill(prenom);
    await this.page.getByTestId("commande-telephone").fill(telephone);
    await this.page.getByTestId("commande-commune").selectOption({ label: COMMUNE });
    await this.page.getByTestId("commande-quartier").selectOption({ label: QUARTIER });
  }

  async submitInformations(): Promise<void> {
    await this.page.getByTestId("commande-informations-submit").click();
  }

  async acceptAndValidate(): Promise<void> {
    await expect(this.page.getByTestId("commande-recapitulatif")).toBeVisible();
    await tick(this.page, this.page.getByTestId("commande-recap-consentement"));
    await this.page.getByTestId("commande-recap-submit").click();
  }

  /** From the box list to the summary's "Valider", at a référent of the test's own. */
  async submitOrder(structure: string, coordonnees: Coordonnees): Promise<{ slot: string }> {
    await this.open();
    await this.chooseFirstBox();
    await this.chooseReferent(structure);
    const slot = await this.chooseFirstOpenSlot();
    await this.submitReferent();
    await this.fillInformations(coordonnees);
    await this.submitInformations();
    await this.page.waitForURL("**/commande/recapitulatif");
    await this.acceptAndValidate();
    return { slot };
  }

  /** The tunnel up to the waiting screen. */
  async order(structure: string, coordonnees: Coordonnees): Promise<{ slot: string }> {
    const result = await this.submitOrder(structure, coordonnees);
    await this.page.waitForURL("**/commande/confirmation");
    await expect(this.page.getByTestId("commande-confirmation")).toBeVisible();
    return result;
  }

  /** The simulated SMS link shown in the "Mode démonstration" box of the waiting screen. */
  async demoLink(): Promise<string> {
    const link = this.page.getByTestId("commande-demo-lien");
    await expect(link).toBeVisible();
    const href = await link.getAttribute("href");
    if (!href) throw new Error("[e2e] the demo box has no link");
    return href;
  }

  /** Opens the SMS link in a tab of the same browser and presses "Confirmer ma commande". */
  async confirmThroughLink(link: string): Promise<{ code: string; page: Page }> {
    const sms = await this.page.context().newPage();
    await sms.goto(link);
    await expect(sms.getByTestId("commande-a-confirmer")).toBeVisible();
    await sms.getByTestId("commande-lien-confirmer").click();
    await expect(sms.getByTestId("commande-confirmee")).toBeVisible();
    const code = ((await sms.getByTestId("commande-code").textContent()) ?? "").trim();
    return { code, page: sms };
  }

  /** The whole tunnel, then the SMS link: returns the confirmed order's code. */
  async orderAndConfirm(structure: string, coordonnees: Coordonnees): Promise<string> {
    await this.order(structure, coordonnees);
    const { code, page } = await this.confirmThroughLink(await this.demoLink());
    await page.close();
    return code;
  }
}
