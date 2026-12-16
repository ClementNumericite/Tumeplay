import { expect, type Locator, type Page } from "@playwright/test";
import { labelFor, parseCount } from "./interactions";
import type { TrancheAge } from "./scenario";

const TRANCHES: TrancheAge[] = ["11-14", "15-17", "18-24", "25-plus"];

export type QuizIssue = "bravo" | "presque" | "hors_age";

/** The quiz of a theme (`/themes/:slug/quiz`), one screen at a time, and the header points pill. */
export class QuizPage {
  readonly root: Locator;
  readonly result: Locator;
  readonly pointsPill: Locator;

  constructor(readonly page: Page) {
    this.root = page.getByTestId("quiz-root");
    this.result = page.getByTestId("quiz-result");
    this.pointsPill = page.getByTestId("shell-points");
  }

  async open(slug: string): Promise<void> {
    await this.page.goto(`/themes/${slug}/quiz`);
    await expect(this.root).toBeVisible();
  }

  async screen(): Promise<string | null> {
    return this.root.getAttribute("data-screen");
  }

  async points(): Promise<number> {
    return parseCount(await this.pointsPill.locator(".tmp-points__value").textContent());
  }

  async chooseAge(tranche: TrancheAge): Promise<void> {
    await expect(this.root).toHaveAttribute("data-screen", "age");
    await labelFor(this.page, `quiz-age-${TRANCHES.indexOf(tranche)}`).click();
    await this.page.getByTestId("quiz-age-submit").click();
    await expect(this.root).not.toHaveAttribute("data-screen", "age");
  }

  /** From the age or start screen to the first question. */
  async begin(tranche: TrancheAge): Promise<void> {
    if ((await this.screen()) === "age") await this.chooseAge(tranche);
    if ((await this.screen()) === "accueil") {
      await this.page.getByTestId("quiz-start-submit").click();
    }
    await expect(this.root).toHaveAttribute("data-screen", "question");
  }

  /** Answers the current question with its n-th option; returns the points shown on the feedback. */
  async answer(option = 0): Promise<number> {
    await expect(this.root).toHaveAttribute("data-screen", "question");
    await labelFor(this.page, `quiz-answers-${option}`).click();
    await this.page.getByTestId("quiz-answer-submit").click();
    await expect(this.root).toHaveAttribute("data-screen", "retour");
    return parseCount(await this.page.getByTestId("quiz-points-earned").textContent());
  }

  async next(): Promise<void> {
    await this.page.getByTestId("quiz-next").click();
    await expect(this.root).toHaveAttribute("data-screen", /question|resultat/);
  }

  /**
   * Answers every question with its first option and checks after each answer that the pill grew
   * by the points the feedback announced. Returns the result screen's issue.
   */
  async playToEnd(): Promise<QuizIssue> {
    while ((await this.screen()) === "question") {
      const before = await this.points();
      const earned = await this.answer(0);
      expect(earned).toBeGreaterThan(0);
      await expect.poll(() => this.points()).toBe(before + earned);
      await this.next();
    }
    await expect(this.result).toBeVisible();
    return (await this.result.getAttribute("data-issue")) as QuizIssue;
  }
}
