import type { ComponentProps } from "react";
import { useFieldIds } from "../field";
import { FieldShell, type FieldTextProps } from "./FieldShell";

export interface TextareaFieldProps extends ComponentProps<"textarea">, FieldTextProps {}

export function TextareaField({
  id,
  label,
  description,
  error,
  hideLabel,
  required,
  className,
  rows = 5,
  "aria-describedby": describedBy,
  ...rest
}: TextareaFieldProps) {
  const ids = useFieldIds(id, { description, error, describedBy });
  return (
    <FieldShell
      ids={ids}
      label={label}
      description={description}
      error={error}
      hideLabel={hideLabel}
      required={required}
      className={className}
    >
      <textarea
        id={ids.controlId}
        rows={rows}
        className="tmp-field__control tmp-field__control--textarea"
        required={required}
        aria-invalid={ids.invalid || undefined}
        aria-describedby={ids.describedBy}
        {...rest}
      />
    </FieldShell>
  );
}
