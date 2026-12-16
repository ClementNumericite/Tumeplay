import { describe, expect, it } from "vitest";

import { typo } from "../../src/typo";

const NBSP = "\u00a0";
const NARROW = "\u202f";

describe("typo", () => {
  it("binds question, exclamation and semicolon marks with a narrow no-break space", () => {
    expect(typo("Quel âge as-tu ?")).toBe(`Quel âge as-tu${NARROW}?`);
    expect(typo("Bravo !")).toBe(`Bravo${NARROW}!`);
    expect(typo("Oui ; non")).toBe(`Oui${NARROW}; non`);
    expect(typo("Quoi ?!")).toBe(`Quoi${NARROW}?!`);
  });

  it("binds a colon with a no-break space only when it ends a word group", () => {
    expect(typo("Il existe deux méthodes :")).toBe(`Il existe deux méthodes${NBSP}:`);
    expect(typo("Exemple : 0694 12 34 56")).toBe(`Exemple${NBSP}: 0694 12 34 56`);
    expect(typo("Souris :)")).toBe("Souris :)");
    expect(typo("https://example.org/page?x=1")).toBe("https://example.org/page?x=1");
    expect(typo("14:30")).toBe("14:30");
  });

  it("binds guillemets to the quoted words", () => {
    expect(typo("le bouton « Suivant » est là")).toBe(`le bouton «${NBSP}Suivant${NBSP}» est là`);
  });

  it("turns paired straight double quotes into French guillemets", () => {
    expect(typo('Livret "Découvre ton corps" (français)')).toBe(
      `Livret «${NBSP}Découvre ton corps${NBSP}» (français)`,
    );
    expect(typo('un seul " guillemet')).toBe('un seul " guillemet');
  });

  it("curls apostrophes between letters only", () => {
    expect(typo("L'IVG, c'est aujourd'hui")).toBe("L’IVG, c’est aujourd’hui");
    expect(typo("'cité'")).toBe("'cité'");
    expect(typo("5' de marche")).toBe("5' de marche");
  });

  it("keeps number ranges and units together", () => {
    expect(typo("18 – 24 ans")).toBe(`18${NBSP}–\u2060${NBSP}24${NBSP}ans`);
    expect(typo("Tu as 1 500 points, 3 places")).toBe(`Tu as 1 500${NBSP}points, 3${NBSP}places`);
    expect(typo("dans 7 jours ou 15 min")).toBe(`dans 7${NBSP}jours ou 15${NBSP}min`);
    expect(typo("les 3 anses")).toBe("les 3 anses");
  });

  it("keeps hours together", () => {
    expect(typo("de 9 h 00 à 14 h 30")).toBe(`de 9${NBSP}h${NBSP}00 à 14${NBSP}h${NBSP}30`);
    expect(typo("dans 2 h")).toBe(`dans 2${NBSP}h`);
    expect(typo("les 3 hommes")).toBe("les 3 hommes");
    expect(typo("4 h du matin")).toBe(`4${NBSP}h du matin`);
  });

  it("leaves text that is already correct, and is idempotent", () => {
    const once = typo("Tu as gagné 100 points ! On continue ?");
    expect(typo(once)).toBe(once);
    expect(typo("")).toBe("");
    expect(typo("Aucune ponctuation haute")).toBe("Aucune ponctuation haute");
  });
});
