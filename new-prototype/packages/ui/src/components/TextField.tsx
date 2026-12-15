import type { ComponentProps } from "react";
import { useFieldIds } from "../field";
import { FieldShell, type FieldTextProps } from "./FieldShell";

export interface TextFieldProps extends Omit<ComponentProps<"input">, "type">, FieldTextProps {
  type?: "text" | "tel" | "email" | "password" | "number" | "search" | "url" | "date" | "time";
}

export function TextField({
  id,
  label,
  description,
  error,
  hideLabel,
  required,
  className,
  type = "text",
  "aria-describedby": describedBy,
  ...rest
}: TextFieldProps) {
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
      <input
        id={ids.controlId}
        type={type}
        className="tmp-field__control"
        required={required}
        aria-invalid={ids.invalid || undefined}
        aria-describedby={ids.describedBy}
        {...rest}
      />
    </FieldShell>
  );
}
