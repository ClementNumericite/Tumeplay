import { cx } from "@repo/ui";
import type { HTMLAttributes, ReactNode } from "react";

export interface FormActionsProps extends HTMLAttributes<HTMLDivElement> {
  /** Small print above the buttons, e.g. the required-fields mention. */
  note?: ReactNode;
  /** Keeps the buttons visible at the bottom of the screen (above the référent bottom nav). */
  sticky?: boolean;
  /** `center`: stacked, centred pills (site jeunes); `end`: one row aligned right (espace référent). */
  align?: "center" | "end";
}

export function FormActions({
  note,
  sticky = false,
  align = "center",
  className,
  children,
  ...rest
}: FormActionsProps) {
  return (
    <div
      className={cx(
        "tmp-form-actions",
        align === "end" && "tmp-form-actions--end",
        sticky && "tmp-form-actions--sticky",
        className,
      )}
      {...rest}
    >
      {note ? <div className="tmp-form-actions__note">{note}</div> : null}
      {children}
    </div>
  );
}
