import type { ComponentProps } from "react";
import { useFieldIds } from "../field";
import { FieldShell, type FieldTextProps } from "./FieldShell";
import { IconChevronDown } from "./icons";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectFieldProps
  extends Omit<ComponentProps<"select">, "children">, FieldTextProps {
  options: readonly SelectOption[];
  /** First, empty option (e.g. "Choisis ta commune"); selected while no value is chosen. */
  placeholder?: string;
}

export function SelectField({
  id,
  label,
  description,
  error,
  hideLabel,
  required,
  className,
  options,
  placeholder,
  "aria-describedby": describedBy,
  ...rest
}: SelectFieldProps) {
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
      <span className="tmp-field__select">
        <select
          id={ids.controlId}
          className="tmp-field__control tmp-field__control--select"
          required={required}
          aria-invalid={ids.invalid || undefined}
          aria-describedby={ids.describedBy}
          {...rest}
        >
          {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
        <IconChevronDown className="tmp-field__chevron" />
      </span>
    </FieldShell>
  );
}
