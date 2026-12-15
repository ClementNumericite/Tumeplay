import type { AnchorHTMLAttributes } from "react";
import { describe, expect, it } from "vitest";
import { Alert } from "../../src/components/Alert";
import { BackLink } from "../../src/components/BackLink";
import { Button, LinkButton, buttonClassName } from "../../src/components/Button";
import { ToggleChip } from "../../src/components/Chip";
import { IconSound } from "../../src/components/icons";
import { PointsPill, formatPoints } from "../../src/components/PointsPill";
import { Spinner } from "../../src/components/Spinner";
import { Stepper } from "../../src/components/Stepper";
import { Underline } from "../../src/components/Underline";
import { attributes, render, textOf } from "./render";

const NARROW_NBSP = " ";

describe("Button", () => {
  it("defaults to type=button and the primary lg pill", () => {
    const button = attributes(render(<Button>Suivant</Button>), "button");
    expect(button.type).toBe("button");
    expect(button.class).toBe("tmp-button tmp-button--primary tmp-button--lg");
  });

  it("is disabled and busy while loading, and announces it", () => {
    const html = render(
      <Button type="submit" loading loadingLabel="Envoi en cours…">
        Valider
      </Button>,
    );
    const button = attributes(html, "button");
    expect(button).toHaveProperty("disabled");
    expect(button["aria-busy"]).toBe("true");
    expect(textOf(html)).toBe("ValiderEnvoi en cours…");
    expect(html).not.toContain('role="status"');
  });

  it("exposes its classes for router links", () => {
    expect(buttonClassName({ variant: "ghost", size: "md", block: true })).toBe(
      "tmp-button tmp-button--ghost tmp-button--md tmp-button--block",
    );
  });
});

describe("LinkButton", () => {
  it("renders an anchor", () => {
    const link = attributes(render(<LinkButton href="/commande">Commander</LinkButton>), "a");
    expect(link.href).toBe("/commande");
  });

  it("renders a disabled link without href", () => {
    const link = attributes(render(<LinkButton>Commander</LinkButton>), "a");
    expect(link).not.toHaveProperty("href");
    expect(link["aria-disabled"]).toBe("true");
    expect(link.role).toBe("link");
  });

  it("delegates to a router link component", () => {
    function RouterLink(props: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
      return <a data-router="yes" {...props} />;
    }
    const html = render(
      <LinkButton href="/commande" linkComponent={RouterLink}>
        Commander
      </LinkButton>,
    );
    expect(attributes(html, "a")).toMatchObject({ "data-router": "yes", href: "/commande" });
  });
});

describe("PointsPill", () => {
  it("formats points the French way", () => {
    expect(formatPoints(12450)).toBe(`12${NARROW_NBSP}450`);
  });

  it("reads the unit and the hint to screen readers in the header size", () => {
    const html = render(<PointsPill points={1580} href="/commande" hint="commander ta box" />);
    expect(attributes(html, "a").href).toBe("/commande");
    expect(textOf(html)).toBe(`1${NARROW_NBSP}580 points, commander ta box`);
    expect(attributes(html, "svg")["aria-hidden"]).toBe("true");
  });

  it("shows the unit in the large size and is not interactive without href", () => {
    const html = render(<PointsPill points={880} size="lg" />);
    expect(html.startsWith("<span")).toBe(true);
    expect(textOf(html)).toBe("880 points");
  });
});

describe("BackLink", () => {
  it("is a link named Retour by default", () => {
    const html = render(<BackLink href="/commande" />);
    expect(attributes(html, "a").href).toBe("/commande");
    expect(textOf(html)).toBe("Retour");
    expect(attributes(html, "span").class).toBe("tmp-visually-hidden");
  });
});

describe("Stepper", () => {
  const steps = ["Box", "Retrait", "Référent", "Informations", "Récapitulatif"];

  it("marks the current step and tells the position", () => {
    const html = render(<Stepper steps={steps} current={2} />);
    expect(attributes(html, "ol")["aria-label"]).toBe("Étapes de la commande");
    expect(attributes(html, "li", "is-current")["aria-current"]).toBe("step");
    expect(textOf(html)).toContain("Étape 2 sur 5");
    expect(textOf(html)).toContain("Box (terminée)");
    expect(html.match(/aria-current/g)).toHaveLength(1);
  });

  it("clamps out-of-range positions", () => {
    expect(textOf(render(<Stepper steps={steps} current={9} />))).toContain("Étape 5 sur 5");
    expect(textOf(render(<Stepper steps={steps} current={0} />))).toContain("Étape 1 sur 5");
  });
});

describe("live regions and decorative elements", () => {
  it("announces alerts only on request, assertively for danger", () => {
    expect(attributes(render(<Alert>Info</Alert>), "div")).not.toHaveProperty("role");
    expect(attributes(render(<Alert announce>Info</Alert>), "div").role).toBe("status");
    expect(
      attributes(
        render(
          <Alert tone="danger" announce>
            Erreur
          </Alert>,
        ),
        "div",
      ).role,
    ).toBe("alert");
  });

  it("gives the spinner a status role and label unless decorative", () => {
    const html = render(<Spinner />);
    expect(attributes(html, "span").role).toBe("status");
    expect(textOf(html)).toBe("Chargement…");
    expect(render(<Spinner decorative />)).not.toContain("role=");
  });

  it("hides decorative icons and names meaningful ones", () => {
    expect(attributes(render(<IconSound />), "svg")).toMatchObject({ "aria-hidden": "true" });
    expect(attributes(render(<IconSound title="Écouter le texte" />), "svg")).toMatchObject({
      role: "img",
      "aria-label": "Écouter le texte",
    });
    expect(attributes(render(<Underline />), "span")["aria-hidden"]).toBe("true");
  });

  it("exposes the pressed state of toggle chips", () => {
    expect(attributes(render(<ToggleChip pressed>Mana</ToggleChip>), "button")).toMatchObject({
      type: "button",
      "aria-pressed": "true",
    });
  });
});
