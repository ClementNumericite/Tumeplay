import { useId, type ReactNode } from "react";

export interface FieldIds {
  controlId: string;
  labelId: string;
  descriptionId: string | undefined;
  errorId: string | undefined;
  describedBy: string | undefined;
  invalid: boolean;
}

export function fieldIds(
  baseId: string,
  options: { description?: ReactNode; error?: ReactNode; describedBy?: string },
): FieldIds {
  const hasContent = (node: ReactNode) =>
    node !== undefined && node !== null && node !== false && node !== "";
  const descriptionId = hasContent(options.description) ? `${baseId}-description` : undefined;
  const errorId = hasContent(options.error) ? `${baseId}-error` : undefined;
  const ids = [options.describedBy, descriptionId, errorId].filter(Boolean);
  return {
    controlId: baseId,
    labelId: `${baseId}-label`,
    descriptionId,
    errorId,
    describedBy: ids.length > 0 ? ids.join(" ") : undefined,
    invalid: errorId !== undefined,
  };
}

export function useFieldIds(
  id: string | undefined,
  options: { description?: ReactNode; error?: ReactNode; describedBy?: string },
): FieldIds {
  const generated = useId();
  return fieldIds(id ?? generated, options);
}
