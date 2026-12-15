import { Underline, cx } from "@repo/ui";
import { useId, type HTMLAttributes, type ReactNode } from "react";

export interface SectionProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Heading of the section; without it the section has no landmark name. */
  title?: ReactNode;
  headingLevel?: 2 | 3;
  description?: ReactNode;
  /** Right of the heading, e.g. a "Voir tout" link. */
  actions?: ReactNode;
  underline?: boolean;
}

export function Section({
  title,
  headingLevel = 2,
  description,
  actions,
  underline = true,
  className,
  children,
  ...rest
}: SectionProps) {
  const headingId = useId();
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <section
      className={cx("tmp-section", className)}
      aria-labelledby={title ? headingId : undefined}
      {...rest}
    >
      {title || actions ? (
        <div className="tmp-section__header">
          <div className="tmp-section__titles">
            {title ? (
              <Heading id={headingId} className="tmp-title-m">
                {title}
              </Heading>
            ) : null}
            {title && underline ? <Underline /> : null}
            {description ? <p className="tmp-section__description">{description}</p> : null}
          </div>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}
