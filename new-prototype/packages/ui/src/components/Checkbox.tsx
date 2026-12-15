import type { ComponentProps, ReactNode } from "react";
import { cx } from "../cx";
import { useFieldIds } from "../field";
import { FieldError } from "./FieldShell";
import { IconCheck } from "./icons";

export interface CheckboxProps extends Omit<ComponentProps<"input">, "type"> {
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
}

export function Checkbox({
  id,
  label,
  description,
  error,
  required,
  className,
  "aria-describedby": describedBy,
  ...rest
}: CheckboxProps) {
  const ids = useFieldIds(id, { description, error, describedBy });
  return (
    <div className={cx("tmp-checkbox", ids.invalid && "is-invalid", className)}>
      <div className="tmp-checkbox__row">
        <input
          id={ids.controlId}
          type="checkbox"
          className="tmp-checkbox__input"
          required={required}
          aria-invalid={ids.invalid || undefined}
          aria-describedby={ids.describedBy}
          {...rest}
        />
        <label id={ids.labelId} htmlFor={ids.controlId} className="tmp-checkbox__label">
          <span className="tmp-checkbox__box" aria-hidden="true">
            <IconCheck className="tmp-checkbox__tick" />
          </span>
          <span className="tmp-checkbox__text">
            {label}
            {required ? (
              <span className="tmp-field__required" aria-hidden="true">
                {" *"}
              </span>
            ) : null}
          </span>
        </label>
      </div>
      {ids.descriptionId ? (
        <p id={ids.descriptionId} className="tmp-field__description tmp-checkbox__description">
          {description}
        </p>
      ) : null}
      {ids.errorId ? <FieldError id={ids.errorId}>{error}</FieldError> : null}
    </div>
  );
}
