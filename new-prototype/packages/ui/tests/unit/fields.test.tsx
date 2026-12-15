import { describe, expect, it } from "vitest";
import { Checkbox } from "../../src/components/Checkbox";
import { RadioCards } from "../../src/components/RadioCards";
import { SelectField } from "../../src/components/SelectField";
import { TextareaField } from "../../src/components/TextareaField";
import { TextField } from "../../src/components/TextField";
import { fieldIds } from "../../src/field";
import { attributes, render, textOf } from "./render";

describe("fieldIds", () => {
  it("links only the parts that exist, external ids first", () => {
    expect(fieldIds("f", {})).toMatchObject({
      describedBy: undefined,
      invalid: false,
      descriptionId: undefined,
      errorId: undefined,
    });
    expect(
      fieldIds("f", { description: "Aide", error: "Erreur", describedBy: "hint" }),
    ).toMatchObject({
      describedBy: "hint f-description f-error",
      invalid: true,
    });
  });

  it("ignores empty descriptions and errors", () => {
    expect(fieldIds("f", { description: "", error: false })).toMatchObject({
      describedBy: undefined,
      invalid: false,
    });
  });
});

describe("TextField", () => {
  it("binds the label to the input", () => {
    const html = render(<TextField id="prenom" label="Prénom" />);
    expect(attributes(html, "label")).toMatchObject({ for: "prenom" });
    expect(attributes(html, "input")).toMatchObject({ id: "prenom", type: "text" });
    expect(attributes(html, "input")["aria-invalid"]).toBeUndefined();
    expect(attributes(html, "input")["aria-describedby"]).toBeUndefined();
  });

  it("generates an id when none is given", () => {
    const html = render(<TextField label="Prénom" />);
    const inputId = attributes(html, "input").id;
    expect(inputId).toBeTruthy();
    expect(attributes(html, "label").for).toBe(inputId);
  });

  it("links the description and the error and marks the input invalid", () => {
    const html = render(
      <TextField
        id="tel"
        label="Numéro de téléphone"
        type="tel"
        description="Tu recevras un SMS."
        error="Ce numéro n'est pas valide."
        aria-describedby="extra"
      />,
    );
    const input = attributes(html, "input");
    expect(input["aria-invalid"]).toBe("true");
    expect(input["aria-describedby"]).toBe("extra tel-description tel-error");
    expect(textOf(html)).toContain("Tu recevras un SMS.");
    expect(attributes(html, "p", 'id="tel-error"')).toBeDefined();
    expect(attributes(html, "p", 'id="tel-description"')).toBeDefined();
  });

  it("marks required fields natively and hides the visual asterisk", () => {
    const html = render(<TextField id="prenom" label="Prénom" required />);
    expect(attributes(html, "input")).toHaveProperty("required");
    expect(attributes(html, "span", "tmp-field__required")["aria-hidden"]).toBe("true");
  });

  it("keeps the label in the accessibility tree when visually hidden", () => {
    const html = render(<TextField id="q" label="Rechercher" hideLabel />);
    expect(attributes(html, "label").class).toContain("tmp-visually-hidden");
  });
});

describe("SelectField and TextareaField", () => {
  it("renders the placeholder as an empty first option", () => {
    const html = render(
      <SelectField
        id="commune"
        label="Ta commune"
        placeholder="Choisis ta commune"
        options={[{ value: "mana", label: "Mana" }]}
        error="Choisis ta commune."
      />,
    );
    expect(html).toMatch(/<option value="">Choisis ta commune<\/option><option value="mana">/);
    expect(attributes(html, "select")).toMatchObject({
      id: "commune",
      "aria-invalid": "true",
      "aria-describedby": "commune-error",
    });
    expect(attributes(html, "svg")["aria-hidden"]).toBe("true");
  });

  it("binds the textarea", () => {
    const html = render(<TextareaField id="remarque" label="Remarque" description="Sans nom." />);
    expect(attributes(html, "label").for).toBe("remarque");
    expect(attributes(html, "textarea")["aria-describedby"]).toBe("remarque-description");
  });
});

describe("Checkbox", () => {
  it("binds label, description and error", () => {
    const html = render(
      <Checkbox
        id="sms"
        label="J'accepte de recevoir des SMS"
        description="Confirmation et rappel."
        error="Tu dois accepter."
        required
      />,
    );
    expect(attributes(html, "input")).toMatchObject({
      id: "sms",
      type: "checkbox",
      "aria-invalid": "true",
      "aria-describedby": "sms-description sms-error",
    });
    expect(attributes(html, "label").for).toBe("sms");
    expect(attributes(html, "span", "tmp-checkbox__box")["aria-hidden"]).toBe("true");
  });
});

describe("RadioCards", () => {
  const options = [
    { value: "oui", label: "Oui" },
    { value: "non", label: "Non", description: "Réponse B" },
    { value: "plein", label: "Complet", disabled: true },
  ];

  it("groups the radios in a fieldset with a legend and shared name", () => {
    const html = render(
      <RadioCards id="q1" name="reponse" legend="Question ?" options={options} error="Choisis." />,
    );
    expect(html.startsWith("<fieldset")).toBe(true);
    expect(attributes(html, "fieldset")["aria-describedby"]).toBe("q1-error");
    expect(textOf(html)).toContain("Question ?");
    const radios = [...html.matchAll(/<input[^>]*type="radio"[^>]*>/g)];
    expect(radios).toHaveLength(3);
    for (const radio of radios) expect(radio[0]).toContain('name="reponse"');
    expect(attributes(html, "label", 'for="q1-1"')).toBeDefined();
    expect(attributes(html, "input", 'id="q1-1"')["aria-describedby"]).toBe("q1-1-description");
    expect(attributes(html, "input", 'id="q1-2"')).toHaveProperty("disabled");
    expect(attributes(html, "input", 'id="q1-0"')["aria-invalid"]).toBe("true");
  });

  it("checks the default value when uncontrolled and the value when controlled", () => {
    const uncontrolled = render(
      <RadioCards id="a" name="a" legend="A" options={options} defaultValue="non" />,
    );
    expect(attributes(uncontrolled, "input", 'id="a-1"')).toHaveProperty("checked");
    expect(attributes(uncontrolled, "input", 'id="a-0"')).not.toHaveProperty("checked");

    const controlled = render(
      <RadioCards id="b" name="b" legend="B" options={options} value="oui" onChange={() => {}} />,
    );
    expect(attributes(controlled, "input", 'id="b-0"')).toHaveProperty("checked");
  });

  it("draws the selection mark only for cards", () => {
    const pill = render(<RadioCards name="p" legend="P" variant="pill" options={options} />);
    const card = render(<RadioCards name="c" legend="C" variant="card" options={options} />);
    expect(pill).not.toContain("tmp-radio-cards__mark");
    expect(card).toContain("tmp-radio-cards__mark");
    expect(attributes(card, "label", "tmp-radio-cards__option")["data-surface"]).toBe("light");
  });
});
