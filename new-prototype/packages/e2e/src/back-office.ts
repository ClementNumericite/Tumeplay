import { expect, type Locator, type Page } from "@playwright/test";
import { env } from "./env";

/** The Payload back-office (`/admin`). */
export class BackOffice {
  readonly saveButton: Locator;

  constructor(readonly page: Page) {
    this.saveButton = page.locator("#action-save");
  }

  async login(email: string, password: string): Promise<void> {
    await this.page.goto("/admin/login");
    await this.page.locator("#field-email").fill(email);
    await this.page.locator("#field-password").fill(password);
    await this.page.locator('button[type="submit"]').click();
    await expect(this.page).toHaveURL(/\/admin\/?$/);
  }

  /**
   * Signs the browser in with an existing token instead of the login form: Payload keeps an
   * account's sessions in one array, and two logins of the same account racing in parallel tests
   * can drop one another's session.
   */
  async useToken(token: string): Promise<void> {
    await this.page
      .context()
      .addCookies([
        { name: "payload-token", value: token, url: env.baseURL, httpOnly: true, sameSite: "Lax" },
      ]);
  }

  /** Saves the open document and waits for Payload's confirmation toast. */
  async save(): Promise<void> {
    await expect(this.saveButton).toBeEnabled();
    await this.saveButton.click();
    await expect(this.page.locator(".payload-toast-container")).toContainText(/succès|Updated/i);
  }
}
