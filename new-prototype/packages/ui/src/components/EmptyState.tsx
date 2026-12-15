import type { ReactNode } from "react";
import { cx } from "../cx";

export interface EmptyStateProps {
  title: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  headingLevel?: 2 | 3;
  className?: string;
}

export function EmptyState({
  title,
  children,
  icon,
  action,
  headingLevel = 2,
  className,
}: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div className={cx("tmp-empty", className)}>
      {icon ? (
        <div className="tmp-empty__icon" aria-hidden="true">
          {icon}
        </div>
      ) : null}
      <Heading className="tmp-empty__title">{title}</Heading>
      {children ? <div className="tmp-empty__text">{children}</div> : null}
      {action ? <div className="tmp-empty__action">{action}</div> : null}
    </div>
  );
}
