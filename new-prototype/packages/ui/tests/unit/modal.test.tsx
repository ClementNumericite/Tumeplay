import { describe, expect, it } from "vitest";
import { Modal } from "../../src/components/Modal";
import { lockScroll, nextFocusTarget } from "../../src/modal-utils";
import { attributes, render, textOf } from "./render";

const noop = () => {};

describe("Modal markup", () => {
  it("is a modal dialog labelled by its title and described by its description", () => {
    const html = render(
      <Modal open onClose={noop} title="Presque !" description="Il te faut 1 000 points.">
        <p>Contenu</p>
      </Modal>,
    );
    const dialog = attributes(html, "dialog");
    expect(dialog["aria-modal"]).toBe("true");
    expect(dialog.role).toBeUndefined();
    const title = attributes(html, "h2", `id="${dialog["aria-labelledby"]}"`);
    expect(title).toBeDefined();
    expect(attributes(html, "p", `id="${dialog["aria-describedby"]}"`)).toBeDefined();
    expect(textOf(html)).toContain("Presque !");
    expect(textOf(html)).toContain("Contenu");
  });

  it("never renders the open attribute: the dialog is opened with showModal()", () => {
    const html = render(<Modal open onClose={noop} title="Titre" />);
    expect(attributes(html, "dialog")).not.toHaveProperty("open");
  });

  it("names the close button", () => {
    const html = render(<Modal open onClose={noop} title="Titre" closeLabel="Fermer la fenêtre" />);
    const button = html.match(/<button[^>]*tmp-modal__close[^>]*>(.*?)<\/button>/)?.[1] ?? "";
    expect(attributes(html, "button", "tmp-modal__close").type).toBe("button");
    expect(textOf(button)).toBe("Fermer la fenêtre");
    expect(attributes(button, "svg")["aria-hidden"]).toBe("true");
  });

  it("renders no content while closed", () => {
    const html = render(
      <Modal open={false} onClose={noop} title="Titre">
        <p>Contenu</p>
      </Modal>,
    );
    expect(textOf(html)).toBe("");
    expect(attributes(html, "dialog")["aria-describedby"]).toBeUndefined();
  });

  it("supports alert dialogs, visually hidden titles and the light surface", () => {
    const html = render(
      <Modal open onClose={noop} title="Attention" hideTitle role="alertdialog" tone="light" />,
    );
    const dialog = attributes(html, "dialog");
    expect(dialog.role).toBe("alertdialog");
    expect(dialog["data-surface"]).toBe("light");
    expect(attributes(html, "h2").class).toContain("tmp-visually-hidden");
    expect(
      attributes(render(<Modal open onClose={noop} title="T" tone="dark" />), "dialog"),
    ).not.toHaveProperty("data-surface");
  });
});

describe("nextFocusTarget (focus trap)", () => {
  const items = ["close", "field", "submit"];

  it("wraps from the last element to the first and back", () => {
    expect(nextFocusTarget(items, "submit", false)).toBe("close");
    expect(nextFocusTarget(items, "close", true)).toBe("submit");
  });

  it("lets the browser move focus inside the dialog", () => {
    expect(nextFocusTarget(items, "close", false)).toBeUndefined();
    expect(nextFocusTarget(items, "field", true)).toBeUndefined();
  });

  it("brings focus back inside when it is elsewhere", () => {
    expect(nextFocusTarget(items, null, false)).toBe("close");
    expect(nextFocusTarget(items, "outside", true)).toBe("submit");
  });

  it("returns nothing without focusable elements", () => {
    expect(nextFocusTarget([], null, false)).toBeUndefined();
  });

  it("keeps focus on a single element", () => {
    expect(nextFocusTarget(["close"], "close", false)).toBe("close");
    expect(nextFocusTarget(["close"], "close", true)).toBe("close");
  });
});

describe("lockScroll", () => {
  it("hides the overflow and restores the original value", () => {
    const root = { style: { overflow: "auto" } };
    const release = lockScroll(root);
    expect(root.style.overflow).toBe("hidden");
    release();
    expect(root.style.overflow).toBe("auto");
  });

  it("keeps the lock until the last nested modal is released, once per release", () => {
    const root = { style: { overflow: "" } };
    const releaseFirst = lockScroll(root);
    const releaseSecond = lockScroll(root);
    releaseFirst();
    releaseFirst();
    expect(root.style.overflow).toBe("hidden");
    releaseSecond();
    expect(root.style.overflow).toBe("");
  });
});
