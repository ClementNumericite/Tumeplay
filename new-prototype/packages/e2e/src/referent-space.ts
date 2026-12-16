import { expect, type Locator, type Page } from "@playwright/test";
import { labelFor } from "./interactions";

/** The espace référent (`/referent`): login, dashboard, order page and its forms. */
export class ReferentSpace {
  readonly loginError: Locator;
  readonly dashboard: Locator;
  readonly order: Locator;
  readonly orderStatus: Locator;
  readonly handOverForm: Locator;
  readonly handOverError: Locator;

  constructor(readonly page: Page) {
    this.loginError = page.getByTestId("referent-login-error");
    this.dashboard = page.getByTestId("referent-dashboard");
    this.order = page.getByTestId("referent-order");
    this.orderStatus = page.getByTestId("referent-order-status");
    this.handOverForm = page.getByTestId("referent-handover-form");
    this.handOverError = page.getByTestId("referent-handover-error");
  }

  async submitLogin(email: string, password: string): Promise<void> {
    await this.page.goto("/referent/connexion");
    await this.page.getByTestId("referent-login-email").fill(email);
    await this.page.getByTestId("referent-login-password").fill(password);
    await this.page.getByTestId("referent-login-submit").click();
  }

  async login(email: string, password: string): Promise<void> {
    await this.submitLogin(email, password);
    await expect(this.dashboard).toBeVisible();
  }

  orderRow(code: string): Locator {
    return this.page.getByTestId("referent-order-row").filter({ hasText: code });
  }

  async search(code: string): Promise<void> {
    await this.page.getByTestId("referent-search-input").fill(code);
    await this.page.getByTestId("referent-search-submit").click();
  }

  async openOrder(code: string): Promise<void> {
    await this.page.goto(`/referent/commandes/${code}`);
    await expect(this.order).toBeVisible();
  }

  async openHandOver(): Promise<void> {
    await this.page.getByTestId("referent-order-handover-link").click();
    await expect(this.handOverForm).toBeVisible();
  }

  /** Picks one option of a RadioCards group of the hand-over form by its visible label. */
  async chooseOption(groupId: string, label: string): Promise<void> {
    const group = this.page.locator(`#${groupId}`);
    const option = group.locator("label").filter({ hasText: label });
    const inputId = await option.getAttribute("for");
    if (!inputId) throw new Error(`[e2e] no option "${label}" in ${groupId}`);
    await labelFor(this.page, inputId).click();
    await expect(this.page.locator(`#${inputId}`)).toBeChecked();
  }

  async chooseOrientation(value: string): Promise<void> {
    const input = this.page.getByTestId(`referent-handover-orientation-${value}`);
    const id = await input.getAttribute("id");
    await labelFor(this.page, id ?? "").click();
    await expect(input).toBeChecked();
  }

  async submitHandOver(): Promise<void> {
    await this.page.getByTestId("referent-handover-submit").click();
  }
}
