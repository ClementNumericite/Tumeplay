import type { ReactNode } from "react";
import { cx } from "../cx";

export interface EmptyStateProps {
  title: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  /** Ignored by the compact variant, whose title is a paragraph under the section heading. */
  headingLevel?: 2 | 3;
  /** `compact`: an empty list inside a section, left aligned and set in body text. */
  variant?: "page" | "compact";
  className?: string;
}

export function EmptyState({
  title,
  children,
  icon,
  action,
  headingLevel = 2,
  variant = "page",
  className,
}: EmptyStateProps) {
  const Title = variant === "compact" ? "p" : (`h${headingLevel}` as const);
  return (
    <div className={cx("tmp-empty", variant === "compact" && "tmp-empty--compact", className)}>
      {icon ? (
        <div className="tmp-empty__icon" aria-hidden="true">
          {icon}
        </div>
      ) : null}
      <Title className="tmp-empty__title">{title}</Title>
      {children ? <div className="tmp-empty__text">{children}</div> : null}
      {action ? <div className="tmp-empty__action">{action}</div> : null}
    </div>
  );
}
