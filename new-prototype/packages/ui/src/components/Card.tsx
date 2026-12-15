import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "../cx";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  as?: "div" | "article" | "section" | "li";
  /** Picture or illustration shown edge to edge above the body. */
  media?: ReactNode;
  title?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  /** `brand`: magenta titles (thèmes, référents); `accent`: orange titles (contenus, box). */
  tone?: "brand" | "accent";
  footer?: ReactNode;
}

export function Card({
  as: Tag = "div",
  media,
  title,
  headingLevel = 3,
  tone = "brand",
  footer,
  className,
  children,
  ...rest
}: CardProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <Tag className={cx("tmp-card", className)} data-surface="light" {...rest}>
      {media ? <div className="tmp-card__media">{media}</div> : null}
      {title || children ? (
        <div className="tmp-card__body">
          {title ? (
            <Heading className={cx("tmp-card__title", `tmp-card__title--${tone}`)}>{title}</Heading>
          ) : null}
          {children}
        </div>
      ) : null}
      {footer ? <div className="tmp-card__footer">{footer}</div> : null}
    </Tag>
  );
}
