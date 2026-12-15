import type { ChangeEvent, ReactNode } from "react";
import { cx } from "../cx";
import { useFieldIds } from "../field";
import { FieldError } from "./FieldShell";
import { IconCheck } from "./icons";

export interface RadioCardOption {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  /** Right-aligned detail, e.g. remaining places. */
  meta?: ReactNode;
  disabled?: boolean;
}

export interface RadioCardsProps {
  name: string;
  legend: ReactNode;
  options: readonly RadioCardOption[];
  /** `pill`: quiz answers; `card`: white cards with a selection mark (slots, référents). */
  variant?: "pill" | "card";
  value?: string;
  defaultValue?: string;
  onChange?: (value: string, event: ChangeEvent<HTMLInputElement>) => void;
  description?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  disabled?: boolean;
  hideLegend?: boolean;
  id?: string;
  className?: string;
}

export function RadioCards({
  name,
  legend,
  options,
  variant = "card",
  value,
  defaultValue,
  onChange,
  description,
  error,
  required,
  disabled,
  hideLegend,
  id,
  className,
}: RadioCardsProps) {
  const ids = useFieldIds(id, { description, error });
  const controlled = value !== undefined;
  return (
    <fieldset
      id={ids.controlId}
      className={cx(
        "tmp-radio-cards",
        `tmp-radio-cards--${variant}`,
        ids.invalid && "is-invalid",
        className,
      )}
      aria-describedby={ids.describedBy}
      disabled={disabled}
    >
      <legend className={cx("tmp-radio-cards__legend", hideLegend && "tmp-visually-hidden")}>
        {legend}
        {required ? (
          <span className="tmp-field__required" aria-hidden="true">
            {" *"}
          </span>
        ) : null}
      </legend>
      {ids.descriptionId ? (
        <p id={ids.descriptionId} className="tmp-field__description">
          {description}
        </p>
      ) : null}
      <div className="tmp-radio-cards__list">
        {options.map((option, index) => {
          const optionId = `${ids.controlId}-${index}`;
          const optionDescriptionId = option.description ? `${optionId}-description` : undefined;
          const checkedProps = controlled
            ? { checked: option.value === value }
            : { defaultChecked: option.value === defaultValue };
          return (
            <div key={option.value} className="tmp-radio-cards__item">
              <input
                id={optionId}
                type="radio"
                name={name}
                value={option.value}
                className="tmp-radio-cards__input"
                disabled={option.disabled}
                required={required}
                aria-invalid={ids.invalid || undefined}
                aria-describedby={optionDescriptionId}
                onChange={onChange ? (event) => onChange(option.value, event) : undefined}
                {...checkedProps}
              />
              <label
                htmlFor={optionId}
                className="tmp-radio-cards__option"
                data-surface={variant === "card" ? "light" : undefined}
              >
                {variant === "card" ? (
                  <span className="tmp-radio-cards__mark" aria-hidden="true">
                    <IconCheck className="tmp-radio-cards__tick" />
                  </span>
                ) : (
                  <IconCheck className="tmp-radio-cards__pill-tick" aria-hidden="true" />
                )}
                <span className="tmp-radio-cards__text">
                  <span className="tmp-radio-cards__label">{option.label}</span>
                  {option.description ? (
                    <span id={optionDescriptionId} className="tmp-radio-cards__description">
                      {option.description}
                    </span>
                  ) : null}
                </span>
                {option.meta ? <span className="tmp-radio-cards__meta">{option.meta}</span> : null}
              </label>
            </div>
          );
        })}
      </div>
      {ids.errorId ? <FieldError id={ids.errorId}>{error}</FieldError> : null}
    </fieldset>
  );
}
