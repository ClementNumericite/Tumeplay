import type { ReactNode } from "react";
import { cx } from "../cx";
import type { FieldIds } from "../field";
import { IconAlert } from "./icons";

export interface FieldTextProps {
  label: ReactNode;
  /** Help text under the label, linked with `aria-describedby`. */
  description?: ReactNode;
  /** Error message; marks the control `aria-invalid` and links the message. */
  error?: ReactNode;
  hideLabel?: boolean;
}

export function FieldShell({
  ids,
  label,
  description,
  error,
  hideLabel,
  required,
  className,
  children,
}: FieldTextProps & {
  ids: FieldIds;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx("tmp-field", ids.invalid && "is-invalid", className)}>
      <label
        id={ids.labelId}
        htmlFor={ids.controlId}
        className={cx("tmp-field__label", hideLabel && "tmp-visually-hidden")}
      >
        {label}
        {required ? (
          <span className="tmp-field__required" aria-hidden="true">
            {" *"}
          </span>
        ) : null}
      </label>
      {ids.descriptionId ? (
        <p id={ids.descriptionId} className="tmp-field__description">
          {description}
        </p>
      ) : null}
      {children}
      {ids.errorId ? <FieldError id={ids.errorId}>{error}</FieldError> : null}
    </div>
  );
}

export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="tmp-field__error">
      <IconAlert className="tmp-field__error-icon" />
      <span>{children}</span>
    </p>
  );
}
