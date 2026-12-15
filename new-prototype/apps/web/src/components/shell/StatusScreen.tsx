import { cx } from "@repo/ui";
import type { ReactNode } from "react";

export interface StatusScreenProps {
  title: ReactNode;
  /** Explanation; a string is wrapped in a <p>. */
  children?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  /** Error reference shown in small print (error.digest). */
  code?: string;
  /** Use "h2" when the page already has an h1. */
  headingLevel?: 1 | 2;
  className?: string;
  "data-testid"?: string;
}

export function StatusScreen({
  title,
  children,
  icon,
  actions,
  code,
  headingLevel = 1,
  className,
  "data-testid": testId,
}: StatusScreenProps) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <div className={cx("tmp-status", className)} data-testid={testId}>
      {icon ? <div className="tmp-status__icon">{icon}</div> : null}
      <Heading className="tmp-title-l">{title}</Heading>
      {children ? (
        <div className="tmp-status__text">
          {typeof children === "string" ? <p>{children}</p> : children}
        </div>
      ) : null}
      {actions ? <div className="tmp-status__actions">{actions}</div> : null}
      {code ? <p className="tmp-status__code">Référence de l'erreur : {code}</p> : null}
    </div>
  );
}
